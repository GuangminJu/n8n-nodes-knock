import assert from 'node:assert/strict';
import test from 'node:test';
import { serializeKnockQuery } from '../src/core/QueryString';
import { buildKnockRequest } from '../src/core/RequestBuilder';
import { parseKnockOperation } from '../src/domain/OperationInput';

test('serializeKnockQuery matches Knock Phoenix/Plug bracket and indexed array rules', () => {
  const qs = serializeKnockQuery({
    page_size: 25,
    status: ['delivered', 'sent'],
    engagement_status: ['seen'],
    'inserted_at.gte': '2026-01-01T00:00:00Z',
    objects: [{ id: 'proj_1', collection: 'projects' }],
    ignored: undefined,
  });

  assert.equal(
    qs,
    [
      'page_size=25',
      'status%5B%5D=delivered',
      'status%5B%5D=sent',
      'engagement_status%5B%5D=seen',
      'inserted_at.gte=2026-01-01T00%3A00%3A00Z',
      'objects%5B0%5D%5Bid%5D=proj_1',
      'objects%5B0%5D%5Bcollection%5D=projects',
    ].join('&'),
  );
  assert.equal(qs.includes('status%5B0%5D'), false);
});

test('buildKnockRequest builds exact paths, URL encoding, headers, and bodies across resources', () => {
  const triggerOp = parseKnockOperation({
    resource: 'workflow',
    operation: 'trigger',
    workflowKey: 'order/shipped v1',
    recipients: '["user_1", {"id":"proj_1","collection":"projects"}]',
    actor: 'actor_1',
    cancellationKey: 'cancel-99',
    tenant: 'acme',
    data: '{"order_id":"ord_123"}',
    sandboxMode: true,
    skipDelay: false,
    idempotencyKey: 'idem-001',
  });
  assert.equal(triggerOp.ok, true);
  if (!triggerOp.ok) return;

  const triggerReq = buildKnockRequest(triggerOp.value);
  assert.equal(triggerReq.method, 'POST');
  assert.equal(triggerReq.path, '/v1/workflows/order%2Fshipped%20v1/trigger');
  assert.deepEqual(triggerReq.headers, { 'Idempotency-Key': 'idem-001' });
  assert.deepEqual(triggerReq.body, {
    recipients: ['user_1', { id: 'proj_1', collection: 'projects' }],
    actor: 'actor_1',
    data: { order_id: 'ord_123' },
    cancellation_key: 'cancel-99',
    tenant: 'acme',
    settings: { sandbox_mode: true, skip_delay: false },
  });

  const cancelOp = parseKnockOperation({
    resource: 'workflow',
    operation: 'cancel',
    workflowKey: 'order-shipped',
    cancellationKey: 'cancel-99',
    recipients: '["user_1", {"id":"proj_1","collection":"projects"}]',
  });
  assert.equal(cancelOp.ok, true);
  if (!cancelOp.ok) return;

  const cancelReq = buildKnockRequest(cancelOp.value);
  assert.equal(cancelReq.method, 'POST');
  assert.equal(cancelReq.path, '/v1/workflows/order-shipped/cancel');
  assert.equal(cancelReq.expectEmptyResponse, true);
  assert.deepEqual(cancelReq.body, {
    cancellation_key: 'cancel-99',
    recipients: ['user_1', { id: 'proj_1', collection: 'projects' }],
  });

  const listOp = parseKnockOperation({
    resource: 'user',
    operation: 'listMessages',
    userId: 'user@example.com',
    pageSize: 10,
    status: ['sent', 'delivered'],
    insertedAtGt: '2026-12-01T00:00:00Z',
  });
  assert.equal(listOp.ok, true);
  if (!listOp.ok) return;

  const listReq = buildKnockRequest(listOp.value, { afterCursor: 'cur_2' });
  assert.equal(listReq.method, 'GET');
  assert.equal(listReq.path, '/v1/users/user%40example.com/messages');
  assert.match(listReq.queryString, /after=cur_2/);
  assert.match(listReq.queryString, /status%5B%5D=sent&status%5B%5D=delivered/);
  assert.match(listReq.queryString, /inserted_at\.gt=2026-12-01T00%3A00%3A00Z/);

  const subOp = parseKnockOperation({
    resource: 'object',
    operation: 'addSubscriptions',
    collection: 'projects',
    objectId: 'proj/42',
    recipients: '["user_1"]',
    properties: '{"role":"watcher"}',
  });
  assert.equal(subOp.ok, true);
  if (!subOp.ok) return;

  const subReq = buildKnockRequest(subOp.value);
  assert.equal(subReq.method, 'POST');
  assert.equal(subReq.path, '/v1/objects/projects/proj%2F42/subscriptions');
  assert.deepEqual(subReq.body, {
    recipients: ['user_1'],
    properties: { role: 'watcher' },
  });

  const contentOp = parseKnockOperation({
    resource: 'message',
    operation: 'getContent',
    messageId: 'msg_abc123',
  });
  assert.equal(contentOp.ok, true);
  if (!contentOp.ok) return;

  const contentReq = buildKnockRequest(contentOp.value);
  assert.equal(contentReq.method, 'GET');
  assert.equal(contentReq.path, '/v1/messages/msg_abc123/content');
});
