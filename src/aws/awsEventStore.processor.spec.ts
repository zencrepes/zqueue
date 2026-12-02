import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';

import { validAwsEvent } from '../../test/fixtures/awsEvent.js';
import type { ConfigService } from '../config/config.service.js';
import type { SearchClientService } from '../search/searchClient.service.js';
import type { SearchClient } from '../search/searchClient.types.js';
import type { AwsEventPayload } from './awsEvent.types.js';
import { AwsEventStoreProcessor } from './awsEventStore.processor.js';

const configService = {
  getUserConfig: () => ({
    elasticsearch: { dataIndices: { awsInterruptions: 'aws_interruptions_' } },
  }),
} as unknown as ConfigService;

describe('AwsEventStoreProcessor', () => {
  beforeAll(() => {
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  });

  it('records the transformed document in the interruptions index', async () => {
    const bulkIndex = vi.fn().mockResolvedValue({ indexed: 1, errors: [] });
    const client = {
      indexExists: vi.fn().mockResolvedValue(true),
      createIndex: vi.fn(),
      bulkIndex,
    } as unknown as SearchClient;
    const searchClientService = {
      getClient: () => client,
    } as unknown as SearchClientService;

    const processor = new AwsEventStoreProcessor(
      configService,
      searchClientService,
    );
    await processor.process({ data: validAwsEvent } as Job<AwsEventPayload>);

    expect(bulkIndex).toHaveBeenCalledTimes(1);
    expect(bulkIndex.mock.calls[0][0]).toBe('aws_interruptions_');
    const [document] = bulkIndex.mock.calls[0][1];
    expect(document.id).toBe(validAwsEvent.id);
    expect(document.body.instanceId).toBe(validAwsEvent.detail['instance-id']);
  });

  it('creates the index once, with its mapping, when it does not exist', async () => {
    const createIndex = vi.fn();
    const client = {
      indexExists: vi.fn().mockResolvedValue(false),
      createIndex,
      bulkIndex: vi.fn().mockResolvedValue({ indexed: 1, errors: [] }),
    } as unknown as SearchClient;
    const processor = new AwsEventStoreProcessor(configService, {
      getClient: () => client,
    } as unknown as SearchClientService);

    await processor.process({ data: validAwsEvent } as Job<AwsEventPayload>);
    await processor.process({ data: validAwsEvent } as Job<AwsEventPayload>);

    expect(createIndex).toHaveBeenCalledTimes(1);
    expect(createIndex.mock.calls[0][0]).toBe('aws_interruptions_');
  });

  it('throws when the search engine rejects the document, so BullMQ retries', async () => {
    const client = {
      indexExists: vi.fn().mockResolvedValue(true),
      createIndex: vi.fn(),
      bulkIndex: vi.fn().mockResolvedValue({
        indexed: 0,
        errors: [{ id: 'x', status: 400, reason: 'mapper_parsing_exception' }],
      }),
    } as unknown as SearchClient;
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const processor = new AwsEventStoreProcessor(configService, {
      getClient: () => client,
    } as unknown as SearchClientService);

    await expect(
      processor.process({ data: validAwsEvent } as Job<AwsEventPayload>),
    ).rejects.toThrow('aws_interruptions_');
  });

  it('logs a job failure reported by the worker', () => {
    const errorSpy = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const processor = new AwsEventStoreProcessor(configService, {
      getClient: () => ({}),
    } as unknown as SearchClientService);

    processor.onFailed(undefined, new Error('bulk rejected'));
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('bulk rejected'),
    );
  });
});
