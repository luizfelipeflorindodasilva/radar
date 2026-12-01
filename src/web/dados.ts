import type { AlvoPublico } from '../core/checador';
import type { Incidente } from '../core/tipos';

export type Retrato = {
  geradoEm: number;
  ultimaRodada: number;
  origemFalhou: boolean;
  resumo: { disponibilidade24h: number | null; foraAgora: number; monitorados: number };
  alvos: AlvoPublico[];
  incidentes: Incidente[];
};
export type { AlvoPublico, Incidente };

type Ouvinte = (r: Retrato) => void;
const ouvintes: Ouvinte[] = [];
let atual: Retrato | null = null;
let simulado: Retrato | null = null;

export const dados = () => simulado ?? atual;
export const emSimulacao = () => simulado !== null;
export function aoAtualizar(f: Ouvinte) { ouvintes.push(f); const d = dados(); if (d) f(d); }
const avisar = () => { const d = dados(); if (d) ouvintes.forEach((f) => f(d)); };

/** Usado pelo modo apresentação: troca os dados mostrados sem tocar nos reais. */
export function definirSimulacao(r: Retrato | null) { simulado = r; avisar(); }

export async function buscar(): Promise<boolean> {
  try {
    const r = await fetch('/api/estado', { cache: 'no-store' });
    if (!r.ok) throw new Error(String(r.status));
    atual = (await r.json()) as Retrato;
  } catch {
    if (!import.meta.env.DEV) return false;
    atual = (await import('./exemplo')).retratoExemplo(); // só no desenvolvimento local, sem as funções do Netlify
  }
  if (!simulado) avisar();
  return true;
}

export const COR_STATUS: Record<string, string> = { ok: '#2ef2d0', degradado: '#ffb547', fora: '#ff3d6e', 'sem-dados': '#3a4a57' };
export const COR_GRUPO: Record<string, string> = { brasil: '#2ef2d0', dev: '#19b8ff', projetos: '#c38bff', demo: '#ff3dd8' };
export const NOME_GRUPO: Record<string, string> = { brasil: 'APIs públicas brasileiras', dev: 'Ecossistema dev', projetos: 'Projetos do autor', demo: 'Demo · e-commerce fictício' };
export const NOME_STATUS: Record<string, string> = { ok: 'no ar', degradado: 'instável', fora: 'fora', 'sem-dados': 'sem dados' };

export const fmtPct = (v: number | null | undefined, casas = 2) => (v === null || v === undefined ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }));
export const fmtMs = (v: number | null | undefined) => (v === null || v === undefined ? '—' : `${Math.round(v)} ms`);
export const fmtHora = (t: number) => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
