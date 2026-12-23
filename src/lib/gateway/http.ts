import type { GatewayConfig } from '../../types/gateway';

export class GatewayHttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'GatewayHttpError';
    this.status = status;
  }
}

export function buildGatewayHeaders(
  config: GatewayConfig,
  extraHeaders: Record<string, string> = {}
): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-eay-app': 'eay-battle',
    ...extraHeaders,
  };

  if (config.virtualKey.trim()) {
    headers.Authorization = `Bearer ${config.virtualKey.trim()}`;
  }
  if (config.adminToken.trim()) {
    // eay-core reads `x-admin-token` (and Bearer). Keep the legacy header for older daemons.
    headers['x-admin-token'] = config.adminToken.trim();
    headers['x-eay-admin-token'] = config.adminToken.trim();
  }
  return headers;
}

export function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/(?:gateway\/health|health|v1)$/i, '');
}

export async function gwFetch<T>(
  config: GatewayConfig,
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const url = `${normalizeBaseUrl(config.baseUrl)}${path}`;
  const headers = buildGatewayHeaders(config, (init.headers as Record<string, string>) ?? {});

  const response = await fetch(url, {
    ...init,
    headers,
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new GatewayHttpError(
      text || `Gateway returned HTTP ${response.status}`,
      response.status
    );
  }

  if (response.status === 204) return undefined as T;
  const text = await response.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

/** Upstream overload or rate limit: worth one more try after a short wait. */
export function isTransientGatewayError(err: unknown): boolean {
  return err instanceof GatewayHttpError && [429, 502, 503, 504].includes(err.status);
}

/** The upstream's own message out of a JSON error body, else the raw text, kept short. */
export function gatewayErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const body = JSON.parse(raw) as { error?: { message?: string } | string; message?: string };
    const msg = typeof body.error === 'string' ? body.error : body.error?.message ?? body.message;
    if (msg) return msg.slice(0, 240);
  } catch {
    // not JSON
  }
  return raw.slice(0, 240);
}
