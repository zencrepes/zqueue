import { Module } from '@nestjs/common';

import { ConfigModule } from '../config/config.module.js';
import { SearchClientModule } from '../search/searchClient.module.js';
import { ErrorReporterService } from './errorReporter.service.js';
import { SearchReportingLogger } from './searchReportingLogger.js';

@Module({
  imports: [ConfigModule, SearchClientModule],
  providers: [ErrorReporterService, SearchReportingLogger],
  exports: [SearchReportingLogger],
})
export class ErrorsModule {}
