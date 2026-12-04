import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { dump, load } from 'js-yaml';

import {
  buildCorrectedConfig,
  checkConfigDrift,
  diffAgainstDefaults,
} from './configDrift.js';
import { defaultConfig } from './defaultConfig.js';

describe('diffAgainstDefaults', () => {
  it('reports nothing for a file that states every key', () => {
    const parsed = load(dump(defaultConfig));
    expect(diffAgainstDefaults(parsed)).toEqual({ missing: [], obsolete: [] });
  });

  it('reports the keys a legacy file does not state', () => {
    const { missing, obsolete } = diffAgainstDefaults({
      elasticsearch: { host: 'https://search.example.com:9210' },
      github: { webhook: { secret: 'made-up' } },
    });
    expect(missing).toContain('elasticsearch.engine');
    expect(missing).toContain('elasticsearch.dataIndices.awsInterruptions');
    expect(missing).toContain('aws.webhook.secret');
    expect(missing).toContain('errorReporting.enabled');
    expect(obsolete).toEqual([]);
  });

  it('reports a key zqueue stopped reading, with its full path', () => {
    const { obsolete } = diffAgainstDefaults({
      github: { webhook: { legacyKey: true } },
    });
    expect(obsolete).toEqual(['github.webhook.legacyKey']);
  });

  it('leaves an unknown top-level section alone, for other tools', () => {
    const { obsolete } = diffAgainstDefaults({ zindexer: { source: 'x' } });
    expect(obsolete).toEqual([]);
  });

  it('counts a bare key (null) as missing, like the loader does', () => {
    const { missing } = diffAgainstDefaults(
      load(['redis:', '  host:'].join('\n')),
    );
    expect(missing).toContain('redis.host');
  });

  it('reports the keys under a section replaced by a scalar', () => {
    const { missing } = diffAgainstDefaults({ redis: 'oops' });
    expect(missing).toContain('redis.host');
  });
});

describe('buildCorrectedConfig', () => {
  it('keeps the stated values and fills the rest with defaults', () => {
    const corrected = buildCorrectedConfig({
      elasticsearch: { host: 'https://search.example.com:9210' },
    }) as unknown as typeof defaultConfig;
    expect(corrected.elasticsearch.host).toBe(
      'https://search.example.com:9210',
    );
    expect(corrected.elasticsearch.engine).toBe('opensearch');
    // A missing secret gets its default placeholder, never a value.
    expect(corrected.aws.webhook.secret).toBe('');
    expect(corrected.github.webhook.secret).toBe('PLEASE_CHANGE_ME');
  });

  it('drops an obsolete key and keeps a foreign top-level section', () => {
    const corrected = buildCorrectedConfig({
      github: { webhook: { legacyKey: true } },
      zindexer: { source: 'kept' },
    });
    expect(corrected.zindexer).toEqual({ source: 'kept' });
    expect(
      (corrected.github as { webhook: Record<string, unknown> }).webhook,
    ).not.toHaveProperty('legacyKey');
  });
});

describe('checkConfigDrift', () => {
  let configDir: string;

  beforeEach(() => {
    configDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zqueue-drift-'));
  });

  afterEach(() => {
    fs.rmSync(configDir, { recursive: true, force: true });
  });

  it('returns null and writes nothing for a complete file', () => {
    fs.writeFileSync(path.join(configDir, 'config.yml'), dump(defaultConfig));
    expect(checkConfigDrift(configDir)).toBeNull();
    expect(fs.existsSync(path.join(configDir, 'config.updated.yml'))).toBe(
      false,
    );
  });

  it('writes the corrected file next to the drifted one', () => {
    fs.writeFileSync(
      path.join(configDir, 'config.yml'),
      [
        'github:',
        '  webhook:',
        '    secret: made-up',
        '    legacyKey: true',
      ].join('\n'),
    );
    const report = checkConfigDrift(configDir);
    if (report === null || report.correctedFile === null) {
      throw new Error('expected a drift report with a corrected file');
    }
    expect(report.obsolete).toEqual(['github.webhook.legacyKey']);
    expect(report.missing).toContain('aws.webhook.secret');
    expect(report.correctedFile).toBe(
      path.join(configDir, 'config.updated.yml'),
    );
    const corrected = load(
      fs.readFileSync(report.correctedFile, 'utf8'),
    ) as typeof defaultConfig;
    expect(corrected.github.webhook.secret).toBe('made-up');
    expect(corrected.aws.webhook.secret).toBe('');
    expect(corrected.github.webhook).not.toHaveProperty('legacyKey');
  });
});
