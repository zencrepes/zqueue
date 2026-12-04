import { validAwsEvent } from '../../test/fixtures/awsEvent.js';
import { parseIndexDefinition } from '../shared/parseIndexDefinition.js';
import awsEventMapping from './esMapping.js';
import awsEventSettings from './esSettings.js';
import { transformAwsEvent } from './transformAwsEvent.js';

type Properties = Record<string, { type?: string; properties?: Properties }>;

const definition = parseIndexDefinition(awsEventMapping, awsEventSettings);
const properties = definition.mappings.properties as Properties;

// The leaf paths of a document, as dotted names.
const leafPaths = (value: unknown, prefix = ''): string[] =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? Object.entries(value).flatMap(([key, child]) =>
        leafPaths(child, prefix === '' ? key : `${prefix}.${key}`),
      )
    : [prefix];

const typeAt = (path: string): string | undefined => {
  let node: { type?: string; properties?: Properties } | undefined = {
    properties,
  };
  for (const key of path.split('.')) {
    node = node?.properties?.[key];
  }
  return node?.type;
};

describe('aws interruptions index definition', () => {
  it('stores the identifiers as keywords and the dates as dates', () => {
    expect(typeAt('detailType')).toBe('keyword');
    expect(typeAt('instanceId')).toBe('keyword');
    expect(typeAt('instanceAction')).toBe('keyword');
    expect(typeAt('region')).toBe('keyword');
    expect(typeAt('eventTime')).toBe('date');
    expect(typeAt('receivedAt')).toBe('date');
  });

  it('has one shard and no analyzer', () => {
    expect(definition.settings).toEqual({ number_of_shards: 1 });
  });

  it('maps every field of a stored document', () => {
    const body = transformAwsEvent(validAwsEvent).body;
    const unmapped = leafPaths(body).filter(
      (path) => typeAt(path) === undefined,
    );
    expect(unmapped).toEqual([]);
  });
});
