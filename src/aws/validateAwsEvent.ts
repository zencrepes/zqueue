import { isIsoDate } from '../shared/isoDate.js';
import type { AwsEventPayload } from './awsEvent.types.js';

export type AwsEventValidation =
  { ok: true; value: AwsEventPayload } | { ok: false; reason: string };

type Obj = Record<string, unknown>;

class InvalidField extends Error {}

const invalid = (path: string, problem: string): never => {
  throw new InvalidField(`${path}: ${problem}`);
};

const isObject = (value: unknown): value is Obj =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const objectAt = (parent: Obj, key: string, path: string): Obj => {
  const value = parent[key];
  return isObject(value)
    ? value
    : invalid(`${path}${key}`, 'expected an object');
};

const stringAt = (parent: Obj, key: string, path: string): string => {
  const value = parent[key];
  return typeof value === 'string' && value !== ''
    ? value
    : invalid(`${path}${key}`, 'expected a non-empty string');
};

const dateAt = (parent: Obj, key: string, path: string): string => {
  const value = parent[key];
  return typeof value === 'string' && isIsoDate(value)
    ? value
    : invalid(
        `${path}${key}`,
        'expected an ISO 8601 date with a time and a timezone, ' +
          'for example 2026-12-02T10:00:00Z',
      );
};

const stringArrayAt = (parent: Obj, key: string, path: string): string[] => {
  const value = parent[key];
  return Array.isArray(value) &&
    value.every((item) => typeof item === 'string' && item !== '')
    ? (value as string[])
    : invalid(`${path}${key}`, 'expected an array of non-empty strings');
};

// The reclaim signals of EC2. Another detail-type reaching the endpoint means
// the EventBridge rule matches more than this module stores, so it is refused
// until this list, the mapping and the docs name it.
export const DETAIL_TYPES = [
  'EC2 Spot Instance Interruption Warning',
  'EC2 Instance Rebalance Recommendation',
] as const;

const INTERRUPTION_WARNING = DETAIL_TYPES[0];

const build = (input: Obj): AwsEventPayload => {
  const detailType = stringAt(input, 'detail-type', '');
  if (!(DETAIL_TYPES as readonly string[]).includes(detailType)) {
    invalid('detail-type', `expected one of: ${DETAIL_TYPES.join(', ')}`);
  }
  const source = stringAt(input, 'source', '');
  if (source !== 'aws.ec2') {
    invalid('source', 'expected aws.ec2');
  }
  const detail = objectAt(input, 'detail', '');

  // Only the known fields are kept, so an extra field never reaches the index.
  return {
    id: stringAt(input, 'id', ''),
    'detail-type': detailType,
    source,
    account: stringAt(input, 'account', ''),
    time: dateAt(input, 'time', ''),
    region: stringAt(input, 'region', ''),
    resources: stringArrayAt(input, 'resources', ''),
    detail: {
      'instance-id': stringAt(detail, 'instance-id', 'detail.'),
      // Only the interruption warning carries an action; a rebalance
      // recommendation announces no decision yet.
      'instance-action':
        detailType === INTERRUPTION_WARNING
          ? stringAt(detail, 'instance-action', 'detail.')
          : null,
    },
  };
};

// Checks an EventBridge event against the schema of docs/aws-interruptions.md
// and returns the first problem found, so the sender can fix it. It never
// throws.
export const validateAwsEvent = (input: unknown): AwsEventValidation => {
  if (!isObject(input)) {
    return { ok: false, reason: 'body: expected a JSON object' };
  }
  try {
    return { ok: true, value: build(input) };
  } catch (error) {
    if (error instanceof InvalidField) {
      return { ok: false, reason: error.message };
    }
    throw error;
  }
};
