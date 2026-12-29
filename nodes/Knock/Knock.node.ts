import {
  NodeConnectionTypes,
  NodeOperationError,
  type IDataObject,
  type IExecuteFunctions,
  type INodeExecutionData,
  type INodeType,
  type INodeTypeDescription,
} from 'n8n-workflow';
import { parseKnockConfig } from '../../src/domain/KnockConfig';
import { parseKnockOperation, type RawOperationParams } from '../../src/domain/OperationInput';
import { formatParseError } from '../../src/domain/ParseResult';
import { KnockClient } from '../../src/transport/KnockClient';
import { messageFields, messageOperations } from './descriptions/MessageDescription';
import { objectFields, objectOperations } from './descriptions/ObjectDescription';
import { userFields, userOperations } from './descriptions/UserDescription';
import { workflowFields, workflowOperations } from './descriptions/WorkflowDescription';

function readRawParamsForItem(context: IExecuteFunctions, itemIndex: number): RawOperationParams {
  const resource = context.getNodeParameter('resource', itemIndex) as string;
  const operation = context.getNodeParameter('operation', itemIndex) as string;

  if (resource === 'workflow') {
    if (operation === 'trigger') {
      const additional = context.getNodeParameter('additionalFields', itemIndex, {}) as IDataObject;
      return {
        resource,
        operation,
        workflowKey: context.getNodeParameter('workflowKey', itemIndex),
        recipients: context.getNodeParameter('recipients', itemIndex),
        actor: additional.actor,
        data: additional.data,
        cancellationKey: additional.cancellationKey,
        tenant: additional.tenant,
        sandboxMode: additional.sandboxMode,
        skipDelay: additional.skipDelay,
        idempotencyKey: additional.idempotencyKey,
      };
    }

    return {
      resource,
      operation,
      workflowKey: context.getNodeParameter('workflowKey', itemIndex),
      cancellationKey: context.getNodeParameter('cancellationKey', itemIndex),
      recipients: context.getNodeParameter('cancelRecipients', itemIndex, ''),
    };
  }

  if (resource === 'user') {
    const userId = context.getNodeParameter('userId', itemIndex);

    if (operation === 'identify') {
      const fields = context.getNodeParameter('identifyFields', itemIndex, {}) as IDataObject;
      return {
        resource,
        operation,
        userId,
        name: fields.name,
        email: fields.email,
        phoneNumber: fields.phoneNumber,
        avatar: fields.avatar,
        locale: fields.locale,
        timezone: fields.timezone,
        channelData: fields.channelData,
        preferences: fields.preferences,
        customProperties: fields.customProperties,
      };
    }

    if (operation === 'getPreferences') {
      return {
        resource,
        operation,
        userId,
        preferenceSetId: context.getNodeParameter('preferenceSetId', itemIndex, 'default'),
        tenant: context.getNodeParameter('tenant', itemIndex, ''),
      };
    }

    if (operation === 'setPreferences') {
      const fields = context.getNodeParameter('preferenceFields', itemIndex, {}) as IDataObject;
      return {
        resource,
        operation,
        userId,
        preferenceSetId: context.getNodeParameter('preferenceSetId', itemIndex, 'default'),
        persistenceStrategy: fields.persistenceStrategy,
        channelTypes: fields.channelTypes,
        channels: fields.channels,
        workflows: fields.workflows,
        categories: fields.categories,
        commercialSubscribed: fields.commercialSubscribed,
      };
    }

    if (operation === 'listMessages') {
      const returnAll = context.getNodeParameter('returnAll', itemIndex, false) as boolean;
      const limit = returnAll ? context.getNodeParameter('limit', itemIndex, undefined) : undefined;
      const pageSize = context.getNodeParameter('pageSize', itemIndex, undefined);
      const filters = context.getNodeParameter('messageFilters', itemIndex, {}) as IDataObject;
      return {
        resource,
        operation,
        userId,
        returnAll,
        limit,
        pageSize,
        after: filters.after,
        before: filters.before,
        source: filters.source,
        tenant: filters.tenant,
        channelId: filters.channelId,
        status: filters.status,
        engagementStatus: filters.engagementStatus,
        workflowRunId: filters.workflowRunId,
        workflowRecipientRunId: filters.workflowRecipientRunId,
        workflowCategories: filters.workflowCategories,
        messageIds: filters.messageIds,
        triggerData: filters.triggerData,
        insertedAtGt: filters.insertedAtGt,
        insertedAtGte: filters.insertedAtGte,
        insertedAtLt: filters.insertedAtLt,
        insertedAtLte: filters.insertedAtLte,
      };
    }

    return { resource, operation, userId };
  }

  if (resource === 'object') {
    const collection = context.getNodeParameter('collection', itemIndex);
    const objectId = context.getNodeParameter('objectId', itemIndex);

    if (operation === 'set') {
      const fields = context.getNodeParameter('objectFields', itemIndex, {}) as IDataObject;
      return {
        resource,
        operation,
        collection,
        objectId,
        name: fields.name,
        locale: fields.locale,
        timezone: fields.timezone,
        channelData: fields.channelData,
        preferences: fields.preferences,
        customProperties: fields.customProperties,
      };
    }

    if (operation === 'addSubscriptions') {
      return {
        resource,
        operation,
        collection,
        objectId,
        recipients: context.getNodeParameter('subscriptionRecipients', itemIndex),
        properties: context.getNodeParameter('subscriptionProperties', itemIndex, ''),
      };
    }

    return { resource, operation, collection, objectId };
  }

  if (resource === 'message') {
    return {
      resource,
      operation,
      messageId: context.getNodeParameter('messageId', itemIndex),
    };
  }

  return { resource, operation };
}

export class Knock implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'Knock',
    name: 'knock',
    icon: 'file:knock.svg',
    group: ['transform'],
    version: 1,
    subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
    description: 'Trigger notifications, manage users, objects, subscriptions, and messages via the Knock v1 API',
    defaults: {
      name: 'Knock',
    },
    usableAsTool: true,
    inputs: [NodeConnectionTypes.Main],
    outputs: [NodeConnectionTypes.Main],
    credentials: [
      {
        name: 'knockApi',
        required: true,
      },
    ],
    properties: [
      {
        displayName: 'Resource',
        name: 'resource',
        type: 'options',
        noDataExpression: true,
        options: [
          { name: 'Message', value: 'message' },
          { name: 'Object', value: 'object' },
          { name: 'User', value: 'user' },
          { name: 'Workflow', value: 'workflow' },
        ],
        default: 'workflow',
      },
      ...workflowOperations,
      ...workflowFields,
      ...userOperations,
      ...userFields,
      ...objectOperations,
      ...objectFields,
      ...messageOperations,
      ...messageFields,
    ],
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const rawCredentials = await this.getCredentials('knockApi');
    const parsedConfig = parseKnockConfig(rawCredentials);
    if (!parsedConfig.ok) {
      throw new NodeOperationError(this.getNode(), formatParseError(parsedConfig.error));
    }

    const client = new KnockClient(parsedConfig.value);
    const items = this.getInputData();
    const returnData: INodeExecutionData[] = [];

    for (let itemIndex = 0; itemIndex < items.length; itemIndex += 1) {
      try {
        const rawParams = readRawParamsForItem(this, itemIndex);
        const parsedOp = parseKnockOperation(rawParams);
        if (!parsedOp.ok) {
          throw new NodeOperationError(this.getNode(), formatParseError(parsedOp.error), {
            itemIndex,
          });
        }

        const result = await client.execute(parsedOp.value);
        for (const entry of result.items) {
          returnData.push({
            json: entry as IDataObject,
            pairedItem: { item: itemIndex },
          });
        }
      } catch (error) {
        const rawMessage = error instanceof Error ? error.message : String(error);
        const safeMessage = parsedConfig.value.secretKey.redact(rawMessage);

        if (this.continueOnFail()) {
          returnData.push({
            json: { error: safeMessage },
            pairedItem: { item: itemIndex },
          });
          continue;
        }

        if (error instanceof NodeOperationError) {
          throw error;
        }

        throw new NodeOperationError(this.getNode(), safeMessage, { itemIndex });
      }
    }

    return [returnData];
  }
}
