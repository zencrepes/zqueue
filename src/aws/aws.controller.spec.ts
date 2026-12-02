import {
  BadRequestException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import type { Queue } from 'bullmq';

import { validAwsEvent } from '../../test/fixtures/awsEvent.js';
import type { ConfigService } from '../config/config.service.js';
import { AwsController } from './aws.controller.js';

// A made-up secret for these tests only.
const SECRET = 'test-api-key-0123456789';

const buildController = (secret = SECRET) => {
  const queue = { add: vi.fn() };
  const configService = {
    getUserConfig: () => ({ aws: { webhook: { secret } } }),
  } as unknown as ConfigService;
  return {
    controller: new AwsController(queue as unknown as Queue, configService),
    queue,
  };
};

describe('AwsController', () => {
  beforeAll(() => {
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  it('queues a valid event sent with the api key', async () => {
    const { controller, queue } = buildController();
    const result = await controller.processWebhook(validAwsEvent, SECRET);
    expect(result).toEqual({ success: true });
    expect(queue.add).toHaveBeenCalledWith('store', validAwsEvent);
  });

  it('queues the validated event, with the extra fields dropped', async () => {
    const { controller, queue } = buildController();
    await controller.processWebhook({ ...validAwsEvent, version: '0' }, SECRET);
    expect(queue.add).toHaveBeenCalledWith('store', validAwsEvent);
  });

  it('rejects a missing api key with 401', async () => {
    const { controller, queue } = buildController();
    await expect(
      controller.processWebhook(validAwsEvent, undefined),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('rejects another api key with 401', async () => {
    const { controller, queue } = buildController();
    await expect(
      controller.processWebhook(validAwsEvent, 'another-key'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('rejects an event with the right key that breaks the schema with 400', async () => {
    const { controller, queue } = buildController();
    const broken = { ...validAwsEvent, source: 'aws.health' };
    await expect(controller.processWebhook(broken, SECRET)).rejects.toThrow(
      BadRequestException,
    );
    await expect(controller.processWebhook(broken, SECRET)).rejects.toThrow(
      'source',
    );
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('answers 401, not 400, to an unauthenticated broken event', async () => {
    const { controller } = buildController();
    await expect(
      controller.processWebhook({ nothing: true }, undefined),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects every event while the secret is empty', async () => {
    const { controller, queue } = buildController('');
    await expect(
      controller.processWebhook(validAwsEvent, ''),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(queue.add).not.toHaveBeenCalled();
  });
});
