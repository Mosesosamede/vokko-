import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';

const DEFAULT_VOKKO_API_BASE_URL = 'https://vokko-api-staging.onrender.com';
const envTsPath = resolve(process.cwd(), 'src/environments/environment.ts');
const dotEnvPath = resolve(process.cwd(), '.env');

function readDotEnvValue(key) {
  if (!existsSync(dotEnvPath)) {
    return '';
  }
  try {
    const content = readFileSync(dotEnvPath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIndex = line.indexOf('=');
      if (eqIndex <= 0) continue;
      const k = line.slice(0, eqIndex).trim();
      if (k !== key) continue;
      let val = line.slice(eqIndex + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      return val.trim();
    }
  } catch {
    return '';
  }
  return '';
}

function normalizeApiBaseUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`Invalid VOKKO_API_BASE_URL "${trimmed}". Expected an http(s) URL.`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Invalid VOKKO_API_BASE_URL protocol "${parsed.protocol}". Expected http: or https:.`);
  }
  return parsed.origin + (parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/+$/, ''));
}

const configuredFromProcess = normalizeApiBaseUrl(process.env['VOKKO_API_BASE_URL']);
const configuredFromDotEnv = configuredFromProcess ? '' : normalizeApiBaseUrl(readDotEnvValue('VOKKO_API_BASE_URL'));
const resolvedBaseUrl = configuredFromProcess || configuredFromDotEnv || DEFAULT_VOKKO_API_BASE_URL;

const nextContent = `// Generated/maintained by scripts/generate-env.mjs from VOKKO_API_BASE_URL
export const environment = {
  vokkoApiBaseUrl: '${resolvedBaseUrl}',
} as const;
`;

mkdirSync(dirname(envTsPath), {recursive: true});

if (!existsSync(envTsPath) || configuredFromProcess || configuredFromDotEnv) {
  const existing = existsSync(envTsPath) ? readFileSync(envTsPath, 'utf8') : '';
  if (existing !== nextContent) {
    writeFileSync(envTsPath, nextContent, 'utf8');
  }
}
