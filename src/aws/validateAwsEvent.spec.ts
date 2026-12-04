import {
  validAwsEvent,
  validRebalanceEvent,
} from '../../test/fixtures/awsEvent.js';
import { validateAwsEvent } from './validateAwsEvent.js';

const valid = (input: unknown) => {
  const result = validateAwsEvent(input);
  if (!result.ok) {
    throw new Error(`expected a valid event, got: ${result.reason}`);
  }
  return result.value;
};

const reasonOf = (input: unknown): string => {
  const result = validateAwsEvent(input);
  if (result.ok) {
    throw new Error('expected an invalid event');
  }
  return result.reason;
};

describe('validateAwsEvent', () => {
  it('accepts a spot interruption warning as EventBridge sends it', () => {
    expect(valid(validAwsEvent)).toEqual(validAwsEvent);
  });

  it('accepts a rebalance recommendation and sets a null action', () => {
    const value = valid(validRebalanceEvent);
    expect(value.detail['instance-action']).toBeNull();
    expect(value.detail['instance-id']).toBe(
      validRebalanceEvent.detail['instance-id'],
    );
  });

  it('drops a field that is not in the contract, such as version', () => {
    const value = valid({ ...validAwsEvent, version: '0' });
    expect(value).toEqual(validAwsEvent);
    expect('version' in value).toBe(false);
  });

  it('drops an action sent on a rebalance recommendation', () => {
    const value = valid({
      ...validRebalanceEvent,
      detail: {
        ...validRebalanceEvent.detail,
        'instance-action': 'terminate',
      },
    });
    expect(value.detail['instance-action']).toBeNull();
  });

  it('rejects a body that is not an object', () => {
    expect(reasonOf('[]')).toBe('body: expected a JSON object');
    expect(reasonOf([validAwsEvent])).toBe('body: expected a JSON object');
  });

  it('rejects a detail-type this module does not store', () => {
    expect(
      reasonOf({
        ...validAwsEvent,
        'detail-type': 'EC2 Instance State-change Notification',
      }),
    ).toContain('detail-type');
  });

  it('rejects a source other than aws.ec2', () => {
    expect(reasonOf({ ...validAwsEvent, source: 'aws.health' })).toBe(
      'source: expected aws.ec2',
    );
  });

  it('rejects a missing or empty event id', () => {
    expect(reasonOf({ ...validAwsEvent, id: '' })).toBe(
      'id: expected a non-empty string',
    );
  });

  it('rejects a time without a timezone', () => {
    expect(
      reasonOf({ ...validAwsEvent, time: '2026-12-02T10:00:00' }),
    ).toContain('time: expected an ISO 8601 date');
  });

  it('rejects resources that are not an array of non-empty strings', () => {
    expect(reasonOf({ ...validAwsEvent, resources: 'arn:aws:ec2' })).toBe(
      'resources: expected an array of non-empty strings',
    );
    expect(reasonOf({ ...validAwsEvent, resources: [''] })).toBe(
      'resources: expected an array of non-empty strings',
    );
  });

  it('rejects a missing detail.instance-id', () => {
    expect(reasonOf({ ...validAwsEvent, detail: {} })).toBe(
      'detail.instance-id: expected a non-empty string',
    );
  });

  it('rejects an interruption warning without an action', () => {
    expect(
      reasonOf({
        ...validAwsEvent,
        detail: { 'instance-id': 'i-0123456789abcdef0' },
      }),
    ).toBe('detail.instance-action: expected a non-empty string');
  });
});
