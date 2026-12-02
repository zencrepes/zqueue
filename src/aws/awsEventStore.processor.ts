import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import type { Job } from 'bullmq';

import { ConfigService } from '../config/config.service.js';
import { recordDocuments } from '../search/recordDocuments.js';
import { SearchClientService } from '../search/searchClient.service.js';
import { parseIndexDefinition } from '../shared/parseIndexDefinition.js';
import type { AwsEventPayload } from './awsEvent.types.js';
import awsEventMapping from './esMapping.js';
import awsEventSettings from './esSettings.js';
import { transformAwsEvent } from './transformAwsEvent.js';

const awsEventDefinition = parseIndexDefinition(
  awsEventMapping,
  awsEventSettings,
);

@Processor('aws')
export class AwsEventStoreProcessor extends WorkerHost {
  private readonly logger = new Logger(AwsEventStoreProcessor.name);
  private readonly ensuredIndices = new Set<string>();

  constructor(
    @Inject(ConfigService) private readonly configService: ConfigService,
    @Inject(SearchClientService)
    private readonly searchClientService: SearchClientService,
  ) {
    super();
  }

  // BullMQ retries a failed job silently; this makes each failure visible.
  @OnWorkerEvent('failed')
  onFailed(job: Job<AwsEventPayload> | undefined, error: Error): void {
    this.logger.error(
      `AWS event job ${job?.id ?? 'unknown'} failed ` +
        `(attempt ${job?.attemptsMade ?? '?'}): ${error.message}`,
    );
  }

  async process(job: Job<AwsEventPayload>): Promise<void> {
    const client = this.searchClientService.getClient();
    const indices =
      this.configService.getUserConfig().elasticsearch.dataIndices;

    this.logger.log(
      `Processing an AWS event for: ${job.data.detail['instance-id']}`,
    );
    await recordDocuments(
      client,
      indices.awsInterruptions,
      awsEventDefinition,
      [transformAwsEvent(job.data)],
      this.ensuredIndices,
      this.logger,
    );
  }
}
