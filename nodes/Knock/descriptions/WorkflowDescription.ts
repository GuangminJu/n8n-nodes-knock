import type { INodeProperties } from 'n8n-workflow';

export const workflowOperations: INodeProperties[] = [
  {
    displayName: 'Operation',
    name: 'operation',
    type: 'options',
    noDataExpression: true,
    displayOptions: {
      show: {
        resource: ['workflow'],
      },
    },
    options: [
      {
        name: 'Trigger',
        value: 'trigger',
        action: 'Trigger a workflow',
        description: 'Trigger a Knock workflow for one or more recipients (POST /v1/workflows/{key}/trigger)',
      },
      {
        name: 'Cancel',
        value: 'cancel',
        action: 'Cancel a workflow',
        description: 'Cancel queued workflow runs by cancellation key (POST /v1/workflows/{key}/cancel)',
      },
    ],
    default: 'trigger',
  },
];

export const workflowFields: INodeProperties[] = [
  {
    displayName: 'Workflow Key',
    name: 'workflowKey',
    type: 'string',
    required: true,
    default: '',
    placeholder: 'order-shipped',
    displayOptions: {
      show: {
        resource: ['workflow'],
        operation: ['trigger', 'cancel'],
      },
    },
    description: 'The key of the Knock workflow',
  },
  {
    displayName: 'Recipients (JSON)',
    name: 'recipients',
    type: 'json',
    required: true,
    default: '["user_1"]',
    displayOptions: {
      show: {
        resource: ['workflow'],
        operation: ['trigger'],
      },
    },
    description:
      'JSON array of user IDs or inline recipient objects (users or objects with collection), up to 1,000 recipients',
  },
  {
    displayName: 'Cancellation Key',
    name: 'cancellationKey',
    type: 'string',
    required: true,
    default: '',
    placeholder: 'order-12345',
    displayOptions: {
      show: {
        resource: ['workflow'],
        operation: ['cancel'],
      },
    },
    description: 'The cancellation key supplied when the workflow was triggered',
  },
  {
    displayName: 'Recipients (JSON)',
    name: 'cancelRecipients',
    type: 'json',
    default: '',
    displayOptions: {
      show: {
        resource: ['workflow'],
        operation: ['cancel'],
      },
    },
    description:
      'Optional JSON array of recipient references (user IDs or { "id", "collection" }) to scope cancellation',
  },
  {
    displayName: 'Additional Fields',
    name: 'additionalFields',
    type: 'collection',
    placeholder: 'Add Field',
    default: {},
    displayOptions: {
      show: {
        resource: ['workflow'],
        operation: ['trigger'],
      },
    },
    options: [
      {
        displayName: 'Actor',
        name: 'actor',
        type: 'string',
        default: '',
        description: 'User ID string or inline recipient JSON object representing the actor',
      },
      {
        displayName: 'Cancellation Key',
        name: 'cancellationKey',
        type: 'string',
        default: '',
        description: 'Unique key allowing subsequent cancellation of this workflow run',
      },
      {
        displayName: 'Data (JSON)',
        name: 'data',
        type: 'json',
        default: '{}',
        description: 'JSON object of template variables passed into the workflow execution',
      },
      {
        displayName: 'Idempotency Key',
        name: 'idempotencyKey',
        type: 'string',
        default: '',
        description: 'Optional Idempotency-Key HTTP header to safely deduplicate retries',
      },
      {
        displayName: 'Sandbox Mode',
        name: 'sandboxMode',
        type: 'boolean',
        default: false,
        description: 'Whether to enable sandbox mode (prevents delivery to downstream providers)',
      },
      {
        displayName: 'Skip Delay',
        name: 'skipDelay',
        type: 'boolean',
        default: false,
        description: 'Whether to skip all delay steps for this workflow trigger',
      },
      {
        displayName: 'Tenant',
        name: 'tenant',
        type: 'string',
        default: '',
        description: 'Tenant ID string or inline tenant JSON object',
      },
    ],
  },
];
