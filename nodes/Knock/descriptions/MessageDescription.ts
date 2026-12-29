import type { INodeProperties } from 'n8n-workflow';

export const messageOperations: INodeProperties[] = [
  {
    displayName: 'Operation',
    name: 'operation',
    type: 'options',
    noDataExpression: true,
    displayOptions: {
      show: {
        resource: ['message'],
      },
    },
    options: [
      {
        name: 'Get',
        value: 'get',
        action: 'Get a message',
        description: 'Retrieve a message by ID (GET /v1/messages/{message_id})',
      },
      {
        name: 'Get Content',
        value: 'getContent',
        action: 'Get message content',
        description: 'Retrieve rendered content for a message (GET /v1/messages/{message_id}/content)',
      },
    ],
    default: 'get',
  },
];

export const messageFields: INodeProperties[] = [
  {
    displayName: 'Message ID',
    name: 'messageId',
    type: 'string',
    required: true,
    default: '',
    placeholder: '1jNaXzB2RZX3LY8wVQnfCKyPnv7',
    displayOptions: {
      show: {
        resource: ['message'],
      },
    },
    description: 'The unique identifier of the Knock message',
  },
];
