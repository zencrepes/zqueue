import type { BulkDocument } from '../search/searchClient.types.js';
import type {
  AwsEventDocumentBody,
  AwsEventPayload,
} from './awsEvent.types.js';

// The stored document: the envelope flattened to camelCase. The EventBridge
// event id is the document id: a redelivery of the same event replaces the
// stored document, and two different events never share an id. The date is a
// parameter so a test can fix it.
export const transformAwsEvent = (
  payload: AwsEventPayload,
  receivedAt: Date = new Date(),
): BulkDocument => {
  const body: AwsEventDocumentBody = {
    id: payload.id,
    detailType: payload['detail-type'],
    account: payload.account,
    region: payload.region,
    resources: payload.resources,
    instanceId: payload.detail['instance-id'],
    instanceAction: payload.detail['instance-action'],
    eventTime: payload.time,
    receivedAt: receivedAt.toISOString(),
  };
  return { id: payload.id, body };
};
