import { HeaderToken, NonEmptyIdentifier } from './Identifiers';
import { err, ok, type ParseResult } from './ParseResult';

export type JsonRecord = Record<string, unknown>;

export type RecipientRequest = string | JsonRecord;
export type RecipientReference = string | { readonly id: string; readonly collection: string };

export const MESSAGE_STATUSES = [
  'queued',
  'sent',
  'delivered',
  'delivery_attempted',
  'undelivered',
  'not_sent',
  'bounced',
] as const;
export type MessageStatus = (typeof MESSAGE_STATUSES)[number];

export const MESSAGE_ENGAGEMENT_STATUSES = [
  'seen',
  'unseen',
  'read',
  'unread',
  'archived',
  'unarchived',
  'link_clicked',
  'interacted',
] as const;
export type MessageEngagementStatus = (typeof MESSAGE_ENGAGEMENT_STATUSES)[number];

export type PersistenceStrategy = 'merge' | 'replace';

export interface WorkflowTriggerOperation {
  readonly resource: 'workflow';
  readonly operation: 'trigger';
  readonly workflowKey: NonEmptyIdentifier;
  readonly recipients: ReadonlyArray<RecipientRequest>;
  readonly actor?: RecipientRequest;
  readonly data?: JsonRecord;
  readonly cancellationKey?: NonEmptyIdentifier;
  readonly tenant?: string | JsonRecord;
  readonly settings?: { readonly sandbox_mode?: boolean; readonly skip_delay?: boolean };
  readonly idempotencyKey?: HeaderToken;
}

export interface WorkflowCancelOperation {
  readonly resource: 'workflow';
  readonly operation: 'cancel';
  readonly workflowKey: NonEmptyIdentifier;
  readonly cancellationKey: NonEmptyIdentifier;
  readonly recipients?: ReadonlyArray<RecipientReference>;
}

export interface UserIdentifyOperation {
  readonly resource: 'user';
  readonly operation: 'identify';
  readonly userId: NonEmptyIdentifier;
  readonly body: JsonRecord;
}

export interface UserGetOperation {
  readonly resource: 'user';
  readonly operation: 'get';
  readonly userId: NonEmptyIdentifier;
}

export interface UserGetPreferencesOperation {
  readonly resource: 'user';
  readonly operation: 'getPreferences';
  readonly userId: NonEmptyIdentifier;
  readonly preferenceSetId: NonEmptyIdentifier;
  readonly tenant?: string;
}

export interface UserSetPreferencesOperation {
  readonly resource: 'user';
  readonly operation: 'setPreferences';
  readonly userId: NonEmptyIdentifier;
  readonly preferenceSetId: NonEmptyIdentifier;
  readonly body: JsonRecord;
}

export interface InsertedAtFilter {
  readonly gt?: string;
  readonly gte?: string;
  readonly lt?: string;
  readonly lte?: string;
}

export interface UserListMessagesOperation {
  readonly resource: 'user';
  readonly operation: 'listMessages';
  readonly userId: NonEmptyIdentifier;
  readonly returnAll: boolean;
  readonly limit?: number;
  readonly pageSize?: number;
  readonly after?: string;
  readonly before?: string;
  readonly source?: string;
  readonly tenant?: string;
  readonly channelId?: string;
  readonly status?: ReadonlyArray<MessageStatus>;
  readonly engagementStatus?: ReadonlyArray<MessageEngagementStatus>;
  readonly workflowRunId?: string;
  readonly workflowRecipientRunId?: string;
  readonly workflowCategories?: ReadonlyArray<string>;
  readonly messageIds?: ReadonlyArray<string>;
  readonly triggerData?: string;
  readonly insertedAt?: InsertedAtFilter;
}

export interface ObjectSetOperation {
  readonly resource: 'object';
  readonly operation: 'set';
  readonly collection: NonEmptyIdentifier;
  readonly objectId: NonEmptyIdentifier;
  readonly body: JsonRecord;
}

export interface ObjectGetOperation {
  readonly resource: 'object';
  readonly operation: 'get';
  readonly collection: NonEmptyIdentifier;
  readonly objectId: NonEmptyIdentifier;
}

export interface ObjectAddSubscriptionsOperation {
  readonly resource: 'object';
  readonly operation: 'addSubscriptions';
  readonly collection: NonEmptyIdentifier;
  readonly objectId: NonEmptyIdentifier;
  readonly recipients: ReadonlyArray<RecipientRequest>;
  readonly properties?: JsonRecord;
}

export interface MessageGetOperation {
  readonly resource: 'message';
  readonly operation: 'get';
  readonly messageId: NonEmptyIdentifier;
}

export interface MessageGetContentOperation {
  readonly resource: 'message';
  readonly operation: 'getContent';
  readonly messageId: NonEmptyIdentifier;
}

export type KnockOperation =
  | WorkflowTriggerOperation
  | WorkflowCancelOperation
  | UserIdentifyOperation
  | UserGetOperation
  | UserGetPreferencesOperation
  | UserSetPreferencesOperation
  | UserListMessagesOperation
  | ObjectSetOperation
  | ObjectGetOperation
  | ObjectAddSubscriptionsOperation
  | MessageGetOperation
  | MessageGetContentOperation;

function isPlainObject(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseOptionalString(raw: unknown, field: string): ParseResult<string | undefined> {
  if (raw === undefined || raw === null) {
    return ok(undefined);
  }
  if (typeof raw !== 'string') {
    return err(field, 'must be a string');
  }
  const trimmed = raw.trim();
  return ok(trimmed.length > 0 ? trimmed : undefined);
}

export function parseOptionalJsonRecord(
  raw: unknown,
  field: string,
): ParseResult<JsonRecord | undefined> {
  if (raw === undefined || raw === null) {
    return ok(undefined);
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return ok(undefined);
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return err(field, 'must be valid JSON');
    }
    if (!isPlainObject(parsed)) {
      return err(field, 'must be a JSON object');
    }
    return ok(parsed);
  }
  if (isPlainObject(raw)) {
    return ok(raw);
  }
  return err(field, 'must be a JSON object');
}

function parseJsonValue(raw: unknown, field: string): ParseResult<unknown> {
  if (typeof raw !== 'string') {
    return ok(raw);
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return ok(undefined);
  }
  try {
    return ok(JSON.parse(trimmed));
  } catch {
    return err(field, 'must be valid JSON');
  }
}

export function parseRecipientRequest(raw: unknown, field: string): ParseResult<RecipientRequest> {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return err(field, 'must not be empty');
    }
    return ok(trimmed);
  }
  if (isPlainObject(raw)) {
    if (typeof raw.id !== 'string' || raw.id.trim().length === 0) {
      return err(field, 'inline recipient object must include a non-empty "id"');
    }
    if (raw.collection !== undefined) {
      if (typeof raw.collection !== 'string' || raw.collection.trim().length === 0) {
        return err(field, 'inline object recipient "collection" must be a non-empty string');
      }
    }
    return ok(raw);
  }
  return err(field, 'must be a non-empty user ID string or inline recipient object');
}

export function parseRecipientList(
  raw: unknown,
  field: string,
  maxItems: number,
): ParseResult<ReadonlyArray<RecipientRequest>> {
  const decoded = parseJsonValue(raw, field);
  if (!decoded.ok) {
    return decoded;
  }
  if (!Array.isArray(decoded.value) || decoded.value.length === 0) {
    return err(field, 'must be a non-empty JSON array of user IDs or inline recipient objects');
  }
  if (decoded.value.length > maxItems) {
    return err(field, `must contain at most ${maxItems} recipients`);
  }

  const recipients: RecipientRequest[] = [];
  for (let i = 0; i < decoded.value.length; i += 1) {
    const item = parseRecipientRequest(decoded.value[i], `${field}[${i}]`);
    if (!item.ok) {
      return item;
    }
    recipients.push(item.value);
  }
  return ok(recipients);
}

export function parseOptionalRecipientReferences(
  raw: unknown,
  field: string,
): ParseResult<ReadonlyArray<RecipientReference> | undefined> {
  if (raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '')) {
    return ok(undefined);
  }
  const decoded = parseJsonValue(raw, field);
  if (!decoded.ok) {
    return decoded;
  }
  if (!Array.isArray(decoded.value)) {
    return err(field, 'must be a JSON array of user IDs or { id, collection } references');
  }
  if (decoded.value.length === 0) {
    return ok(undefined);
  }

  const refs: RecipientReference[] = [];
  for (let i = 0; i < decoded.value.length; i += 1) {
    const entry = decoded.value[i];
    if (typeof entry === 'string') {
      const trimmed = entry.trim();
      if (trimmed.length === 0) {
        return err(`${field}[${i}]`, 'must not be empty');
      }
      refs.push(trimmed);
      continue;
    }
    if (
      isPlainObject(entry) &&
      typeof entry.id === 'string' &&
      entry.id.trim().length > 0 &&
      typeof entry.collection === 'string' &&
      entry.collection.trim().length > 0
    ) {
      refs.push({ id: entry.id.trim(), collection: entry.collection.trim() });
      continue;
    }
    return err(
      `${field}[${i}]`,
      'must be a non-empty user ID string or an object with non-empty "id" and "collection"',
    );
  }
  return ok(refs);
}

export function parseOptionalRecipientSingle(
  raw: unknown,
  field: string,
): ParseResult<RecipientRequest | undefined> {
  if (raw === undefined || raw === null) {
    return ok(undefined);
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return ok(undefined);
    }
    if (trimmed.startsWith('{')) {
      const parsed = parseOptionalJsonRecord(trimmed, field);
      if (!parsed.ok) {
        return parsed;
      }
      return parseRecipientRequest(parsed.value, field);
    }
    return ok(trimmed);
  }
  return parseRecipientRequest(raw, field);
}

export function parseOptionalTenant(
  raw: unknown,
  field: string,
): ParseResult<string | JsonRecord | undefined> {
  if (raw === undefined || raw === null) {
    return ok(undefined);
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return ok(undefined);
    }
    if (trimmed.startsWith('{')) {
      return parseOptionalJsonRecord(trimmed, field);
    }
    return ok(trimmed);
  }
  if (isPlainObject(raw)) {
    return ok(raw);
  }
  return err(field, 'must be a tenant ID string or inline tenant JSON object');
}

export function parseOptionalPositiveInt(
  raw: unknown,
  field: string,
  max?: number,
): ParseResult<number | undefined> {
  if (raw === undefined || raw === null || raw === '') {
    return ok(undefined);
  }
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isInteger(num) || num < 1) {
    return err(field, 'must be a positive integer');
  }
  if (max !== undefined && num > max) {
    return err(field, `must be at most ${max}`);
  }
  return ok(num);
}

export function parseOptionalStringArray(
  raw: unknown,
  field: string,
): ParseResult<ReadonlyArray<string> | undefined> {
  if (raw === undefined || raw === null) {
    return ok(undefined);
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return ok(undefined);
    }
    if (trimmed.startsWith('[')) {
      const parsed = parseJsonValue(trimmed, field);
      if (!parsed.ok) {
        return parsed;
      }
      return parseOptionalStringArray(parsed.value, field);
    }
    const parts = trimmed
      .split(',')
      .map((part) => part.trim())
      .filter((part) => part.length > 0);
    return ok(parts.length > 0 ? parts : undefined);
  }
  if (!Array.isArray(raw)) {
    return err(field, 'must be an array of strings or a comma-separated list');
  }
  const items: string[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    if (typeof raw[i] !== 'string' || raw[i].trim().length === 0) {
      return err(`${field}[${i}]`, 'must be a non-empty string');
    }
    items.push(raw[i].trim());
  }
  return ok(items.length > 0 ? items : undefined);
}

function parseOptionalEnumArray<T extends string>(
  raw: unknown,
  allowed: ReadonlyArray<T>,
  field: string,
): ParseResult<ReadonlyArray<T> | undefined> {
  const listResult = parseOptionalStringArray(raw, field);
  if (!listResult.ok) {
    return listResult;
  }
  if (!listResult.value) {
    return ok(undefined);
  }
  const allowedSet = new Set<string>(allowed);
  const out: T[] = [];
  for (const item of listResult.value) {
    if (!allowedSet.has(item)) {
      return err(field, `unsupported value "${item}"; expected one of: ${allowed.join(', ')}`);
    }
    out.push(item as T);
  }
  return ok(out);
}

export interface RawOperationParams {
  readonly resource: unknown;
  readonly operation: unknown;
  readonly workflowKey?: unknown;
  readonly recipients?: unknown;
  readonly actor?: unknown;
  readonly data?: unknown;
  readonly cancellationKey?: unknown;
  readonly tenant?: unknown;
  readonly sandboxMode?: unknown;
  readonly skipDelay?: unknown;
  readonly idempotencyKey?: unknown;
  readonly userId?: unknown;
  readonly name?: unknown;
  readonly email?: unknown;
  readonly phoneNumber?: unknown;
  readonly avatar?: unknown;
  readonly locale?: unknown;
  readonly timezone?: unknown;
  readonly channelData?: unknown;
  readonly preferences?: unknown;
  readonly customProperties?: unknown;
  readonly preferenceSetId?: unknown;
  readonly persistenceStrategy?: unknown;
  readonly channelTypes?: unknown;
  readonly channels?: unknown;
  readonly workflows?: unknown;
  readonly categories?: unknown;
  readonly commercialSubscribed?: unknown;
  readonly returnAll?: unknown;
  readonly limit?: unknown;
  readonly pageSize?: unknown;
  readonly after?: unknown;
  readonly before?: unknown;
  readonly source?: unknown;
  readonly channelId?: unknown;
  readonly status?: unknown;
  readonly engagementStatus?: unknown;
  readonly workflowRunId?: unknown;
  readonly workflowRecipientRunId?: unknown;
  readonly workflowCategories?: unknown;
  readonly messageIds?: unknown;
  readonly triggerData?: unknown;
  readonly insertedAtGt?: unknown;
  readonly insertedAtGte?: unknown;
  readonly insertedAtLt?: unknown;
  readonly insertedAtLte?: unknown;
  readonly collection?: unknown;
  readonly objectId?: unknown;
  readonly properties?: unknown;
  readonly messageId?: unknown;
}

function parseWorkflowOperation(raw: RawOperationParams): ParseResult<KnockOperation> {
  if (raw.operation === 'trigger') {
    const key = NonEmptyIdentifier.parse(raw.workflowKey, 'workflowKey');
    if (!key.ok) return key;

    const recipients = parseRecipientList(raw.recipients, 'recipients', 1000);
    if (!recipients.ok) return recipients;

    const actor = parseOptionalRecipientSingle(raw.actor, 'actor');
    if (!actor.ok) return actor;

    const data = parseOptionalJsonRecord(raw.data, 'data');
    if (!data.ok) return data;

    let cancellationKey: NonEmptyIdentifier | undefined;
    if (raw.cancellationKey !== undefined && raw.cancellationKey !== null && raw.cancellationKey !== '') {
      const parsedCancel = NonEmptyIdentifier.parse(raw.cancellationKey, 'cancellationKey');
      if (!parsedCancel.ok) return parsedCancel;
      cancellationKey = parsedCancel.value;
    }

    const tenant = parseOptionalTenant(raw.tenant, 'tenant');
    if (!tenant.ok) return tenant;

    const idempotencyKey = HeaderToken.parseOptional(raw.idempotencyKey, 'idempotencyKey');
    if (!idempotencyKey.ok) return idempotencyKey;

    const settings: { sandbox_mode?: boolean; skip_delay?: boolean } = {};
    if (typeof raw.sandboxMode === 'boolean') {
      settings.sandbox_mode = raw.sandboxMode;
    }
    if (typeof raw.skipDelay === 'boolean') {
      settings.skip_delay = raw.skipDelay;
    }

    return ok({
      resource: 'workflow',
      operation: 'trigger',
      workflowKey: key.value,
      recipients: recipients.value,
      actor: actor.value,
      data: data.value,
      cancellationKey,
      tenant: tenant.value,
      settings: Object.keys(settings).length > 0 ? settings : undefined,
      idempotencyKey: idempotencyKey.value,
    });
  }

  if (raw.operation === 'cancel') {
    const key = NonEmptyIdentifier.parse(raw.workflowKey, 'workflowKey');
    if (!key.ok) return key;

    const cancellationKey = NonEmptyIdentifier.parse(raw.cancellationKey, 'cancellationKey');
    if (!cancellationKey.ok) return cancellationKey;

    const recipients = parseOptionalRecipientReferences(raw.recipients, 'recipients');
    if (!recipients.ok) return recipients;

    return ok({
      resource: 'workflow',
      operation: 'cancel',
      workflowKey: key.value,
      cancellationKey: cancellationKey.value,
      recipients: recipients.value,
    });
  }

  return err('operation', `unsupported workflow operation "${String(raw.operation)}"`);
}

function parseUserOperation(raw: RawOperationParams): ParseResult<KnockOperation> {
  const userId = NonEmptyIdentifier.parse(raw.userId, 'userId');
  if (!userId.ok) return userId;

  if (raw.operation === 'identify') {
    const name = parseOptionalString(raw.name, 'name');
    if (!name.ok) return name;
    const email = parseOptionalString(raw.email, 'email');
    if (!email.ok) return email;
    const phoneNumber = parseOptionalString(raw.phoneNumber, 'phoneNumber');
    if (!phoneNumber.ok) return phoneNumber;
    const avatar = parseOptionalString(raw.avatar, 'avatar');
    if (!avatar.ok) return avatar;
    const locale = parseOptionalString(raw.locale, 'locale');
    if (!locale.ok) return locale;
    const timezone = parseOptionalString(raw.timezone, 'timezone');
    if (!timezone.ok) return timezone;
    const channelData = parseOptionalJsonRecord(raw.channelData, 'channelData');
    if (!channelData.ok) return channelData;
    const preferences = parseOptionalJsonRecord(raw.preferences, 'preferences');
    if (!preferences.ok) return preferences;
    const customProperties = parseOptionalJsonRecord(raw.customProperties, 'customProperties');
    if (!customProperties.ok) return customProperties;

    const body: JsonRecord = { ...(customProperties.value ?? {}) };
    if (name.value !== undefined) body.name = name.value;
    if (email.value !== undefined) body.email = email.value;
    if (phoneNumber.value !== undefined) body.phone_number = phoneNumber.value;
    if (avatar.value !== undefined) body.avatar = avatar.value;
    if (locale.value !== undefined) body.locale = locale.value;
    if (timezone.value !== undefined) body.timezone = timezone.value;
    if (channelData.value !== undefined) body.channel_data = channelData.value;
    if (preferences.value !== undefined) body.preferences = preferences.value;

    return ok({
      resource: 'user',
      operation: 'identify',
      userId: userId.value,
      body,
    });
  }

  if (raw.operation === 'get') {
    return ok({
      resource: 'user',
      operation: 'get',
      userId: userId.value,
    });
  }

  if (raw.operation === 'getPreferences') {
    const preferenceSetId = NonEmptyIdentifier.parseWithDefault(
      raw.preferenceSetId,
      'default',
      'preferenceSetId',
    );
    if (!preferenceSetId.ok) return preferenceSetId;

    const tenant = parseOptionalString(raw.tenant, 'tenant');
    if (!tenant.ok) return tenant;

    return ok({
      resource: 'user',
      operation: 'getPreferences',
      userId: userId.value,
      preferenceSetId: preferenceSetId.value,
      tenant: tenant.value,
    });
  }

  if (raw.operation === 'setPreferences') {
    const preferenceSetId = NonEmptyIdentifier.parseWithDefault(
      raw.preferenceSetId,
      'default',
      'preferenceSetId',
    );
    if (!preferenceSetId.ok) return preferenceSetId;

    const channelTypes = parseOptionalJsonRecord(raw.channelTypes, 'channelTypes');
    if (!channelTypes.ok) return channelTypes;
    const channels = parseOptionalJsonRecord(raw.channels, 'channels');
    if (!channels.ok) return channels;
    const workflows = parseOptionalJsonRecord(raw.workflows, 'workflows');
    if (!workflows.ok) return workflows;
    const categories = parseOptionalJsonRecord(raw.categories, 'categories');
    if (!categories.ok) return categories;

    let persistenceStrategy: PersistenceStrategy | undefined;
    if (raw.persistenceStrategy !== undefined && raw.persistenceStrategy !== null && raw.persistenceStrategy !== '') {
      if (raw.persistenceStrategy !== 'merge' && raw.persistenceStrategy !== 'replace') {
        return err('persistenceStrategy', 'must be "merge" or "replace"');
      }
      persistenceStrategy = raw.persistenceStrategy;
    }

    let commercialSubscribed: boolean | JsonRecord | undefined;
    if (raw.commercialSubscribed !== undefined && raw.commercialSubscribed !== null && raw.commercialSubscribed !== '') {
      if (typeof raw.commercialSubscribed === 'boolean') {
        commercialSubscribed = raw.commercialSubscribed;
      } else {
        const parsedCommercial = parseJsonValue(raw.commercialSubscribed, 'commercialSubscribed');
        if (!parsedCommercial.ok) return parsedCommercial;
        if (typeof parsedCommercial.value === 'boolean' || isPlainObject(parsedCommercial.value)) {
          commercialSubscribed = parsedCommercial.value;
        } else {
          return err('commercialSubscribed', 'must be a boolean or a JSON object');
        }
      }
    }

    const body: JsonRecord = {};
    if (persistenceStrategy !== undefined) body.__persistence_strategy__ = persistenceStrategy;
    if (channelTypes.value !== undefined) body.channel_types = channelTypes.value;
    if (channels.value !== undefined) body.channels = channels.value;
    if (workflows.value !== undefined) body.workflows = workflows.value;
    if (categories.value !== undefined) body.categories = categories.value;
    if (commercialSubscribed !== undefined) body.commercial_subscribed = commercialSubscribed;

    return ok({
      resource: 'user',
      operation: 'setPreferences',
      userId: userId.value,
      preferenceSetId: preferenceSetId.value,
      body,
    });
  }

  if (raw.operation === 'listMessages') {
    const returnAll = raw.returnAll === true;
    const limit = parseOptionalPositiveInt(raw.limit, 'limit');
    if (!limit.ok) return limit;
    const pageSize = parseOptionalPositiveInt(raw.pageSize, 'pageSize', 50);
    if (!pageSize.ok) return pageSize;
    const after = parseOptionalString(raw.after, 'after');
    if (!after.ok) return after;
    const before = parseOptionalString(raw.before, 'before');
    if (!before.ok) return before;
    const source = parseOptionalString(raw.source, 'source');
    if (!source.ok) return source;
    const tenant = parseOptionalString(raw.tenant, 'tenant');
    if (!tenant.ok) return tenant;
    const channelId = parseOptionalString(raw.channelId, 'channelId');
    if (!channelId.ok) return channelId;
    const status = parseOptionalEnumArray(raw.status, MESSAGE_STATUSES, 'status');
    if (!status.ok) return status;
    const engagementStatus = parseOptionalEnumArray(
      raw.engagementStatus,
      MESSAGE_ENGAGEMENT_STATUSES,
      'engagementStatus',
    );
    if (!engagementStatus.ok) return engagementStatus;
    const workflowRunId = parseOptionalString(raw.workflowRunId, 'workflowRunId');
    if (!workflowRunId.ok) return workflowRunId;
    const workflowRecipientRunId = parseOptionalString(
      raw.workflowRecipientRunId,
      'workflowRecipientRunId',
    );
    if (!workflowRecipientRunId.ok) return workflowRecipientRunId;
    const workflowCategories = parseOptionalStringArray(raw.workflowCategories, 'workflowCategories');
    if (!workflowCategories.ok) return workflowCategories;
    const messageIds = parseOptionalStringArray(raw.messageIds, 'messageIds');
    if (!messageIds.ok) return messageIds;
    if (messageIds.value && messageIds.value.length > 50) {
      return err('messageIds', 'must contain at most 50 message IDs');
    }
    const triggerData = parseOptionalString(raw.triggerData, 'triggerData');
    if (!triggerData.ok) return triggerData;

    const gt = parseOptionalString(raw.insertedAtGt, 'insertedAtGt');
    if (!gt.ok) return gt;
    const gte = parseOptionalString(raw.insertedAtGte, 'insertedAtGte');
    if (!gte.ok) return gte;
    const lt = parseOptionalString(raw.insertedAtLt, 'insertedAtLt');
    if (!lt.ok) return lt;
    const lte = parseOptionalString(raw.insertedAtLte, 'insertedAtLte');
    if (!lte.ok) return lte;

    const insertedAt: InsertedAtFilter | undefined =
      gt.value || gte.value || lt.value || lte.value
        ? { gt: gt.value, gte: gte.value, lt: lt.value, lte: lte.value }
        : undefined;

    return ok({
      resource: 'user',
      operation: 'listMessages',
      userId: userId.value,
      returnAll,
      limit: limit.value,
      pageSize: pageSize.value,
      after: after.value,
      before: before.value,
      source: source.value,
      tenant: tenant.value,
      channelId: channelId.value,
      status: status.value,
      engagementStatus: engagementStatus.value,
      workflowRunId: workflowRunId.value,
      workflowRecipientRunId: workflowRecipientRunId.value,
      workflowCategories: workflowCategories.value,
      messageIds: messageIds.value,
      triggerData: triggerData.value,
      insertedAt,
    });
  }

  return err('operation', `unsupported user operation "${String(raw.operation)}"`);
}

function parseObjectOperation(raw: RawOperationParams): ParseResult<KnockOperation> {
  const collection = NonEmptyIdentifier.parse(raw.collection, 'collection');
  if (!collection.ok) return collection;

  const objectId = NonEmptyIdentifier.parse(raw.objectId, 'objectId');
  if (!objectId.ok) return objectId;

  if (raw.operation === 'set') {
    const name = parseOptionalString(raw.name, 'name');
    if (!name.ok) return name;
    const locale = parseOptionalString(raw.locale, 'locale');
    if (!locale.ok) return locale;
    const timezone = parseOptionalString(raw.timezone, 'timezone');
    if (!timezone.ok) return timezone;
    const channelData = parseOptionalJsonRecord(raw.channelData, 'channelData');
    if (!channelData.ok) return channelData;
    const preferences = parseOptionalJsonRecord(raw.preferences, 'preferences');
    if (!preferences.ok) return preferences;
    const customProperties = parseOptionalJsonRecord(raw.customProperties, 'customProperties');
    if (!customProperties.ok) return customProperties;

    const body: JsonRecord = { ...(customProperties.value ?? {}) };
    if (name.value !== undefined) body.name = name.value;
    if (locale.value !== undefined) body.locale = locale.value;
    if (timezone.value !== undefined) body.timezone = timezone.value;
    if (channelData.value !== undefined) body.channel_data = channelData.value;
    if (preferences.value !== undefined) body.preferences = preferences.value;

    return ok({
      resource: 'object',
      operation: 'set',
      collection: collection.value,
      objectId: objectId.value,
      body,
    });
  }

  if (raw.operation === 'get') {
    return ok({
      resource: 'object',
      operation: 'get',
      collection: collection.value,
      objectId: objectId.value,
    });
  }

  if (raw.operation === 'addSubscriptions') {
    const recipients = parseRecipientList(raw.recipients, 'recipients', 100);
    if (!recipients.ok) return recipients;

    const properties = parseOptionalJsonRecord(raw.properties, 'properties');
    if (!properties.ok) return properties;

    return ok({
      resource: 'object',
      operation: 'addSubscriptions',
      collection: collection.value,
      objectId: objectId.value,
      recipients: recipients.value,
      properties: properties.value,
    });
  }

  return err('operation', `unsupported object operation "${String(raw.operation)}"`);
}

function parseMessageOperation(raw: RawOperationParams): ParseResult<KnockOperation> {
  const messageId = NonEmptyIdentifier.parse(raw.messageId, 'messageId');
  if (!messageId.ok) return messageId;

  if (raw.operation === 'get') {
    return ok({
      resource: 'message',
      operation: 'get',
      messageId: messageId.value,
    });
  }

  if (raw.operation === 'getContent') {
    return ok({
      resource: 'message',
      operation: 'getContent',
      messageId: messageId.value,
    });
  }

  return err('operation', `unsupported message operation "${String(raw.operation)}"`);
}

export function parseKnockOperation(raw: RawOperationParams): ParseResult<KnockOperation> {
  switch (raw.resource) {
    case 'workflow':
      return parseWorkflowOperation(raw);
    case 'user':
      return parseUserOperation(raw);
    case 'object':
      return parseObjectOperation(raw);
    case 'message':
      return parseMessageOperation(raw);
    default:
      return err('resource', `unsupported resource "${String(raw.resource)}"`);
  }
}
