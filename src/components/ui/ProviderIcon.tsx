import { Bot, Cpu, Layers, Sparkles, Terminal } from 'lucide-react';

interface ProviderIconProps {
  provider: string;
  size?: number;
  className?: string;
}

export function getProviderFromModelId(modelId: string): string {
  if (modelId.includes('/')) return modelId.split('/')[0].toLowerCase();
  if (modelId.startsWith('claude')) return 'anthropic';
  if (modelId.startsWith('gpt') || modelId.startsWith('o4')) return 'openai';
  if (modelId.startsWith('gemini')) return 'google';
  if (modelId.startsWith('qwen') || modelId.startsWith('llama')) return 'ollama';
  return 'gateway';
}

export function ProviderIcon({ provider, size = 15, className = '' }: ProviderIconProps) {
  const key = provider.toLowerCase();

  if (key === 'anthropic') {
    return (
      <span
        className={`inline-flex items-center justify-center font-mono font-semibold text-amber-500 ${className}`}
        style={{ width: size + 4, height: size + 4, fontSize: Math.max(10, size - 3) }}
        aria-hidden="true"
      >
        A
      </span>
    );
  }
  if (key === 'openai') {
    return <Sparkles size={size} className={`text-emerald-500 shrink-0 ${className}`} aria-hidden="true" />;
  }
  if (key === 'google') {
    return <Layers size={size} className={`text-sky-500 shrink-0 ${className}`} aria-hidden="true" />;
  }
  if (key === 'nvidia') {
    return <Cpu size={size} className={`text-lime-500 shrink-0 ${className}`} aria-hidden="true" />;
  }
  if (key === 'ollama') {
    return <Terminal size={size} className={`text-slate-400 shrink-0 ${className}`} aria-hidden="true" />;
  }
  return <Bot size={size} className={`text-[var(--accent)] shrink-0 ${className}`} aria-hidden="true" />;
}
