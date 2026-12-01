import { getStore } from '@netlify/blobs';
import type { Loja } from '../../src/core/checador';

export function lojaBlobs(): Loja {
  const s = getStore({ name: 'radar', consistency: 'strong' });
  return {
    ler: async <T,>(k: string) => ((await s.get(k, { type: 'json' })) as T | null) ?? null,
    gravar: async (k: string, v: unknown) => { await s.setJSON(k, v); },
  };
}

export const ambiente = () => ({
  baseUrl: process.env.URL ?? 'http://localhost:8888',
  GROQ_API_KEY: process.env.GROQ_API_KEY,
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
});
