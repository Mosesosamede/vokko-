import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';

const DEFAULT_VOKKO_API_BASE_URL = 'https://fkgnsdevzelldfnphelr.supabase.co/functions/v1';
const DEFAULT_SUPABASE_URL = 'https://fkgnsdevzelldfnphelr.supabase.co';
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
    throw new Error(`Invalid URL "${trimmed}". Expected an http(s) URL.`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Invalid URL protocol "${parsed.protocol}". Expected http: or https:.`);
  }
  return parsed.origin + (parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/+$/, ''));
}

const configuredFromProcess = process.env['VOKKO_API_BASE_URL']?.trim() ?? '';
const configuredFromDotEnv = configuredFromProcess ? '' : readDotEnvValue('VOKKO_API_BASE_URL');
const resolvedBaseUrl = normalizeApiBaseUrl(configuredFromProcess || configuredFromDotEnv || DEFAULT_VOKKO_API_BASE_URL);
const resolvedSupabaseUrl = normalizeApiBaseUrl(
  process.env['SUPABASE_URL'] || readDotEnvValue('SUPABASE_URL') || DEFAULT_SUPABASE_URL,
);
function readExistingPublishableKey() {
  if (!existsSync(envTsPath)) return '';
  try {
    const content = readFileSync(envTsPath, 'utf8');
    const match = content.match(/supabasePublishableKey\s*:\s*'([^']*)'/);
    return (match?.[1] ?? '').trim();
  } catch {
    return '';
  }
}

const supabasePublishableKey = (
  process.env['SUPABASE_PUBLISHABLE_KEY'] ||
  readDotEnvValue('SUPABASE_PUBLISHABLE_KEY') ||
  readExistingPublishableKey()
).trim();

const nextContent = `// Generated/maintained by scripts/generate-env.mjs. Values are public browser config.
export const environment: {
  readonly vokkoApiBaseUrl: string;
  readonly supabaseUrl: string;
  readonly supabasePublishableKey: string;
} = {
  vokkoApiBaseUrl: '${resolvedBaseUrl}',
  supabaseUrl: '${resolvedSupabaseUrl}',
  supabasePublishableKey: '${supabasePublishableKey.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}',
};
`;

mkdirSync(dirname(envTsPath), {recursive: true});

if (!existsSync(envTsPath) || readFileSync(envTsPath, 'utf8') !== nextContent) {
  const existing = existsSync(envTsPath) ? readFileSync(envTsPath, 'utf8') : '';
  if (existing !== nextContent) {
    writeFileSync(envTsPath, nextContent, 'utf8');
  }
}
