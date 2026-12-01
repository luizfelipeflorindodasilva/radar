import type { Alvo, Checagem, Dia, EstadoAlvo, Resposta } from './tipos';

export const LIMITE_LENTO_MS = 3000;
export const FALHAS_PARA_INCIDENTE = 2;
export const FRACAO_FALHA_ORIGEM = 0.7;

/** Transforma a resposta HTTP numa checagem: ok, lenta ou com falha (e o motivo). */
export function avaliar(alvo: Alvo, r: Resposta, t: number): Checagem {
  const base = { t, ms: Math.round(r.ms), codigo: r.codigo };
  if (r.codigo === null) return { ...base, ok: false, lento: false, motivo: r.erro ?? 'sem resposta (rede ou timeout)' };
  if (r.codigo < 200 || r.codigo >= 400) return { ...base, ok: false, lento: false, motivo: `HTTP ${r.codigo}` };
  const invalido = alvo.validar?.(r.corpo) ?? null;
  if (invalido) return { ...base, ok: false, lento: false, motivo: invalido };
  return { ...base, ok: true, lento: r.ms > LIMITE_LENTO_MS };
}

export type Transicao = { estado: EstadoAlvo; abrir: boolean; confirmar: boolean; fechar: boolean };

/**
 * Atualiza o estado de um alvo com uma nova checagem.
 * - 1ª falha: status "degradado" (pode ser instabilidade) e abre o incidente como "detectado".
 * - 2ª falha seguida: status "fora" e o incidente é confirmado.
 * - 1º sucesso depois de falhas: volta a "ok" e fecha o incidente.
 */
export function transicionar(anterior: EstadoAlvo | undefined, c: Checagem): Transicao {
  const prev: EstadoAlvo = anterior ?? { falhasSeguidas: 0, status: 'sem-dados' };
  if (c.ok) {
    const fechar = prev.falhasSeguidas >= FALHAS_PARA_INCIDENTE;
    return { estado: { falhasSeguidas: 0, status: c.lento ? 'degradado' : 'ok' }, abrir: false, confirmar: false, fechar };
  }
  const falhas = prev.falhasSeguidas + 1;
  return {
    estado: { falhasSeguidas: falhas, status: falhas >= FALHAS_PARA_INCIDENTE ? 'fora' : 'degradado', incidenteAberto: prev.incidenteAberto },
    abrir: false,
    confirmar: falhas === FALHAS_PARA_INCIDENTE,
    fechar: false,
  };
}

/** Se quase tudo falhou na mesma rodada, o problema provavelmente é da origem (Radar/Cloudflare/Netlify), não das APIs. */
export function falhaDaOrigem(checagens: Checagem[]): boolean {
  if (checagens.length < 5) return false;
  const falhas = checagens.filter((c) => !c.ok).length;
  return falhas / checagens.length >= FRACAO_FALHA_ORIGEM;
}

export const chaveDia = (t: number) => new Date(t - 3 * 3600e3).toISOString().slice(0, 10); // dia no fuso de Brasília

export function somarDia(dias: Record<string, Dia>, c: Checagem, maxDias = 90): Record<string, Dia> {
  const k = chaveDia(c.t);
  const d = dias[k] ?? { ok: 0, total: 0, msSoma: 0 };
  const novo = { ...dias, [k]: { ok: d.ok + (c.ok ? 1 : 0), total: d.total + 1, msSoma: d.msSoma + c.ms } };
  const chaves = Object.keys(novo).sort();
  for (const antiga of chaves.slice(0, Math.max(0, chaves.length - maxDias))) delete novo[antiga];
  return novo;
}

/** Disponibilidade (0–100) numa janela de checagens; null se não há dados. */
export function disponibilidade(checagens: Checagem[], desde: number): number | null {
  const janela = checagens.filter((c) => c.t >= desde);
  if (!janela.length) return null;
  return Math.round((janela.filter((c) => c.ok).length / janela.length) * 10000) / 100;
}

/** Barras dos últimos N dias (mais antigo primeiro); pct null = sem dados naquele dia. */
export function barrasDias(dias: Record<string, Dia>, agora: number, n = 90): { d: string; pct: number | null }[] {
  const out: { d: string; pct: number | null }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const k = chaveDia(agora - i * 864e5);
    const d = dias[k];
    out.push({ d: k, pct: d && d.total ? Math.round((d.ok / d.total) * 10000) / 100 : null });
  }
  return out;
}

export function mediaMs(checagens: Checagem[]): number | null {
  const oks = checagens.filter((c) => c.ok);
  return oks.length ? Math.round(oks.reduce((s, c) => s + c.ms, 0) / oks.length) : null;
}
