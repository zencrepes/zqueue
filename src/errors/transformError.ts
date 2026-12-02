import type { BulkDocument } from '../search/searchClient.types.js';

export interface ReportedError {
  message: string;
  stack?: string;
  context?: string;
}

export interface ReportMeta {
  id: string;
  timestamp: string;
  version: string;
}

export const transformError = (
  error: ReportedError,
  meta: ReportMeta,
): BulkDocument => ({
  id: meta.id,
  body: {
    id: meta.id,
    timestamp: meta.timestamp,
    context: error.context ?? 'unknown',
    message: error.message,
    ...(error.stack === undefined ? {} : { stack: error.stack }),
    version: meta.version,
  },
});
