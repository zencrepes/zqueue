// The payload sent to /aws/webhook: one EventBridge event, posted by an
// EventBridge API destination when AWS reclaims, or warns that it may reclaim,
// an EC2 instance. The contract is described in docs/aws-interruptions.md.
// A type alias, not an interface: the stored body must be assignable to the
// Record<string, unknown> of BulkDocument, which an interface is not.
export type AwsEventPayload = {
  // The EventBridge event id, stable across redeliveries of the same event.
  id: string;
  'detail-type': string;
  source: string;
  account: string;
  time: string;
  region: string;
  resources: string[];
  detail: {
    'instance-id': string;
    // terminate, stop or hibernate on an interruption warning; null on a
    // rebalance recommendation, which has no action.
    'instance-action': string | null;
  };
};

// What is stored: the envelope flattened to camelCase, plus the fields that
// only zqueue sets.
export type AwsEventDocumentBody = {
  id: string;
  detailType: string;
  account: string;
  region: string;
  resources: string[];
  instanceId: string;
  instanceAction: string | null;
  eventTime: string;
  receivedAt: string;
};
