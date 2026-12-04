import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { ConfigModule } from '../config/config.module.js';
import { SearchClientModule } from '../search/searchClient.module.js';
import { AwsController } from './aws.controller.js';
import { AwsEventStoreProcessor } from './awsEventStore.processor.js';

@Module({
  imports: [
    BullModule.registerQueue({ name: 'aws' }),
    ConfigModule,
    SearchClientModule,
  ],
  controllers: [AwsController],
  providers: [AwsEventStoreProcessor],
})
export class AwsModule {}
