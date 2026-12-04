import fs from 'node:fs';
import path from 'node:path';

import { dump, load } from 'js-yaml';

import { isPlainObject } from './deepMerge.js';
import { defaultConfig } from './defaultConfig.js';

export interface ConfigDrift {
  missing: string[];
  obsolete: string[];
}

export interface ConfigDriftReport extends ConfigDrift {
  // null when the corrected file could not be written; the drift lists still
  // reach the caller, so the warning names the keys either way.
  correctedFile: string | null;
}

// A value counts as present when the file states it. YAML parses a bare
// `key:` as null, and deepMerge falls back to the default for null, so null
// counts as absent here too.
const isPresent = (value: unknown): boolean =>
  value !== undefined && value !== null;

// Compares the parsed configuration file with what this zqueue version reads.
// An unknown top-level section is neither missing nor obsolete: the file may
// carry sections for other tools, and zqueue does not read them. Inside a
// section zqueue owns, a key zqueue stopped reading is obsolete, and a key
// the file does not state is missing. Only keys are compared, never values.
export const diffAgainstDefaults = (user: unknown): ConfigDrift => {
  const missing: string[] = [];
  const obsolete: string[] = [];

  const walk = (
    defaults: Record<string, unknown>,
    userValue: unknown,
    prefix: string,
    topLevel: boolean,
  ): void => {
    const userObject = isPlainObject(userValue) ? userValue : {};
    for (const [key, defaultChild] of Object.entries(defaults)) {
      const childPrefix = prefix === '' ? key : `${prefix}.${key}`;
      if (isPlainObject(defaultChild)) {
        walk(defaultChild, userObject[key], childPrefix, false);
      } else if (!isPresent(userObject[key])) {
        missing.push(childPrefix);
      }
    }
    if (topLevel) {
      return;
    }
    for (const key of Object.keys(userObject)) {
      if (!(key in defaults)) {
        obsolete.push(`${prefix}.${key}`);
      }
    }
  };

  walk(defaultConfig as unknown as Record<string, unknown>, user, '', true);
  return { missing, obsolete };
};

// Builds the corrected configuration: the defaults, overlaid with every value
// the file states for a key zqueue reads, obsolete keys dropped, and the
// top-level sections of other tools kept as they are. A missing secret gets
// its default placeholder; no value is invented or copied from elsewhere.
export const buildCorrectedConfig = (user: unknown): Record<string, unknown> => {
  const overlay = (
    defaults: Record<string, unknown>,
    userValue: unknown,
  ): Record<string, unknown> => {
    const userObject = isPlainObject(userValue) ? userValue : {};
    const corrected: Record<string, unknown> = {};
    for (const [key, defaultChild] of Object.entries(defaults)) {
      const userChild = userObject[key];
      corrected[key] = isPlainObject(defaultChild)
        ? overlay(defaultChild, userChild)
        : isPresent(userChild)
          ? userChild
          : defaultChild;
    }
    return corrected;
  };

  const corrected = overlay(
    defaultConfig as unknown as Record<string, unknown>,
    user,
  );
  if (isPlainObject(user)) {
    for (const [key, value] of Object.entries(user)) {
      if (!(key in corrected)) {
        corrected[key] = value;
      }
    }
  }
  return corrected;
};

// Reads config.yml, reports how it drifted from what this zqueue version
// reads, and writes the corrected file next to it (overwritten on every
// start that still finds drift). Returns null when the file matches.
export const checkConfigDrift = (
  configDir: string,
): ConfigDriftReport | null => {
  const parsed = load(
    fs.readFileSync(path.join(configDir, 'config.yml'), 'utf8'),
  );
  const { missing, obsolete } = diffAgainstDefaults(parsed);
  if (missing.length === 0 && obsolete.length === 0) {
    return null;
  }
  const correctedFile = path.join(configDir, 'config.updated.yml');
  try {
    fs.writeFileSync(correctedFile, dump(buildCorrectedConfig(parsed)));
  } catch {
    return { missing, obsolete, correctedFile: null };
  }
  return { missing, obsolete, correctedFile };
};
