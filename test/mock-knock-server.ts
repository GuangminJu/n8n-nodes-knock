import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface RecordedRequest {
  readonly method: string;
  readonly pathname: string;
  readonly rawQuery: string;
  readonly headers: Readonly<Record<string, string | string[] | undefined>>;
  readonly body: unknown;
}

export interface MockKnockServerHandle {
  readonly baseUrl: string;
  readonly requests: RecordedRequest[];
  readonly expectedApiKey: string;
  close(): Promise<void>;
}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(payload));
}

export async function startMockKnockServer(
  expectedApiKey = 'sk_test_knock_secret_987654321',
): Promise<MockKnockServerHandle> {
  const requests: RecordedRequest[] = [];

  const server = http.createServer(async (req, res) => {
    const rawUrl = req.url ?? '/';
    const parsedUrl = new URL(rawUrl, 'http://127.0.0.1');
    const rawBody = await readBody(req);
    let body: unknown;
    if (rawBody.length > 0) {
      try {
        body = JSON.parse(rawBody);
      } catch {
        body = rawBody;
      }
    }

    requests.push({
      method: req.method ?? 'GET',
      pathname: parsedUrl.pathname,
      rawQuery: parsedUrl.search.startsWith('?') ? parsedUrl.search.slice(1) : '',
      headers: req.headers,
      body,
    });

    const authHeader = req.headers.authorization;
    if (authHeader !== `Bearer ${expectedApiKey}`) {
      sendJson(res, 403, {
        code: 'authorization',
        message: 'Access token not set or invalid.',
        status: 403,
        type: 'authentication_error',
      });
      return;
    }

    const method = req.method ?? 'GET';
    const path = parsedUrl.pathname;

    // 1. POST /v1/workflows/:key/trigger
    const triggerMatch = path.match(/^\/v1\/workflows\/([^/]+)\/trigger$/);
    if (method === 'POST' && triggerMatch) {
      const key = decodeURIComponent(triggerMatch[1]);
      if (key === 'trigger-error-leak') {
        sendJson(res, 422, {
          code: 'invalid_params',
          message: `Rejected workflow for token ${expectedApiKey}`,
          status: 422,
          type: 'invalid_request_error',
        });
        return;
      }
      sendJson(res, 200, {
        workflow_run_id: `wf_run_${key}_001`,
      });
      return;
    }

    // 2. POST /v1/workflows/:key/cancel -> 204 No Content
    const cancelMatch = path.match(/^\/v1\/workflows\/([^/]+)\/cancel$/);
    if (method === 'POST' && cancelMatch) {
      res.writeHead(204);
      res.end();
      return;
    }

    // 3. GET/PUT /v1/users/:user_id/preferences/:id
    const userPrefMatch = path.match(/^\/v1\/users\/([^/]+)\/preferences\/([^/]+)$/);
    if (userPrefMatch) {
      const userId = decodeURIComponent(userPrefMatch[1]);
      const prefId = decodeURIComponent(userPrefMatch[2]);
      if (method === 'GET') {
        sendJson(res, 200, {
          id: prefId,
          __typename: 'PreferenceSet',
          user_id: userId,
          tenant: parsedUrl.searchParams.get('tenant'),
          channel_types: { email: true, sms: false },
          workflows: {},
          categories: { marketing: false },
        });
        return;
      }
      if (method === 'PUT') {
        const b = (body as Record<string, unknown>) ?? {};
        sendJson(res, 200, {
          id: prefId,
          __typename: 'PreferenceSet',
          user_id: userId,
          persistence_strategy_received: b.__persistence_strategy__ ?? 'replace',
          channel_types: b.channel_types ?? {},
          channels: b.channels ?? {},
          workflows: b.workflows ?? {},
          categories: b.categories ?? {},
          commercial_subscribed: b.commercial_subscribed ?? true,
        });
        return;
      }
    }

    // 4. GET /v1/users/:user_id/messages (cursor pagination)
    const userMsgsMatch = path.match(/^\/v1\/users\/([^/]+)\/messages$/);
    if (method === 'GET' && userMsgsMatch) {
      const userId = decodeURIComponent(userMsgsMatch[1]);
      const after = parsedUrl.searchParams.get('after');
      const pageSize = Number(parsedUrl.searchParams.get('page_size') ?? '2');

      if (userId === 'user_cursor_loop') {
        sendJson(res, 200, {
          items: [{ id: 'msg_loop_1', status: 'delivered' }],
          page_info: { __typename: 'PageInfo', page_size: pageSize, after: 'stuck_cursor', before: null },
        });
        return;
      }

      if (!after) {
        sendJson(res, 200, {
          items: [
            { id: 'msg_1', recipient: userId, status: 'delivered' },
            { id: 'msg_2', recipient: userId, status: 'sent' },
          ],
          page_info: { __typename: 'PageInfo', page_size: pageSize, after: 'cursor_page_2', before: null },
        });
        return;
      }
      if (after === 'cursor_page_2') {
        sendJson(res, 200, {
          items: [
            { id: 'msg_3', recipient: userId, status: 'delivered' },
            { id: 'msg_4', recipient: userId, status: 'queued' },
          ],
          page_info: { __typename: 'PageInfo', page_size: pageSize, after: 'cursor_page_3', before: 'cursor_page_1' },
        });
        return;
      }
      sendJson(res, 200, {
        items: [{ id: 'msg_5', recipient: userId, status: 'delivered' }],
        page_info: { __typename: 'PageInfo', page_size: pageSize, after: null, before: 'cursor_page_2' },
      });
      return;
    }

    // 5. PUT/GET /v1/users/:user_id
    const userMatch = path.match(/^\/v1\/users\/([^/]+)$/);
    if (userMatch) {
      const userId = decodeURIComponent(userMatch[1]);
      if (method === 'PUT') {
        const b = (body as Record<string, unknown>) ?? {};
        sendJson(res, 200, {
          __typename: 'User',
          id: userId,
          updated_at: '2026-12-29T14:00:00Z',
          ...b,
        });
        return;
      }
      if (method === 'GET') {
        if (userId === 'missing_user') {
          sendJson(res, 404, {
            code: 'resource_missing',
            message: 'The user you requested does not exist.',
            status: 404,
            type: 'invalid_request_error',
          });
          return;
        }
        sendJson(res, 200, {
          __typename: 'User',
          id: userId,
          name: 'Ada Lovelace',
          email: 'ada@example.com',
          updated_at: '2026-12-29T14:00:00Z',
        });
        return;
      }
    }

    // 6. POST /v1/objects/:collection/:object_id/subscriptions
    const objSubMatch = path.match(/^\/v1\/objects\/([^/]+)\/([^/]+)\/subscriptions$/);
    if (method === 'POST' && objSubMatch) {
      const collection = decodeURIComponent(objSubMatch[1]);
      const objectId = decodeURIComponent(objSubMatch[2]);
      const b = (body as { recipients?: unknown[]; properties?: Record<string, unknown> }) ?? {};
      const recipients = Array.isArray(b.recipients) ? b.recipients : [];
      sendJson(
        res,
        200,
        recipients.map((recipient, idx) => ({
          __typename: 'Subscription',
          object: { id: objectId, collection },
          recipient,
          properties: b.properties ?? null,
          inserted_at: `2026-12-29T14:00:0${idx}Z`,
        })),
      );
      return;
    }

    // 7. PUT/GET /v1/objects/:collection/:id
    const objMatch = path.match(/^\/v1\/objects\/([^/]+)\/([^/]+)$/);
    if (objMatch) {
      const collection = decodeURIComponent(objMatch[1]);
      const id = decodeURIComponent(objMatch[2]);
      if (method === 'PUT') {
        const b = (body as Record<string, unknown>) ?? {};
        sendJson(res, 200, {
          __typename: 'Object',
          id,
          collection,
          properties: b,
          updated_at: '2026-12-29T14:00:00Z',
        });
        return;
      }
      if (method === 'GET') {
        sendJson(res, 200, {
          __typename: 'Object',
          id,
          collection,
          properties: { name: 'Apollo Launch' },
          updated_at: '2026-12-29T14:00:00Z',
        });
        return;
      }
    }

    // 8. GET /v1/messages/:message_id/content
    const msgContentMatch = path.match(/^\/v1\/messages\/([^/]+)\/content$/);
    if (method === 'GET' && msgContentMatch) {
      const messageId = decodeURIComponent(msgContentMatch[1]);
      sendJson(res, 200, {
        __typename: 'MessageContent',
        message_id: messageId,
        data: {
          __typename: 'EmailMessageContent',
          from: 'notifications@example.com',
          to: 'ada@example.com',
          subject: 'Your order has shipped',
          html_body: '<p>Order shipped</p>',
          text_body: 'Order shipped',
        },
        inserted_at: '2026-12-29T14:00:00Z',
      });
      return;
    }

    // 9. GET /v1/messages/:message_id
    const msgMatch = path.match(/^\/v1\/messages\/([^/]+)$/);
    if (method === 'GET' && msgMatch) {
      const messageId = decodeURIComponent(msgMatch[1]);
      sendJson(res, 200, {
        __typename: 'Message',
        id: messageId,
        channel_id: 'chan_email_1',
        status: 'delivered',
        engagement_statuses: ['seen'],
        recipient: 'user_42',
        source: { __typename: 'WorkflowSource', key: 'order-shipped', version_id: 'v1', categories: [] },
        inserted_at: '2026-12-29T14:00:00Z',
        updated_at: '2026-12-29T14:01:00Z',
      });
      return;
    }

    // Credential test endpoint: GET /v1/users?page_size=1
    if (method === 'GET' && path === '/v1/users') {
      sendJson(res, 200, {
        entries: [],
        page_info: { __typename: 'PageInfo', page_size: 1, after: null, before: null },
      });
      return;
    }

    sendJson(res, 404, {
      code: 'not_found',
      message: `Unhandled route ${method} ${path}`,
      status: 404,
      type: 'invalid_request_error',
    });
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });

  const addr = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    requests,
    expectedApiKey,
    async close() {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    },
  };
}
