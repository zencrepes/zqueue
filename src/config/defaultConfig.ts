import type { ZqueueConfig } from './config.types.js';

// The configuration file (~/.config/zencrepes/config.yml) belongs to zqueue;
// unknown sections are ignored, so the file may carry keys for other tools.
// The search defaults match the docker-compose.yml of this repository, so a
// fresh checkout only needs the password and the webhook secrets.
export const defaultConfig: ZqueueConfig = {
  elasticsearch: {
    engine: 'opensearch',
    host: 'https://localhost:9210',
    sslCa: '',
    sslVerify: false,
    cloudId: '',
    username: 'admin',
    password: '',
    dataIndices: {
      testingStates: 't_states_',
      testingRuns: 't_runs_',
      testingCases: 't_cases_',
      testingPerfs: 't_perfs_',
      runnerUsage: 'runner_usage_',
      awsInterruptions: 'aws_interruptions_',
    },
  },
  redis: {
    host: 'redis://localhost:6379',
  },
  github: {
    webhook: {
      secret: 'PLEASE_CHANGE_ME',
      includeGithubEvents: ['*'],
      excludeGithubEvents: [],
      esIndexPrefix: 'gh_events_',
    },
  },
  testing: {
    webhook: {
      secret: 'PLEASE_CHANGE_ME',
    },
  },
  // Empty on purpose: verifyWebhookSignature rejects every report while the
  // secret is empty, so an upgraded deployment accepts nothing until one is set.
  runners: {
    webhook: {
      secret: '',
    },
  },
  // Empty on purpose too, for the same reason: verifyApiKey rejects every
  // event while the secret is empty.
  aws: {
    webhook: {
      secret: '',
    },
  },
  // Off by default: when enabled, every Logger.error of this process is also
  // recorded into the index below, to monitor the errors over time.
  errorReporting: {
    enabled: false,
    index: 'zqueue_errors',
  },
};
