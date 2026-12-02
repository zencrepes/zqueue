import { ConsoleLogger } from '@nestjs/common';

import type { ErrorReporterService } from './errorReporter.service.js';
import {
  parseErrorCall,
  SearchReportingLogger,
} from './searchReportingLogger.js';

const stack = 'Error: boom\n    at Object.<anonymous> (/app/dist/main.js:1:1)';

describe('parseErrorCall', () => {
  it('splits a message, a stack and a context', () => {
    expect(parseErrorCall('boom', [stack, 'MyService'])).toEqual({
      message: 'boom',
      stack,
      context: 'MyService',
    });
  });

  it('takes a lone string parameter as the context', () => {
    expect(parseErrorCall('boom', ['MyService'])).toEqual({
      message: 'boom',
      stack: undefined,
      context: 'MyService',
    });
  });

  it('reads the message and the stack of an Error object', () => {
    const error = new Error('boom');
    const parsed = parseErrorCall(error, ['MyService']);
    expect(parsed.message).toBe('boom');
    expect(parsed.stack).toBe(error.stack);
    expect(parsed.context).toBe('MyService');
  });

  it('serializes a non-string message', () => {
    expect(parseErrorCall({ code: 500 }, []).message).toBe('{"code":500}');
  });
});

describe('SearchReportingLogger', () => {
  it('keeps the console output and hands the error to the reporter', () => {
    const consoleError = vi
      .spyOn(ConsoleLogger.prototype, 'error')
      .mockImplementation(() => undefined);
    const report = vi.fn().mockResolvedValue(undefined);
    const logger = new SearchReportingLogger({
      report,
    } as unknown as ErrorReporterService);

    logger.error('boom', stack, 'MyService');

    expect(consoleError).toHaveBeenCalledWith('boom', stack, 'MyService');
    expect(report).toHaveBeenCalledWith({
      message: 'boom',
      stack,
      context: 'MyService',
    });
  });
});
