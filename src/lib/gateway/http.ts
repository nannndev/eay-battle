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
    ...extraHeaders,
  };

  if (config.virtualKey.trim()) {
    headers.Authorization = `Bearer ${config.virtualKey.trim()}`;
  }
  if (config.adminToken.trim()) {
    headers['x-eay-admin-token'] = config.adminToken.trim();
  }
  return headers;
}

export function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, '');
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

  return (await response.json()) as T;
}
