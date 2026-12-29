import type { INodeProperties } from 'n8n-workflow';

export const userOperations: INodeProperties[] = [
  {
    displayName: 'Operation',
    name: 'operation',
    type: 'options',
    noDataExpression: true,
    displayOptions: {
      show: {
        resource: ['user'],
      },
    },
    options: [
      {
        name: 'Identify',
        value: 'identify',
        action: 'Identify a user',
        description: 'Create or update a user (PUT /v1/users/{user_id})',
      },
      {
        name: 'Get',
        value: 'get',
        action: 'Get a user',
        description: 'Retrieve a user by ID (GET /v1/users/{user_id})',
      },
      {
        name: 'Get Preferences',
        value: 'getPreferences',
        action: 'Get user preferences',
        description: 'Retrieve a user preference set (GET /v1/users/{user_id}/preferences/{id})',
      },
      {
        name: 'Set Preferences',
        value: 'setPreferences',
        action: 'Set user preferences',
        description: 'Update a user preference set (PUT /v1/users/{user_id}/preferences/{id})',
      },
      {
        name: 'List Messages',
        value: 'listMessages',
        action: 'List user messages',
        description: 'List messages for a user with optional filters and cursor pagination (GET /v1/users/{user_id}/messages)',
      },
    ],
    default: 'identify',
  },
];

export const userFields: INodeProperties[] = [
  {
    displayName: 'User ID',
    name: 'userId',
    type: 'string',
    required: true,
    default: '',
    placeholder: 'user_123',
    displayOptions: {
      show: {
        resource: ['user'],
      },
    },
    description: 'The unique identifier of the user in Knock',
  },
  {
    displayName: 'Preference Set ID',
    name: 'preferenceSetId',
    type: 'string',
    default: 'default',
    displayOptions: {
      show: {
        resource: ['user'],
        operation: ['getPreferences', 'setPreferences'],
      },
    },
    description: 'Preference set identifier ("default" or a tenant ID)',
  },
  {
    displayName: 'Tenant',
    name: 'tenant',
    type: 'string',
    default: '',
    displayOptions: {
      show: {
        resource: ['user'],
        operation: ['getPreferences'],
      },
    },
    description: 'Optional tenant identifier query parameter',
  },
  {
    displayName: 'Additional Fields',
    name: 'identifyFields',
    type: 'collection',
    placeholder: 'Add Field',
    default: {},
    displayOptions: {
      show: {
        resource: ['user'],
        operation: ['identify'],
      },
    },
    options: [
      {
        displayName: 'Avatar URL',
        name: 'avatar',
        type: 'string',
        default: '',
      },
      {
        displayName: 'Channel Data (JSON)',
        name: 'channelData',
        type: 'json',
        default: '{}',
        description: 'Inline channel data keyed by Knock channel ID',
      },
      {
        displayName: 'Custom Properties (JSON)',
        name: 'customProperties',
        type: 'json',
        default: '{}',
        description: 'Additional custom attributes merged into the user record',
      },
      {
        displayName: 'Email',
        name: 'email',
        type: 'string',
        default: '',
        placeholder: 'name@example.com',
      },
      {
        displayName: 'Locale',
        name: 'locale',
        type: 'string',
        default: '',
        placeholder: 'en-US',
      },
      {
        displayName: 'Name',
        name: 'name',
        type: 'string',
        default: '',
      },
      {
        displayName: 'Phone Number',
        name: 'phoneNumber',
        type: 'string',
        default: '',
        placeholder: '+15551234567',
        description: 'E.164 phone number for SMS channels',
      },
      {
        displayName: 'Preferences (JSON)',
        name: 'preferences',
        type: 'json',
        default: '{}',
        description: 'Inline preference sets keyed by preference set ID',
      },
      {
        displayName: 'Timezone',
        name: 'timezone',
        type: 'string',
        default: '',
        placeholder: 'America/New_York',
      },
    ],
  },
  {
    displayName: 'Preference Fields',
    name: 'preferenceFields',
    type: 'collection',
    placeholder: 'Add Field',
    default: {},
    displayOptions: {
      show: {
        resource: ['user'],
        operation: ['setPreferences'],
      },
    },
    options: [
      {
        displayName: 'Categories (JSON)',
        name: 'categories',
        type: 'json',
        default: '{}',
      },
      {
        displayName: 'Channel Types (JSON)',
        name: 'channelTypes',
        type: 'json',
        default: '{}',
        description: 'Preferences by channel type (e.g. { "email": true, "sms": false })',
      },
      {
        displayName: 'Channels (JSON)',
        name: 'channels',
        type: 'json',
        default: '{}',
        description: 'Preferences keyed by Knock channel ID',
      },
      {
        displayName: 'Commercial Subscribed (JSON or Boolean)',
        name: 'commercialSubscribed',
        type: 'string',
        default: '',
        description: 'Boolean ("true"/"false") or JSON conditions object',
      },
      {
        displayName: 'Persistence Strategy',
        name: 'persistenceStrategy',
        type: 'options',
        options: [
          { name: 'Replace (Default)', value: 'replace' },
          { name: 'Merge', value: 'merge' },
        ],
        default: 'merge',
        description: 'Controls __persistence_strategy__ when updating preferences',
      },
      {
        displayName: 'Workflows (JSON)',
        name: 'workflows',
        type: 'json',
        default: '{}',
      },
    ],
  },
  {
    displayName: 'Return All',
    name: 'returnAll',
    type: 'boolean',
    default: false,
    displayOptions: {
      show: {
        resource: ['user'],
        operation: ['listMessages'],
      },
    },
    description: 'Whether to auto-paginate using page_info.after and return all matching messages as individual items',
  },
  {
    displayName: 'Limit',
    name: 'limit',
    type: 'number',
    default: 50,
    typeOptions: {
      minValue: 1,
    },
    displayOptions: {
      show: {
        resource: ['user'],
        operation: ['listMessages'],
        returnAll: [true],
      },
    },
    description: 'Maximum number of messages to return across paginated requests',
  },
  {
    displayName: 'Page Size',
    name: 'pageSize',
    type: 'number',
    default: 50,
    typeOptions: {
      minValue: 1,
      maxValue: 50,
    },
    displayOptions: {
      show: {
        resource: ['user'],
        operation: ['listMessages'],
      },
    },
    description: 'Number of messages requested per API page (1-50)',
  },
  {
    displayName: 'Filters',
    name: 'messageFilters',
    type: 'collection',
    placeholder: 'Add Filter',
    default: {},
    displayOptions: {
      show: {
        resource: ['user'],
        operation: ['listMessages'],
      },
    },
    options: [
      {
        displayName: 'After Cursor',
        name: 'after',
        type: 'string',
        default: '',
      },
      {
        displayName: 'Before Cursor',
        name: 'before',
        type: 'string',
        default: '',
      },
      {
        displayName: 'Channel ID',
        name: 'channelId',
        type: 'string',
        default: '',
      },
      {
        displayName: 'Engagement Status',
        name: 'engagementStatus',
        type: 'multiOptions',
        options: [
          { name: 'Archived', value: 'archived' },
          { name: 'Interacted', value: 'interacted' },
          { name: 'Link Clicked', value: 'link_clicked' },
          { name: 'Read', value: 'read' },
          { name: 'Seen', value: 'seen' },
          { name: 'Unarchived', value: 'unarchived' },
          { name: 'Unread', value: 'unread' },
          { name: 'Unseen', value: 'unseen' },
        ],
        default: [],
      },
      {
        displayName: 'Inserted After (gt)',
        name: 'insertedAtGt',
        type: 'string',
        default: '',
        description: 'ISO 8601 timestamp for inserted_at.gt',
      },
      {
        displayName: 'Inserted On or After (gte)',
        name: 'insertedAtGte',
        type: 'string',
        default: '',
        description: 'ISO 8601 timestamp for inserted_at.gte',
      },
      {
        displayName: 'Inserted Before (lt)',
        name: 'insertedAtLt',
        type: 'string',
        default: '',
        description: 'ISO 8601 timestamp for inserted_at.lt',
      },
      {
        displayName: 'Inserted On or Before (lte)',
        name: 'insertedAtLte',
        type: 'string',
        default: '',
        description: 'ISO 8601 timestamp for inserted_at.lte',
      },
      {
        displayName: 'Message IDs',
        name: 'messageIds',
        type: 'string',
        default: '',
        description: 'Comma-separated list or JSON array of message IDs (max 50)',
      },
      {
        displayName: 'Source Workflow Key',
        name: 'source',
        type: 'string',
        default: '',
      },
      {
        displayName: 'Status',
        name: 'status',
        type: 'multiOptions',
        options: [
          { name: 'Bounced', value: 'bounced' },
          { name: 'Delivered', value: 'delivered' },
          { name: 'Delivery Attempted', value: 'delivery_attempted' },
          { name: 'Not Sent', value: 'not_sent' },
          { name: 'Queued', value: 'queued' },
          { name: 'Sent', value: 'sent' },
          { name: 'Undelivered', value: 'undelivered' },
        ],
        default: [],
      },
      {
        displayName: 'Tenant',
        name: 'tenant',
        type: 'string',
        default: '',
      },
      {
        displayName: 'Trigger Data (JSON String)',
        name: 'triggerData',
        type: 'string',
        default: '',
      },
      {
        displayName: 'Workflow Categories',
        name: 'workflowCategories',
        type: 'string',
        default: '',
        description: 'Comma-separated list or JSON array of workflow categories',
      },
      {
        displayName: 'Workflow Recipient Run ID',
        name: 'workflowRecipientRunId',
        type: 'string',
        default: '',
      },
      {
        displayName: 'Workflow Run ID',
        name: 'workflowRunId',
        type: 'string',
        default: '',
      },
    ],
  },
];
