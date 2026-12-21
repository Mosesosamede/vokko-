import {environment} from '../../environments/environment';

function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) {
    throw new Error('VOKKO_API_BASE_URL is not configured.');
  }
  const parsed = new URL(trimmed);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Unsupported VOKKO_API_BASE_URL protocol: ${parsed.protocol}`);
  }
  return `${parsed.origin}${parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/+$/, '')}`;
}

export function getVokkoApiBaseUrl(): string {
  return normalizeBaseUrl(environment.vokkoApiBaseUrl);
}

export function resolveVokkoApiUrl(endpointPath: string): string {
  const cleanPath = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`;
  return `${getVokkoApiBaseUrl()}${cleanPath}`;
}
