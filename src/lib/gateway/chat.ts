import type { GatewayConfig, StreamChatOptions, StreamUsage } from '../../types/gateway';
import { estimateTokenCount } from '../battle/metrics';
import { buildGatewayHeaders, GatewayHttpError, normalizeBaseUrl } from './http';
import { buildSandboxResponse } from './sandboxData';

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function streamSandboxChat(options: StreamChatOptions): Promise<void> {
  const { text, ttftMs, tokPerSec } = buildSandboxResponse(
    options.model,
    options.messages,
    options.skills
  );

  await sleep(ttftMs, options.signal);

  const chunks = text.match(/[\s\S]{1,12}/g) ?? [text];
  const chunkDelayMs = Math.max(14, Math.min(48, Math.round((3 / Math.max(20, tokPerSec)) * 1000)));

  for (const chunk of chunks) {
    if (options.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    options.onToken(chunk);
    await sleep(chunkDelayMs, options.signal);
  }

  const promptTokens =
    options.messages.reduce((sum, m) => sum + estimateTokenCount(m.content), 0) +
    (options.skills?.length ?? 0) * 320;
  const completionTokens = estimateTokenCount(text);

  options.onUsage?.({
    prompt_tokens: promptTokens,
    completion_tokens: completionTokens,
    total_tokens: promptTokens + completionTokens,
  });
}

export async function streamChatCompletion(
  config: GatewayConfig,
  options: StreamChatOptions
): Promise<void> {
  if (config.mode === 'sandbox') {
    await streamSandboxChat(options);
    return;
  }

  const extraHeaders: Record<string, string> = {
    'x-eay-source': options.source ?? 'battle',
    'x-eay-no-failover': 'true',
    // Battles compare bare models. Any gateway tool (GitHub, MCP, search) switches the core to its
    // non-streaming tool loop, which returns the whole answer as one chunk and kills live output.
    ...(options.webSearch ? { 'x-eay-web-search': 'true' } : { 'x-eay-tool-mode': 'none' }),
  };
  if (options.skills && options.skills.length > 0) {
    extraHeaders['x-eay-skills'] = options.skills.join(',');
  }

  const url = `${normalizeBaseUrl(config.baseUrl)}/v1/chat/completions`;
  const response = await fetch(url, {
    method: 'POST',
    headers: buildGatewayHeaders(config, extraHeaders),
    body: JSON.stringify({
      model: options.model,
      messages: options.messages,
      temperature: options.temperature ?? 0.7,
      stream: true,
      stream_options: { include_usage: true },
    }),
    signal: options.signal,
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new GatewayHttpError(
      errText || `Stream failed with HTTP ${response.status}`,
      response.status
    );
  }

  if (!response.body) {
    throw new GatewayHttpError('Response stream body was empty', 500);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;

      try {
        const parsed = JSON.parse(payload) as {
          choices?: Array<{
            delta?: { content?: string; reasoning_content?: string };
          }>;
          usage?: StreamUsage;
        };
        const delta = parsed.choices?.[0]?.delta;
        if (delta?.content || delta?.reasoning_content) {
          options.onToken(delta.content ?? '', delta.reasoning_content);
        }
        if (parsed.usage) {
          options.onUsage?.(parsed.usage);
        }
      } catch {
        // Ignore malformed SSE comment/keepalive chunk
      }
    }
  }
}
