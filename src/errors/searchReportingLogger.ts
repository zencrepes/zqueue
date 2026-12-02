import { ConsoleLogger, Inject, Injectable } from '@nestjs/common';

import { ErrorReporterService } from './errorReporter.service.js';
import type { ReportedError } from './transformError.js';

const looksLikeStack = (value: string): boolean =>
  value.includes('\n    at ') || /^\w*Error: /.test(value);

// A Nest Logger.error call carries optional strings after the message: a
// stack trace and/or the logger context, in that order.
export const parseErrorCall = (
  message: unknown,
  optionalParams: unknown[],
): ReportedError => {
  const strings = optionalParams.filter(
    (param): param is string => typeof param === 'string',
  );
  const stackParam = strings.find(looksLikeStack);
  const context = strings.filter((value) => value !== stackParam).pop();
  if (message instanceof Error) {
    return { message: message.message, stack: message.stack, context };
  }
  return {
    message: typeof message === 'string' ? message : JSON.stringify(message),
    stack: stackParam,
    context,
  };
};

// The application logger: console output stays exactly the ConsoleLogger
// output, and every error is also handed to the reporter, which records it
// into the search engine when errorReporting.enabled is true.
@Injectable()
export class SearchReportingLogger extends ConsoleLogger {
  constructor(
    @Inject(ErrorReporterService)
    private readonly reporter: ErrorReporterService,
  ) {
    super();
  }

  override error(message: unknown, ...optionalParams: unknown[]): void {
    super.error(message as string, ...(optionalParams as string[]));
    const reported = parseErrorCall(message, optionalParams);
    void this.reporter.report({
      ...reported,
      context: reported.context ?? this.context,
    });
  }
}
