import path from 'node:path';

import { Injectable, Logger } from '@nestjs/common';

import type { ZqueueConfig } from './config.types.js';
import { checkConfigDrift } from './configDrift.js';
import type { ConfigDriftReport } from './configDrift.js';
import { initConfigFile } from './initConfigFile.js';
import { loadUserConfig } from './loadUserConfig.js';
import { resolveConfigDir } from './resolveConfigDir.js';

export interface EnvConf {
  [key: string]: string;
}

@Injectable()
export class ConfigService {
  private readonly logger = new Logger(ConfigService.name);

  private readonly envConfig: EnvConf;
  private userConfig: ZqueueConfig;

  constructor() {
    const configDir = resolveConfigDir();
    this.envConfig = {
      CONFIG_DIR: configDir,
      APP_VERSION: process.env.APP_VERSION ?? 'develop',
    };

    if (initConfigFile(configDir)) {
      this.logger.error(
        'No configuration file was present; a default one was created at: ' +
          path.join(configDir, 'config.yml'),
      );
      this.logger.error(
        'Stopping zqueue: edit the configuration file (secrets, search ' +
          'engine credentials), then start zqueue again',
      );
      process.exit(1);
    }

    this.userConfig = loadUserConfig(configDir);
    this.logger.log(
      'Configuration loaded from: ' + path.join(configDir, 'config.yml'),
    );
    this.reportConfigDrift(configDir);
    this.logger.log('Started zqueue version: ' + this.envConfig.APP_VERSION);
  }

  // A drifted configuration file is a warning, never a stop: zqueue runs,
  // with the defaults filling the missing keys. The warning names keys only,
  // never values.
  private reportConfigDrift(configDir: string): void {
    let report: ConfigDriftReport | null;
    try {
      report = checkConfigDrift(configDir);
    } catch (error) {
      this.logger.warn(
        'Could not check the configuration file for drift: ' +
          (error instanceof Error ? error.message : String(error)),
      );
      return;
    }
    if (report === null) {
      return;
    }
    const lines = ['Your current configuration is out of date.'];
    if (report.obsolete.length > 0) {
      lines.push('The following entries are not needed anymore:');
      for (const key of report.obsolete) {
        lines.push(`  - ${key}`);
      }
    }
    if (report.missing.length > 0) {
      lines.push(
        'The following entries are missing (zqueue runs with their defaults):',
      );
      for (const key of report.missing) {
        lines.push(`  - ${key}`);
      }
    }
    if (report.correctedFile === null) {
      lines.push(
        'A corrected configuration file could not be written next to config.yml.',
      );
    } else {
      lines.push(
        'A corrected configuration file has been created here: ' +
          report.correctedFile,
      );
      lines.push(
        'Review/update it (a missing secret holds its placeholder) and ' +
          'replace your existing configuration file.',
      );
    }
    this.logger.warn(lines.join('\n'));
  }

  get(key: string): string {
    return this.envConfig[key];
  }

  getUserConfig(): ZqueueConfig {
    return this.userConfig;
  }

  setUserConfig(userConfig: ZqueueConfig): void {
    this.userConfig = userConfig;
  }
}
