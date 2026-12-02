import { parseIndexDefinition } from '../shared/parseIndexDefinition.js';
import errorMapping from './esMapping.js';
import errorSettings from './esSettings.js';
import { transformError } from './transformError.js';

type Properties = Record<
  string,
  { type?: string; fields?: Record<string, { type?: string }> }
>;

const definition = parseIndexDefinition(errorMapping, errorSettings);
const properties = definition.mappings.properties as Properties;

describe('error index definition', () => {
  it('aggregates by context and message, and filters by date', () => {
    expect(properties.context.type).toBe('keyword');
    expect(properties.message.type).toBe('text');
    expect(properties.message.fields?.keyword.type).toBe('keyword');
    expect(properties.timestamp.type).toBe('date');
    expect(properties.version.type).toBe('keyword');
  });

  it('has one shard and no analyzer', () => {
    expect(definition.settings).toEqual({ number_of_shards: 1 });
  });

  it('maps every field of a stored document', () => {
    const body = transformError(
      { message: 'boom', stack: 'Error: boom\n    at x', context: 'Ctx' },
      { id: 'an-id', timestamp: '2026-12-02T12:00:00.000Z', version: '2.3.0' },
    ).body;
    const unmapped = Object.keys(body).filter(
      (field) => properties[field] === undefined,
    );
    expect(unmapped).toEqual([]);
  });
});
