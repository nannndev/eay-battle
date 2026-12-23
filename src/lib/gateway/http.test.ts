import { describe, expect, it } from 'vitest';
import { DEFAULT_GATEWAY_CONFIG } from '../storage';
import { GatewayHttpError, buildGatewayHeaders, gatewayErrorMessage, isTransientGatewayError } from './http';

describe('gateway errors', () => {
  it('retries overload and rate limits only', () => {
    expect(isTransientGatewayError(new GatewayHttpError('x', 503))).toBe(true);
    expect(isTransientGatewayError(new GatewayHttpError('x', 429))).toBe(true);
    expect(isTransientGatewayError(new GatewayHttpError('x', 400))).toBe(false);
    expect(isTransientGatewayError(new Error('x'))).toBe(false);
  });

  it('pulls the upstream message out of a JSON body', () => {
    const body = JSON.stringify({ error: { code: 503, message: 'No capacity available for model m' } });
    expect(gatewayErrorMessage(new GatewayHttpError(body, 503))).toBe('No capacity available for model m');
    expect(gatewayErrorMessage(new Error('plain'))).toBe('plain');
  });
});

it('names the app on every gateway request', () => {
  expect(buildGatewayHeaders(DEFAULT_GATEWAY_CONFIG)['x-eay-app']).toBe('eay-battle');
});
