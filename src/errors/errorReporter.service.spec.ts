import type { ConfigService } from '../config/config.service.js';
import type { SearchClientService } from '../search/searchClient.service.js';
import type { SearchClient } from '../search/searchClient.types.js';
import { ErrorReporterService } from './errorReporter.service.js';

const makeConfigService = (enabled: boolean) =>
  ({
    getUserConfig: () => ({
      errorReporting: { enabled, index: 'zqueue_errors' },
    }),
    get: (key: string) => (key === 'APP_VERSION' ? '2.3.0' : ''),
  }) as unknown as ConfigService;

const makeClient = (overrides: Partial<SearchClient> = {}) =>
  ({
    indexExists: vi.fn().mockResolvedValue(true),
    createIndex: vi.fn(),
    bulkIndex: vi.fn().mockResolvedValue({ indexed: 1, errors: [] }),
    ...overrides,
  }) as unknown as SearchClient;

const asService = (client: SearchClient) =>
  ({ getClient: () => client }) as unknown as SearchClientService;

describe('ErrorReporterService', () => {
  it('records nothing while the flag is off', async () => {
    const client = makeClient();
    const reporter = new ErrorReporterService(
      makeConfigService(false),
      asService(client),
    );

    await reporter.report({ message: 'boom' });

    expect(client.bulkIndex).not.toHaveBeenCalled();
    expect(client.indexExists).not.toHaveBeenCalled();
  });

  it('records the error into the configured index when enabled', async () => {
    const client = makeClient();
    const reporter = new ErrorReporterService(
      makeConfigService(true),
      asService(client),
    );

    await reporter.report({ message: 'boom', context: 'MyService' });

    const bulkIndex = client.bulkIndex as ReturnType<typeof vi.fn>;
    expect(bulkIndex.mock.calls[0][0]).toBe('zqueue_errors');
    const [document] = bulkIndex.mock.calls[0][1];
    expect(document.body.message).toBe('boom');
    expect(document.body.context).toBe('MyService');
    expect(document.body.version).toBe('2.3.0');
    expect(document.id).toBe(document.body.id);
  });

  it('creates the index once, with its mapping, when it does not exist', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const client = makeClient({
      indexExists: vi.fn().mockResolvedValue(false),
    });
    const reporter = new ErrorReporterService(
      makeConfigService(true),
      asService(client),
    );

    await reporter.report({ message: 'boom' });
    await reporter.report({ message: 'boom again' });

    expect(client.createIndex).toHaveBeenCalledTimes(1);
  });

  it('never rejects when the search engine is down', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const client = makeClient({
      bulkIndex: vi.fn().mockRejectedValue(new Error('connection refused')),
    });
    const reporter = new ErrorReporterService(
      makeConfigService(true),
      asService(client),
    );

    await expect(reporter.report({ message: 'boom' })).resolves.toBeUndefined();
    expect(consoleError).toHaveBeenCalledWith(
      expect.stringContaining('connection refused'),
    );
  });
});
