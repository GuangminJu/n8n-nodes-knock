import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import type { IExecuteFunctions, INode, INodeExecutionData } from 'n8n-workflow';
import { KnockApi } from '../credentials/KnockApi.credentials';
import { Knock } from '../nodes/Knock/Knock.node';
import { startMockKnockServer, type MockKnockServerHandle } from './mock-knock-server';

interface HarnessOptions {
  readonly credentials: Record<string, unknown>;
  readonly itemParams: ReadonlyArray<Record<string, unknown>>;
  readonly continueOnFail?: boolean;
}

function createExecuteContext(options: HarnessOptions): IExecuteFunctions {
  const inputData: INodeExecutionData[] = options.itemParams.map((_, idx) => ({
    json: { inputIndex: idx },
  }));

  const fakeNode = {
    id: 'knock-test-node',
    name: 'Knock',
    type: 'n8n-nodes-knock.knock',
    typeVersion: 1,
    position: [0, 0] as [number, number],
    parameters: {},
  } as unknown as INode;

  const ctx = {
    getInputData: () => inputData,
    getCredentials: async (name: string) => {
      assert.equal(name, 'knockApi');
      return options.credentials;
    },
    getNodeParameter: (paramName: string, itemIndex: number, fallbackValue?: unknown) => {
      const bag = options.itemParams[itemIndex] ?? {};
      if (Object.prototype.hasOwnProperty.call(bag, paramName)) {
        return bag[paramName];
      }
      return fallbackValue;
    },
    getNode: () => fakeNode,
    continueOnFail: () => options.continueOnFail === true,
  };

  return ctx as unknown as IExecuteFunctions;
}

test('KnockApi credential and Knock node metadata match n8n community node contract', () => {
  const cred = new KnockApi();
  assert.equal(cred.name, 'knockApi');
  assert.equal(cred.authenticate.type, 'generic');
  assert.equal(cred.authenticate.properties.headers?.Authorization, '=Bearer {{$credentials.apiKey}}');
  assert.equal(cred.test.request.url, '/v1/users');
  assert.equal(cred.test.request.method, 'GET');

  const node = new Knock();
  assert.equal(node.description.name, 'knock');
  assert.equal(node.description.usableAsTool, true);
  assert.equal(node.description.icon, 'file:knock.svg');
  assert.deepEqual(node.description.credentials, [{ name: 'knockApi', required: true }]);
});

test('Knock node executes all 12 Knock v1 operations against local mock server', async (t) => {
  const server: MockKnockServerHandle = await startMockKnockServer();
  t.after(() => server.close());

  const node = new Knock();
  const baseCreds = {
    apiKey: server.expectedApiKey,
    region: 'custom',
    baseUrl: server.baseUrl,
    branch: 'release-preview',
  };

  // 1. Workflow: trigger (with Idempotency-Key and X-Knock-Branch)
  {
    const [out] = await node.execute.call(
      createExecuteContext({
        credentials: baseCreds,
        itemParams: [
          {
            resource: 'workflow',
            operation: 'trigger',
            workflowKey: 'order-shipped',
            recipients: '["user_1", {"id":"proj_1","collection":"projects"}]',
            additionalFields: {
              actor: 'admin_1',
              cancellationKey: 'ord-500',
              idempotencyKey: 'idem-ord-500',
              tenant: 'acme-corp',
              sandboxMode: true,
              skipDelay: true,
              data: '{"tracking_number":"1Z999"}',
            },
          },
        ],
      }),
    );
    assert.equal(out.length, 1);
    assert.equal(out[0].json.workflow_run_id, 'wf_run_order-shipped_001');
    const last = server.requests.at(-1)!;
    assert.equal(last.method, 'POST');
    assert.equal(last.pathname, '/v1/workflows/order-shipped/trigger');
    assert.equal(last.headers.authorization, `Bearer ${server.expectedApiKey}`);
    assert.equal(last.headers['idempotency-key'], 'idem-ord-500');
    assert.equal(last.headers['x-knock-branch'], 'release-preview');
    assert.deepEqual(last.body, {
      recipients: ['user_1', { id: 'proj_1', collection: 'projects' }],
      actor: 'admin_1',
      cancellation_key: 'ord-500',
      tenant: 'acme-corp',
      data: { tracking_number: '1Z999' },
      settings: { sandbox_mode: true, skip_delay: true },
    });
  }

  // 2. Workflow: cancel (204 No Content)
  {
    const [out] = await node.execute.call(
      createExecuteContext({
        credentials: baseCreds,
        itemParams: [
          {
            resource: 'workflow',
            operation: 'cancel',
            workflowKey: 'order-shipped',
            cancellationKey: 'ord-500',
            cancelRecipients: '["user_1"]',
          },
        ],
      }),
    );
    assert.deepEqual(out[0].json, {
      cancelled: true,
      workflow_key: 'order-shipped',
      cancellation_key: 'ord-500',
    });
    const last = server.requests.at(-1)!;
    assert.equal(last.method, 'POST');
    assert.equal(last.pathname, '/v1/workflows/order-shipped/cancel');
    assert.deepEqual(last.body, { cancellation_key: 'ord-500', recipients: ['user_1'] });
  }

  // 3. User: identify
  {
    const [out] = await node.execute.call(
      createExecuteContext({
        credentials: baseCreds,
        itemParams: [
          {
            resource: 'user',
            operation: 'identify',
            userId: 'user_42',
            identifyFields: {
              name: 'Ada Lovelace',
              email: 'ada@example.com',
              phoneNumber: '+15550001234',
              timezone: 'Europe/London',
              customProperties: '{"plan":"enterprise"}',
            },
          },
        ],
      }),
    );
    assert.equal(out[0].json.id, 'user_42');
    assert.equal(out[0].json.plan, 'enterprise');
    assert.equal(out[0].json.phone_number, '+15550001234');
    assert.equal(server.requests.at(-1)?.method, 'PUT');
    assert.equal(server.requests.at(-1)?.pathname, '/v1/users/user_42');
  }

  // 4. User: get
  {
    const [out] = await node.execute.call(
      createExecuteContext({
        credentials: baseCreds,
        itemParams: [{ resource: 'user', operation: 'get', userId: 'user_42' }],
      }),
    );
    assert.equal(out[0].json.id, 'user_42');
    assert.equal(out[0].json.email, 'ada@example.com');
  }

  // 5. User: getPreferences
  {
    const [out] = await node.execute.call(
      createExecuteContext({
        credentials: baseCreds,
        itemParams: [
          {
            resource: 'user',
            operation: 'getPreferences',
            userId: 'user_42',
            preferenceSetId: 'default',
            tenant: 'acme-corp',
          },
        ],
      }),
    );
    assert.equal(out[0].json.id, 'default');
    assert.equal(out[0].json.tenant, 'acme-corp');
    assert.equal(server.requests.at(-1)?.pathname, '/v1/users/user_42/preferences/default');
    assert.equal(server.requests.at(-1)?.rawQuery, 'tenant=acme-corp');
  }

  // 6. User: setPreferences
  {
    const [out] = await node.execute.call(
      createExecuteContext({
        credentials: baseCreds,
        itemParams: [
          {
            resource: 'user',
            operation: 'setPreferences',
            userId: 'user_42',
            preferenceSetId: 'default',
            preferenceFields: {
              persistenceStrategy: 'merge',
              channelTypes: '{"email":true,"sms":false}',
              categories: '{"marketing":false}',
              commercialSubscribed: 'true',
            },
          },
        ],
      }),
    );
    assert.equal(out[0].json.persistence_strategy_received, 'merge');
    assert.deepEqual(out[0].json.channel_types, { email: true, sms: false });
    assert.equal(out[0].json.commercial_subscribed, true);
  }

  // 7. User: listMessages (single page with Phoenix bracket filters)
  {
    const [out] = await node.execute.call(
      createExecuteContext({
        credentials: baseCreds,
        itemParams: [
          {
            resource: 'user',
            operation: 'listMessages',
            userId: 'user_42',
            returnAll: false,
            pageSize: 2,
            messageFilters: {
              status: ['delivered', 'sent'],
              engagementStatus: ['seen'],
              insertedAtGte: '2026-12-01T00:00:00Z',
            },
          },
        ],
      }),
    );
    assert.equal(out.length, 1);
    const items = out[0].json.items as Array<{ id: string }>;
    const pageInfo = out[0].json.page_info as { after: string };
    assert.equal(items.length, 2);
    assert.equal(pageInfo.after, 'cursor_page_2');
    const qs = server.requests.at(-1)!.rawQuery;
    assert.match(qs, /status%5B%5D=delivered&status%5B%5D=sent/);
    assert.match(qs, /engagement_status%5B%5D=seen/);
    assert.match(qs, /inserted_at\.gte=2026-12-01T00%3A00%3A00Z/);
  }

  // 8. User: listMessages (returnAll auto-pagination across 3 pages + limit)
  {
    const [allOut] = await node.execute.call(
      createExecuteContext({
        credentials: baseCreds,
        itemParams: [
          {
            resource: 'user',
            operation: 'listMessages',
            userId: 'user_42',
            returnAll: true,
            pageSize: 2,
          },
        ],
      }),
    );
    assert.deepEqual(
      allOut.map((entry) => entry.json.id),
      ['msg_1', 'msg_2', 'msg_3', 'msg_4', 'msg_5'],
    );

    const [limitedOut] = await node.execute.call(
      createExecuteContext({
        credentials: baseCreds,
        itemParams: [
          {
            resource: 'user',
            operation: 'listMessages',
            userId: 'user_42',
            returnAll: true,
            limit: 3,
            pageSize: 2,
          },
        ],
      }),
    );
    assert.deepEqual(
      limitedOut.map((entry) => entry.json.id),
      ['msg_1', 'msg_2', 'msg_3'],
    );

    // Cyclic cursor guard stops safely instead of infinite looping
    const [loopOut] = await node.execute.call(
      createExecuteContext({
        credentials: baseCreds,
        itemParams: [
          {
            resource: 'user',
            operation: 'listMessages',
            userId: 'user_cursor_loop',
            returnAll: true,
            pageSize: 1,
          },
        ],
      }),
    );
    assert.equal(loopOut.length, 2);
  }

  // 9. Object: set
  {
    const [out] = await node.execute.call(
      createExecuteContext({
        credentials: baseCreds,
        itemParams: [
          {
            resource: 'object',
            operation: 'set',
            collection: 'projects',
            objectId: 'proj_apollo',
            objectFields: {
              name: 'Apollo Launch',
              locale: 'en-US',
              customProperties: '{"tier":"critical"}',
            },
          },
        ],
      }),
    );
    assert.equal(out[0].json.collection, 'projects');
    assert.equal(out[0].json.id, 'proj_apollo');
    assert.equal(server.requests.at(-1)?.method, 'PUT');
    assert.equal(server.requests.at(-1)?.pathname, '/v1/objects/projects/proj_apollo');
  }

  // 10. Object: get
  {
    const [out] = await node.execute.call(
      createExecuteContext({
        credentials: baseCreds,
        itemParams: [
          {
            resource: 'object',
            operation: 'get',
            collection: 'projects',
            objectId: 'proj_apollo',
          },
        ],
      }),
    );
    assert.equal(out[0].json.id, 'proj_apollo');
    assert.equal(server.requests.at(-1)?.method, 'GET');
  }

  // 11. Object: addSubscriptions
  {
    const [out] = await node.execute.call(
      createExecuteContext({
        credentials: baseCreds,
        itemParams: [
          {
            resource: 'object',
            operation: 'addSubscriptions',
            collection: 'projects',
            objectId: 'proj_apollo',
            subscriptionRecipients: '["user_42", "user_99"]',
            subscriptionProperties: '{"role":"owner"}',
          },
        ],
      }),
    );
    assert.equal(out[0].json.collection, 'projects');
    assert.equal(out[0].json.object_id, 'proj_apollo');
    const subs = out[0].json.subscriptions as Array<{ recipient: string }>;
    assert.equal(subs.length, 2);
    assert.equal(subs[0].recipient, 'user_42');
    assert.equal(server.requests.at(-1)?.pathname, '/v1/objects/projects/proj_apollo/subscriptions');
  }

  // 12. Message: get & getContent
  {
    const [msgOut] = await node.execute.call(
      createExecuteContext({
        credentials: baseCreds,
        itemParams: [{ resource: 'message', operation: 'get', messageId: 'msg_1' }],
      }),
    );
    assert.equal(msgOut[0].json.id, 'msg_1');
    assert.equal(msgOut[0].json.status, 'delivered');

    const [contentOut] = await node.execute.call(
      createExecuteContext({
        credentials: baseCreds,
        itemParams: [{ resource: 'message', operation: 'getContent', messageId: 'msg_1' }],
      }),
    );
    assert.equal(contentOut[0].json.message_id, 'msg_1');
    assert.equal(
      (contentOut[0].json.data as Record<string, unknown>).subject,
      'Your order has shipped',
    );
  }
});

test('Knock node redacts secrets in API errors and supports continueOnFail across items', async (t) => {
  const server = await startMockKnockServer();
  t.after(() => server.close());

  const node = new Knock();

  // Wrong API key triggers Knock 403 AuthenticationError envelope
  await assert.rejects(
    async () => {
      await node.execute.call(
        createExecuteContext({
          credentials: {
            apiKey: 'sk_test_wrong_key',
            region: 'custom',
            baseUrl: server.baseUrl,
          },
          itemParams: [{ resource: 'user', operation: 'get', userId: 'user_42' }],
        }),
      );
    },
    (err: Error) => {
      assert.match(err.message, /Knock API error \(403\)/);
      assert.match(err.message, /\[authorization\]/);
      assert.equal(err.message.includes('sk_test_wrong_key'), false);
      return true;
    },
  );

  // Server echoing secret key in 422 error body is redacted completely
  await assert.rejects(
    async () => {
      await node.execute.call(
        createExecuteContext({
          credentials: {
            apiKey: server.expectedApiKey,
            region: 'custom',
            baseUrl: server.baseUrl,
          },
          itemParams: [
            {
              resource: 'workflow',
              operation: 'trigger',
              workflowKey: 'trigger-error-leak',
              recipients: '["user_1"]',
            },
          ],
        }),
      );
    },
    (err: Error) => {
      assert.match(err.message, /Knock API error \(422\)/);
      assert.match(err.message, /\[REDACTED\]/);
      assert.equal(err.message.includes(server.expectedApiKey), false);
      return true;
    },
  );

  // continueOnFail preserves pairedItem indices across successful and failing items
  const [out] = await node.execute.call(
    createExecuteContext({
      credentials: {
        apiKey: server.expectedApiKey,
        region: 'custom',
        baseUrl: server.baseUrl,
      },
      continueOnFail: true,
      itemParams: [
        { resource: 'user', operation: 'get', userId: 'missing_user' },
        { resource: 'user', operation: 'get', userId: 'user_42' },
      ],
    }),
  );
  assert.equal(out.length, 2);
  assert.match(String(out[0].json.error), /Knock API error \(404\)/);
  assert.deepEqual(out[0].pairedItem, { item: 0 });
  assert.equal(out[1].json.id, 'user_42');
  assert.deepEqual(out[1].pairedItem, { item: 1 });
});

test('Example workflow JSON is valid and uses n8n-nodes-knock.knock with knockApi credentials', () => {
  const workflowPath = path.resolve(
    __dirname,
    '..',
    '..',
    'examples',
    'webhook-event-to-knock-workflow.json',
  );
  const raw = readFileSync(workflowPath, 'utf8');
  const workflow = JSON.parse(raw) as {
    name: string;
    nodes: Array<{ name: string; type: string; credentials?: Record<string, unknown>; parameters: Record<string, unknown> }>;
    connections: Record<string, unknown>;
  };

  assert.equal(workflow.name, 'Webhook Event to Knock Multi-Channel Workflow');
  assert.equal(workflow.nodes.length, 4);

  const knockNodes = workflow.nodes.filter((n) => n.type === 'n8n-nodes-knock.knock');
  assert.equal(knockNodes.length, 2);
  assert.equal(knockNodes[0].parameters.resource, 'user');
  assert.equal(knockNodes[0].parameters.operation, 'identify');
  assert.ok(knockNodes[0].credentials?.knockApi);

  assert.equal(knockNodes[1].parameters.resource, 'workflow');
  assert.equal(knockNodes[1].parameters.operation, 'trigger');
  assert.ok(knockNodes[1].credentials?.knockApi);
  assert.ok(workflow.connections['Receive Application Event']);
  assert.ok(workflow.connections['Knock: Identify Recipient']);
  assert.ok(workflow.connections['Knock: Trigger Multi-Channel Workflow']);
});
