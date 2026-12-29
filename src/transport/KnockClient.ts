import { buildKnockApiError, KnockApiError } from '../core/KnockApiError';
import { buildKnockRequest, type KnockHttpRequest } from '../core/RequestBuilder';
import type { KnockConfig } from '../domain/KnockConfig';
import type {
  JsonRecord,
  KnockOperation,
  UserListMessagesOperation,
} from '../domain/OperationInput';

export interface HttpTransportRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body?: string;
}

export interface HttpTransportResponse {
  readonly status: number;
  readonly text: string;
}

export type HttpTransport = (request: HttpTransportRequest) => Promise<HttpTransportResponse>;

export async function nativeFetchTransport(
  request: HttpTransportRequest,
): Promise<HttpTransportResponse> {
  const response = await fetch(request.url, {
    method: request.method,
    headers: request.headers,
    body: request.body,
  });
  const text = await response.text();
  return { status: response.status, text };
}

export interface KnockPageInfo {
  readonly __typename?: string;
  readonly page_size?: number;
  readonly after?: string | null;
  readonly before?: string | null;
}

export interface KnockMessagesPage {
  readonly items: ReadonlyArray<JsonRecord>;
  readonly page_info: KnockPageInfo;
}

export interface KnockExecutionResult {
  readonly items: ReadonlyArray<JsonRecord>;
}

const MAX_AUTO_PAGINATION_PAGES = 100;

export class KnockClient {
  readonly #config: KnockConfig;
  readonly #transport: HttpTransport;

  constructor(config: KnockConfig, transport: HttpTransport = nativeFetchTransport) {
    this.#config = config;
    this.#transport = transport;
  }

  async send(request: KnockHttpRequest): Promise<unknown> {
    const pathWithQuery =
      request.queryString.length > 0 ? `${request.path}?${request.queryString}` : request.path;
    const url = this.#config.baseUrl.resolve(pathWithQuery);

    const headers: Record<string, string> = {
      Accept: request.expectEmptyResponse ? '*/*' : 'application/json',
      Authorization: this.#config.secretKey.toAuthorizationHeader(),
      ...request.headers,
    };

    if (this.#config.branch !== undefined) {
      headers['X-Knock-Branch'] = this.#config.branch.toHeaderValue();
    }

    let serializedBody: string | undefined;
    if (request.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      serializedBody = JSON.stringify(request.body);
    }

    let response: HttpTransportResponse;
    try {
      response = await this.#transport({
        url,
        method: request.method,
        headers,
        body: serializedBody,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new KnockApiError({
        status: 0,
        message: `Knock API request failed: ${this.#config.secretKey.redact(message)}`,
      });
    }

    if (response.status < 200 || response.status >= 300) {
      throw buildKnockApiError(response.status, response.text, this.#config.secretKey);
    }

    if (response.status === 204 || response.text.trim().length === 0) {
      return undefined;
    }

    try {
      return JSON.parse(response.text) as unknown;
    } catch {
      throw new KnockApiError({
        status: response.status,
        message: `Knock API returned non-JSON response (${response.status})`,
        rawBody: this.#config.secretKey.redact(response.text),
      });
    }
  }

  async execute(operation: KnockOperation): Promise<KnockExecutionResult> {
    if (operation.resource === 'user' && operation.operation === 'listMessages') {
      return this.#executeListMessages(operation);
    }

    const request = buildKnockRequest(operation);
    const payload = await this.send(request);

    if (operation.resource === 'workflow' && operation.operation === 'cancel') {
      return {
        items: [
          {
            cancelled: true,
            workflow_key: operation.workflowKey.raw(),
            cancellation_key: operation.cancellationKey.raw(),
          },
        ],
      };
    }

    if (operation.resource === 'object' && operation.operation === 'addSubscriptions') {
      const subscriptions = Array.isArray(payload) ? (payload as JsonRecord[]) : [];
      return {
        items: [
          {
            collection: operation.collection.raw(),
            object_id: operation.objectId.raw(),
            subscriptions,
          },
        ],
      };
    }

    if (typeof payload === 'object' && payload !== null && !Array.isArray(payload)) {
      return { items: [payload as JsonRecord] };
    }

    return { items: [{ data: payload ?? null }] };
  }

  async #executeListMessages(operation: UserListMessagesOperation): Promise<KnockExecutionResult> {
    if (!operation.returnAll) {
      const payload = (await this.send(buildKnockRequest(operation))) as Partial<KnockMessagesPage>;
      const items = Array.isArray(payload?.items) ? payload.items : [];
      const pageInfo = payload?.page_info ?? {};
      return {
        items: [
          {
            items,
            page_info: pageInfo,
          },
        ],
      };
    }

    const collected: JsonRecord[] = [];
    const seenCursors = new Set<string>();
    let cursor: string | undefined = operation.after;

    for (let pageIndex = 0; pageIndex < MAX_AUTO_PAGINATION_PAGES; pageIndex += 1) {
      const request = buildKnockRequest(operation, { afterCursor: cursor });
      const payload = (await this.send(request)) as Partial<KnockMessagesPage>;
      const pageItems = Array.isArray(payload?.items) ? payload.items : [];

      for (const item of pageItems) {
        collected.push(item);
        if (operation.limit !== undefined && collected.length >= operation.limit) {
          return { items: collected };
        }
      }

      const nextCursor = payload?.page_info?.after;
      if (
        typeof nextCursor !== 'string' ||
        nextCursor.length === 0 ||
        pageItems.length === 0 ||
        seenCursors.has(nextCursor)
      ) {
        break;
      }

      seenCursors.add(nextCursor);
      cursor = nextCursor;
    }

    return { items: collected };
  }
}
