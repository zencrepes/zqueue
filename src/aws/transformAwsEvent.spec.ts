import { validAwsEvent } from '../../test/fixtures/awsEvent.js';
import { transformAwsEvent } from './transformAwsEvent.js';

describe('transformAwsEvent', () => {
  it('flattens the envelope to camelCase and stamps the receive date', () => {
    const receivedAt = new Date('2026-12-02T10:00:05.000Z');
    const { id, body } = transformAwsEvent(validAwsEvent, receivedAt);

    expect(id).toBe(validAwsEvent.id);
    expect(body).toEqual({
      id: validAwsEvent.id,
      detailType: 'EC2 Spot Instance Interruption Warning',
      account: validAwsEvent.account,
      region: validAwsEvent.region,
      resources: validAwsEvent.resources,
      instanceId: validAwsEvent.detail['instance-id'],
      instanceAction: 'terminate',
      eventTime: validAwsEvent.time,
      receivedAt: '2026-12-02T10:00:05.000Z',
    });
  });

  it('uses the EventBridge event id as the document id', () => {
    const first = transformAwsEvent(validAwsEvent);
    const second = transformAwsEvent(validAwsEvent);
    expect(first.id).toBe(second.id);
    expect(first.id).toBe(validAwsEvent.id);
  });
});
