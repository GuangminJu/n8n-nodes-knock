import type { JsonRecord, KnockOperation, UserListMessagesOperation } from '../domain/OperationInput';
import { assertNever } from '../domain/ParseResult';
import { serializeKnockQuery, type QueryParams } from './QueryString';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

export interface KnockHttpRequest {
  readonly method: HttpMethod;
  readonly path: string;
  readonly queryString: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body?: JsonRecord;
  readonly expectEmptyResponse: boolean;
}

export function buildUserListMessagesQuery(
  op: UserListMessagesOperation,
  afterOverride?: string,
): QueryParams {
  const query: QueryParams = {
    page_size: op.pageSize,
    after: afterOverride ?? op.after,
    before: afterOverride !== undefined ? undefined : op.before,
    source: op.source,
    tenant: op.tenant,
    channel_id: op.channelId,
    status: op.status,
    engagement_status: op.engagementStatus,
    workflow_run_id: op.workflowRunId,
    workflow_recipient_run_id: op.workflowRecipientRunId,
    workflow_categories: op.workflowCategories,
    message_ids: op.messageIds,
    trigger_data: op.triggerData,
    'inserted_at.gt': op.insertedAt?.gt,
    'inserted_at.gte': op.insertedAt?.gte,
    'inserted_at.lt': op.insertedAt?.lt,
    'inserted_at.lte': op.insertedAt?.lte,
  };
  return query;
}

export function buildKnockRequest(
  op: KnockOperation,
  options?: { readonly afterCursor?: string },
): KnockHttpRequest {
  switch (op.resource) {
    case 'workflow': {
      switch (op.operation) {
        case 'trigger': {
          const body: JsonRecord = {
            recipients: [...op.recipients],
          };
          if (op.actor !== undefined) body.actor = op.actor;
          if (op.data !== undefined) body.data = op.data;
          if (op.cancellationKey !== undefined) body.cancellation_key = op.cancellationKey.raw();
          if (op.tenant !== undefined) body.tenant = op.tenant;
          if (op.settings !== undefined) body.settings = op.settings;

          const headers: Record<string, string> = {};
          if (op.idempotencyKey !== undefined) {
            headers['Idempotency-Key'] = op.idempotencyKey.value();
          }

          return {
            method: 'POST',
            path: `/v1/workflows/${op.workflowKey.encodedPathSegment()}/trigger`,
            queryString: '',
            headers,
            body,
            expectEmptyResponse: false,
          };
        }

        case 'cancel': {
          const body: JsonRecord = {
            cancellation_key: op.cancellationKey.raw(),
          };
          if (op.recipients !== undefined) {
            body.recipients = [...op.recipients];
          }
          return {
            method: 'POST',
            path: `/v1/workflows/${op.workflowKey.encodedPathSegment()}/cancel`,
            queryString: '',
            headers: {},
            body,
            expectEmptyResponse: true,
          };
        }

        default:
          return assertNever(op);
      }
    }

    case 'user': {
      switch (op.operation) {
        case 'identify':
          return {
            method: 'PUT',
            path: `/v1/users/${op.userId.encodedPathSegment()}`,
            queryString: '',
            headers: {},
            body: op.body,
            expectEmptyResponse: false,
          };

        case 'get':
          return {
            method: 'GET',
            path: `/v1/users/${op.userId.encodedPathSegment()}`,
            queryString: '',
            headers: {},
            expectEmptyResponse: false,
          };

        case 'getPreferences':
          return {
            method: 'GET',
            path: `/v1/users/${op.userId.encodedPathSegment()}/preferences/${op.preferenceSetId.encodedPathSegment()}`,
            queryString: serializeKnockQuery({ tenant: op.tenant }),
            headers: {},
            expectEmptyResponse: false,
          };

        case 'setPreferences':
          return {
            method: 'PUT',
            path: `/v1/users/${op.userId.encodedPathSegment()}/preferences/${op.preferenceSetId.encodedPathSegment()}`,
            queryString: '',
            headers: {},
            body: op.body,
            expectEmptyResponse: false,
          };

        case 'listMessages':
          return {
            method: 'GET',
            path: `/v1/users/${op.userId.encodedPathSegment()}/messages`,
            queryString: serializeKnockQuery(buildUserListMessagesQuery(op, options?.afterCursor)),
            headers: {},
            expectEmptyResponse: false,
          };

        default:
          return assertNever(op);
      }
    }

    case 'object': {
      switch (op.operation) {
        case 'set':
          return {
            method: 'PUT',
            path: `/v1/objects/${op.collection.encodedPathSegment()}/${op.objectId.encodedPathSegment()}`,
            queryString: '',
            headers: {},
            body: op.body,
            expectEmptyResponse: false,
          };

        case 'get':
          return {
            method: 'GET',
            path: `/v1/objects/${op.collection.encodedPathSegment()}/${op.objectId.encodedPathSegment()}`,
            queryString: '',
            headers: {},
            expectEmptyResponse: false,
          };

        case 'addSubscriptions': {
          const body: JsonRecord = {
            recipients: [...op.recipients],
          };
          if (op.properties !== undefined) {
            body.properties = op.properties;
          }
          return {
            method: 'POST',
            path: `/v1/objects/${op.collection.encodedPathSegment()}/${op.objectId.encodedPathSegment()}/subscriptions`,
            queryString: '',
            headers: {},
            body,
            expectEmptyResponse: false,
          };
        }

        default:
          return assertNever(op);
      }
    }

    case 'message': {
      switch (op.operation) {
        case 'get':
          return {
            method: 'GET',
            path: `/v1/messages/${op.messageId.encodedPathSegment()}`,
            queryString: '',
            headers: {},
            expectEmptyResponse: false,
          };

        case 'getContent':
          return {
            method: 'GET',
            path: `/v1/messages/${op.messageId.encodedPathSegment()}/content`,
            queryString: '',
            headers: {},
            expectEmptyResponse: false,
          };

        default:
          return assertNever(op);
      }
    }

    default:
      return assertNever(op);
  }
}
