import { InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Logger,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import type { Queue } from 'bullmq';

import { ConfigService } from '../config/config.service.js';
import { verifyApiKey } from '../shared/verifyApiKey.js';
import { validateAwsEvent } from './validateAwsEvent.js';

@Controller('aws')
export class AwsController {
  private readonly logger = new Logger(AwsController.name);

  constructor(
    @InjectQueue('aws') private readonly awsQueue: Queue,
    @Inject(ConfigService) private readonly configService: ConfigService,
  ) {}

  @Post('webhook')
  @HttpCode(HttpStatus.ACCEPTED)
  async processWebhook(
    @Body() payload: unknown,
    @Headers('x-api-key') apiKey: string | undefined,
  ) {
    const secret = this.configService.getUserConfig().aws.webhook.secret;

    // An EventBridge API destination sends a static header, not an HMAC of
    // the body, so this endpoint checks an api key where the other endpoints
    // check a signature. An empty secret rejects every event.
    if (!verifyApiKey(apiKey, secret)) {
      this.logger.warn(
        'Rejected an AWS event: missing or invalid api key, ' +
          'please check the secrets on both ends',
      );
      throw new UnauthorizedException('Invalid api key');
    }

    // Validation comes after the api key, so a caller without the key learns
    // nothing about the schema.
    const validation = validateAwsEvent(payload);
    if (!validation.ok) {
      this.logger.warn(`Rejected an AWS event: ${validation.reason}`);
      throw new BadRequestException(validation.reason);
    }

    this.logger.log(
      `Received an AWS event: ${validation.value['detail-type']} ` +
        `for ${validation.value.detail['instance-id']}`,
    );
    await this.awsQueue.add('store', validation.value);
    return { success: true };
  }
}
