import type {
  IAuthenticateGeneric,
  ICredentialTestRequest,
  ICredentialType,
  INodeProperties,
} from 'n8n-workflow';

export class KnockApi implements ICredentialType {
  name = 'knockApi';

  displayName = 'Knock API';

  documentationUrl = 'https://docs.knock.app/api-reference/overview/authentication';

  properties: INodeProperties[] = [
    {
      displayName: 'Secret API Key',
      name: 'apiKey',
      type: 'string',
      typeOptions: { password: true },
      default: '',
      required: true,
      placeholder: 'sk_test_...',
      description: 'Your Knock secret API key (used as a Bearer token in the Authorization header)',
    },
    {
      displayName: 'Region',
      name: 'region',
      type: 'options',
      options: [
        {
          name: 'US (https://api.knock.app)',
          value: 'us',
        },
        {
          name: 'EU (https://api.eu.knock.app)',
          value: 'eu',
        },
        {
          name: 'Custom Base URL',
          value: 'custom',
        },
      ],
      default: 'us',
      description: 'Knock API regional endpoint',
    },
    {
      displayName: 'Base URL',
      name: 'baseUrl',
      type: 'string',
      default: 'https://api.knock.app',
      required: true,
      displayOptions: {
        show: {
          region: ['custom'],
        },
      },
      description: 'Custom Knock API base URL (e.g. for local testing or dedicated proxies)',
    },
    {
      displayName: 'Branch',
      name: 'branch',
      type: 'string',
      default: '',
      description: 'Optional Knock branch slug sent via the X-Knock-Branch header',
    },
  ];

  authenticate: IAuthenticateGeneric = {
    type: 'generic',
    properties: {
      headers: {
        Authorization: '=Bearer {{$credentials.apiKey}}',
      },
    },
  };

  test: ICredentialTestRequest = {
    request: {
      baseURL:
        '={{$credentials.region === "eu" ? "https://api.eu.knock.app" : ($credentials.region === "custom" ? $credentials.baseUrl : "https://api.knock.app")}}',
      url: '/v1/users',
      method: 'GET',
      qs: {
        page_size: 1,
      },
    },
  };
}
