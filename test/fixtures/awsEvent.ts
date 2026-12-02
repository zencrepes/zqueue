import type { AwsEventPayload } from '../../src/aws/awsEvent.types.js';

// A spot interruption warning as EventBridge delivers it. All values are made
// up.
export const validAwsEvent: AwsEventPayload = {
  id: '12345678-1234-4123-8123-123456789012',
  'detail-type': 'EC2 Spot Instance Interruption Warning',
  source: 'aws.ec2',
  account: '123456789012',
  time: '2026-12-02T10:00:00Z',
  region: 'us-east-1',
  resources: ['arn:aws:ec2:us-east-1b:instance/i-0123456789abcdef0'],
  detail: {
    'instance-id': 'i-0123456789abcdef0',
    'instance-action': 'terminate',
  },
};

// A rebalance recommendation: no instance-action on the wire.
export const validRebalanceEvent = {
  id: '87654321-4321-4321-8321-210987654321',
  'detail-type': 'EC2 Instance Rebalance Recommendation',
  source: 'aws.ec2',
  account: '123456789012',
  time: '2026-12-02T09:58:00Z',
  region: 'us-east-1',
  resources: ['arn:aws:ec2:us-east-1b:instance/i-0123456789abcdef0'],
  detail: {
    'instance-id': 'i-0123456789abcdef0',
  },
};
