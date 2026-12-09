const DEFAULT_VOKKO_API_BASE_URL = 'https://vokko-api-staging.onrender.com';

const CUSTOMER_ALLOWED_V1_PATTERNS = [
  /^\/api\/v1\/health$/,
  /^\/api\/v1\/notifications\/firebase-config$/,
  /^\/api\/v1\/customer\/auth\/(register|login|refresh|verify-email|verify-phone|forgot-password|reset-password|logout|me)$/,
  /^\/api\/v1\/customer\/profile(\/booking-history)?$/,
  /^\/api\/v1\/customer\/addresses(\/[A-Za-z0-9._-]+)?$/,
  /^\/api\/v1\/customer\/locations\/(search|reverse|map-config)$/,
  /^\/api\/v1\/customer\/providers\/[A-Za-z0-9._-]+$/,
  /^\/api\/v1\/customer\/storage\/signed-(upload|download)$/,
  /^\/api\/v1\/customer\/categories$/,
  /^\/api\/v1\/customer\/products(\/[A-Za-z0-9._-]+)?$/,
  /^\/api\/v1\/customer\/services$/,
  /^\/api\/v1\/customer\/orders$/,
  /^\/api\/v1\/customer\/orders\/[A-Za-z0-9._-]+(\/(cancel|book|matches(\/refresh)?))?$/,
  /^\/api\/v1\/customer\/bookings$/,
  /^\/api\/v1\/customer\/bookings\/[A-Za-z0-9._-]+(\/(cancel|disputes))?$/,
  /^\/api\/v1\/customer\/notifications$/,
  /^\/api\/v1\/customer\/notifications\/devices$/,
  /^\/api\/v1\/customer\/notifications\/test-push$/,
  /^\/api\/v1\/customer\/notifications\/[A-Za-z0-9._-]+\/read$/,
  /^\/api\/v1\/customer\/reviews(\/[A-Za-z0-9._-]+\/report)?$/,
];

function isAllowedCustomerV1Path(pathname) {
  if (pathname.includes('..') || pathname.includes('//') || pathname.includes('@')) {
    return false;
  }
  return CUSTOMER_ALLOWED_V1_PATTERNS.some((pattern) => pattern.test(pathname));
}

function makeApiError(statusCode, errorCode, message, path) {
  return {
    success: false,
    statusCode,
    errorCode,
    message,
    path,
    timestamp: new Date().toISOString(),
  };
}

function getVokkoApiBaseUrl() {
  const configured = (process.env.VOKKO_API_BASE_URL || DEFAULT_VOKKO_API_BASE_URL)
    .trim()
    .replace(/\/+$/, '');
  return configured;
}

async function readRawBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      return req.body;
    }
    if (Buffer.isBuffer(req.body)) {
      return req.body.toString('utf8');
    }
    return JSON.stringify(req.body);
  }

  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  if (chunks.length === 0) {
    return undefined;
  }
  return Buffer.concat(chunks).toString('utf8');
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export default async function handler(req, res) {
  const incomingUrl = new URL(req.url || '/api/v1', 'https://localhost');
  const forwardedSubPath = incomingUrl.searchParams.get('__path');
  if (incomingUrl.searchParams.has('__path')) {
    incomingUrl.searchParams.delete('__path');
  }

  let fullPath = '/api/v1';
  if (forwardedSubPath && forwardedSubPath.trim() !== '') {
    const cleanSub = forwardedSubPath.trim().replace(/^\/+/, '');
    fullPath = cleanSub ? `/api/v1/${cleanSub}` : '/api/v1';
  } else if (incomingUrl.pathname.startsWith('/api/v1/')) {
    fullPath = incomingUrl.pathname;
  }

  const remainingQuery = incomingUrl.searchParams.toString();
  const displayPath = remainingQuery ? `${fullPath}?${remainingQuery}` : fullPath;

  if (!isAllowedCustomerV1Path(fullPath)) {
    sendJson(
      res,
      403,
      makeApiError(403, 'Forbidden', 'Endpoint is not enabled in the Customer API client.', displayPath),
    );
    return;
  }

  const apiBaseUrl = getVokkoApiBaseUrl();
  let upstreamBase;
  let targetUrl;
  try {
    upstreamBase = new URL(apiBaseUrl);
    targetUrl = new URL(`${fullPath}${remainingQuery ? `?${remainingQuery}` : ''}`, upstreamBase);
    if (targetUrl.origin !== upstreamBase.origin) {
      throw new Error('Origin mismatch');
    }
  } catch {
    sendJson(
      res,
      500,
      makeApiError(500, 'Configuration Error', 'Invalid VOKKO_API_BASE_URL configuration.', displayPath),
    );
    return;
  }

  const method = (req.method || 'GET').toUpperCase();
  if (!['GET', 'POST', 'PATCH', 'DELETE'].includes(method)) {
    sendJson(
      res,
      405,
      makeApiError(405, 'Method Not Allowed', `Method ${method} is not allowed.`, displayPath),
    );
    return;
  }

  const forwardHeaders = {
    Accept: 'application/json',
  };
  const authHeader = req.headers?.authorization;
  if (typeof authHeader === 'string' && authHeader.trim()) {
    forwardHeaders['Authorization'] = authHeader;
  }

  let bodyText;
  if (method === 'POST' || method === 'PATCH' || method === 'DELETE') {
    bodyText = await readRawBody(req);
    if (bodyText !== undefined && bodyText !== '') {
      forwardHeaders['Content-Type'] = 'application/json';
    } else if (method === 'POST' || method === 'PATCH') {
      bodyText = '{}';
      forwardHeaders['Content-Type'] = 'application/json';
    } else {
      bodyText = undefined;
    }
  }

  try {
    const upstreamRes = await fetch(targetUrl.toString(), {
      method,
      headers: forwardHeaders,
      body: bodyText,
      signal: AbortSignal.timeout(25000),
    });

    const rawText = await upstreamRes.text();
    let parsed = null;
    if (rawText) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = null;
      }
    }

    if (parsed !== null) {
      sendJson(res, upstreamRes.status, parsed);
      return;
    }

    if (upstreamRes.ok) {
      sendJson(res, upstreamRes.status, {ok: true});
      return;
    }

    sendJson(
      res,
      upstreamRes.status,
      makeApiError(
        upstreamRes.status,
        upstreamRes.statusText || 'UpstreamError',
        rawText || 'Upstream backend returned an empty error response.',
        displayPath,
      ),
    );
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'TimeoutError';
    sendJson(
      res,
      isTimeout ? 504 : 502,
      makeApiError(
        isTimeout ? 504 : 502,
        isTimeout ? 'Gateway Timeout' : 'Bad Gateway',
        isTimeout
          ? 'Backend API took too long to respond (service may be waking up). Please try again.'
          : 'Unable to reach Vokko Customer API server.',
        displayPath,
      ),
    );
  }
}
