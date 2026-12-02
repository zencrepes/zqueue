import { randomUUID } from 'node:crypto';

import { Inject, Injectable } from '@nestjs/common';

import { ConfigService } from '../config/config.service.js';
import { recordDocuments } from '../search/recordDocuments.js';
import { SearchClientService } from '../search/searchClient.service.js';
import { parseIndexDefinition } from '../shared/parseIndexDefinition.js';
import errorMapping from './esMapping.js';
import errorSettings from './esSettings.js';
import { transformError, type ReportedError } from './transformError.js';

const errorIndexDefinition = parseIndexDefinition(errorMapping, errorSettings);

// Its own failures go straight to the console: reporting them through the
// application logger would arrive back here and loop.
const consoleLogger = {
  log: (message: string) => console.log(message),
  error: (message: string) => console.error(message),
};

@Injectable()
export class ErrorReporterService {
  private readonly ensuredIndices = new Set<string>();

  constructor(
    @Inject(ConfigService) private readonly configService: ConfigService,
    @Inject(SearchClientService)
    private readonly searchClientService: SearchClientService,
  ) {}

  // Never rejects: a failure to record an error must not take down the code
  // path that was already handling one.
  async report(error: ReportedError): Promise<void> {
    const { enabled, index } =
      this.configService.getUserConfig().errorReporting;
    if (!enabled) {
      return;
    }
    const document = transformError(error, {
      id: randomUUID(),
      timestamp: new Date().toISOString(),
      version: this.configService.get('APP_VERSION'),
    });
    try {
      await recordDocuments(
        this.searchClientService.getClient(),
        index,
        errorIndexDefinition,
        [document],
        this.ensuredIndices,
        consoleLogger,
      );
    } catch (reportingError) {
      consoleLogger.error(
        `Failed to record an error into ${index}: ` +
          (reportingError as Error).message,
      );
    }
  }
}
