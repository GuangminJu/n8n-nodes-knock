import type { INodeProperties } from 'n8n-workflow';

export const objectOperations: INodeProperties[] = [
  {
    displayName: 'Operation',
    name: 'operation',
    type: 'options',
    noDataExpression: true,
    displayOptions: {
      show: {
        resource: ['object'],
      },
    },
    options: [
      {
        name: 'Set',
        value: 'set',
        action: 'Set an object',
        description: 'Create or update an object in a collection (PUT /v1/objects/{collection}/{id})',
      },
      {
        name: 'Get',
        value: 'get',
        action: 'Get an object',
        description: 'Retrieve an object from a collection (GET /v1/objects/{collection}/{id})',
      },
      {
        name: 'Add Subscriptions',
        value: 'addSubscriptions',
        action: 'Add object subscriptions',
        description: 'Subscribe recipients to an object (POST /v1/objects/{collection}/{object_id}/subscriptions)',
      },
    ],
    default: 'set',
  },
];

export const objectFields: INodeProperties[] = [
  {
    displayName: 'Collection',
    name: 'collection',
    type: 'string',
    required: true,
    default: '',
    placeholder: 'projects',
    displayOptions: {
      show: {
        resource: ['object'],
      },
    },
    description: 'The Knock collection name',
  },
  {
    displayName: 'Object ID',
    name: 'objectId',
    type: 'string',
    required: true,
    default: '',
    placeholder: 'project_123',
    displayOptions: {
      show: {
        resource: ['object'],
      },
    },
    description: 'The unique identifier of the object within the collection',
  },
  {
    displayName: 'Recipients (JSON)',
    name: 'subscriptionRecipients',
    type: 'json',
    required: true,
    default: '["user_1"]',
    displayOptions: {
      show: {
        resource: ['object'],
        operation: ['addSubscriptions'],
      },
    },
    description: 'JSON array of up to 100 user IDs or inline recipient objects to subscribe',
  },
  {
    displayName: 'Subscription Properties (JSON)',
    name: 'subscriptionProperties',
    type: 'json',
    default: '',
    displayOptions: {
      show: {
        resource: ['object'],
        operation: ['addSubscriptions'],
      },
    },
    description: 'Optional custom JSON properties attached to the subscription relationship',
  },
  {
    displayName: 'Additional Fields',
    name: 'objectFields',
    type: 'collection',
    placeholder: 'Add Field',
    default: {},
    displayOptions: {
      show: {
        resource: ['object'],
        operation: ['set'],
      },
    },
    options: [
      {
        displayName: 'Channel Data (JSON)',
        name: 'channelData',
        type: 'json',
        default: '{}',
      },
      {
        displayName: 'Custom Properties (JSON)',
        name: 'customProperties',
        type: 'json',
        default: '{}',
      },
      {
        displayName: 'Locale',
        name: 'locale',
        type: 'string',
        default: '',
      },
      {
        displayName: 'Name',
        name: 'name',
        type: 'string',
        default: '',
      },
      {
        displayName: 'Preferences (JSON)',
        name: 'preferences',
        type: 'json',
        default: '{}',
      },
      {
        displayName: 'Timezone',
        name: 'timezone',
        type: 'string',
        default: '',
      },
    ],
  },
];
