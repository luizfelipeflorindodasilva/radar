// Relatório mensal: consolida disponibilidade, latência e incidentes de um mês (fuso de Brasília).
import type { Loja } from './checador';
import { ALVOS } from './alvos';
import { alvosDoTema, limitesMes, nomeMes, temaDoMes, TEMAS } from './temporadas';
import type { Dia, Incidente } from './tipos';

export type LinhaRelatorio = {
  id: string; nome: string; grupo: string; tema: boolean;
  disponibilidade: number; mediaMs: number; checagens: number; diasMonitorados: number; diasComFalha: number;
  piorDia: { d: string; pct: number } | null;
};
export type IncidenteRelatorio = { alvo: string; nome: string; inicio: number; fim: number | null; minutos: number; causa: string };

export type Relatorio = {
  mes: string; titulo: string; parcial: boolean; geradoEm: number;
  tema: { nome: string; porque: string };
  proximoTema: { nome: string; porque: string };
  cobertura: { primeiroDia: string | null; ultimoDia: string | null };
  resumo: { disponibilidade: number | null; checagens: number; servicos: number; incidentes: number; mttrMin: number | null; maisRapido: string | null; maisLento: string | null; menosDisponivel: string | null };
  servicos: LinhaRelatorio[];
  incidentes: IncidenteRelatorio[];
  texto: string[];
  fonteTexto: 'regras' | 'groq' | 'claude';
};

const r2 = (v: number) => Math.round(v * 100) / 100;
const fmt = (v: number, casas = 2) => v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
export const fmtDur = (min: number) => (min < 60 ? `${Math.round(min)} min` : `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')} min`);
const fmtDia = (d: string) => d.split('-').reverse().slice(0, 2).join('/');

export async function montarRelatorio(loja: Loja, mes: string, agora: number): Promise<Relatorio> {
  const { inicio, fim } = limitesMes(mes);
  const parcial = agora < fim;
  const tema = temaDoMes(mes);
  const proximo = TEMAS[(TEMAS.indexOf(tema) + 1) % TEMAS.length];
  const alvos = [...ALVOS.filter((a) => a.grupo !== 'demo'), ...alvosDoTema(mes)];
  const servicos: LinhaRelatorio[] = [];
  let primeiro: string | null = null;
  let ultimo: string | null = null;

  for (const a of alvos) {
    const dias = (await loja.ler<Record<string, Dia>>(`dias/${a.id}`)) ?? {};
    const doMes = Object.entries(dias).filter(([d, v]) => d.startsWith(mes) && v.total > 0).sort(([x], [y]) => x.localeCompare(y));
    if (!doMes.length) continue;
    const ok = doMes.reduce((s, [, v]) => s + v.ok, 0);
    const total = doMes.reduce((s, [, v]) => s + v.total, 0);
    const ms = doMes.reduce((s, [, v]) => s + v.msSoma, 0);
    const pcts = doMes.map(([d, v]) => ({ d, pct: r2((v.ok / v.total) * 100) }));
    const pior = pcts.reduce((p, c) => (c.pct < p.pct ? c : p));
    if (!primeiro || doMes[0][0] < primeiro) primeiro = doMes[0][0];
    if (!ultimo || doMes[doMes.length - 1][0] > ultimo) ultimo = doMes[doMes.length - 1][0];
    servicos.push({
      id: a.id, nome: a.nome, grupo: a.grupo, tema: !!a.tema,
      disponibilidade: r2((ok / total) * 100), mediaMs: Math.round(ms / total), checagens: total, diasMonitorados: doMes.length,
      diasComFalha: pcts.filter((p) => p.pct < 100).length, piorDia: pior.pct < 100 ? pior : null,
    });
  }
  servicos.sort((x, y) => x.disponibilidade - y.disponibilidade || y.mediaMs - x.mediaMs);

  const nomes = new Map(alvos.map((a) => [a.id, a.nome]));
  const todos = (await loja.ler<Incidente[]>('incidentes')) ?? [];
  const incidentes: IncidenteRelatorio[] = todos
    .filter((i) => nomes.has(i.alvo) && i.inicio >= inicio && i.inicio < fim)
    .map((i) => ({ alvo: i.alvo, nome: nomes.get(i.alvo)!, inicio: i.inicio, fim: i.fim ?? null, minutos: Math.max(1, ((i.fim ?? Math.min(agora, fim)) - i.inicio) / 60e3), causa: i.laudo?.causa ?? '' }))
    .sort((x, y) => x.inicio - y.inicio);
  const fechados = incidentes.filter((i) => i.fim);

  const porMs = [...servicos].sort((x, y) => x.mediaMs - y.mediaMs);
  const resumo = {
    disponibilidade: servicos.length ? r2(servicos.reduce((s, x) => s + x.disponibilidade, 0) / servicos.length) : null,
    checagens: servicos.reduce((s, x) => s + x.checagens, 0), servicos: servicos.length, incidentes: incidentes.length,
    mttrMin: fechados.length ? Math.round(fechados.reduce((s, i) => s + i.minutos, 0) / fechados.length) : null,
    maisRapido: porMs[0]?.nome ?? null, maisLento: porMs[porMs.length - 1]?.nome ?? null,
    menosDisponivel: servicos[0] && servicos[0].disponibilidade < 100 ? servicos[0].nome : null,
  };

  const rel: Relatorio = {
    mes, titulo: nomeMes(mes), parcial, geradoEm: agora,
    tema: { nome: tema.nome, porque: tema.porque }, proximoTema: { nome: proximo.nome, porque: proximo.porque },
    cobertura: { primeiroDia: primeiro, ultimoDia: ultimo }, resumo, servicos, incidentes, texto: [], fonteTexto: 'regras',
  };
  rel.texto = textoPorRegras(rel);
  return rel;
}

/** Resumo em linguagem natural, só com regras (sempre disponível, sem IA). */
export function textoPorRegras(r: Relatorio): string[] {
  const s = r.resumo;
  if (!s.servicos) return [`Ainda não há checagens registradas em ${r.titulo}.`];
  const t: string[] = [];
  const { primeiroDia: pd, ultimoDia: ud } = r.cobertura;
  const periodo = pd && ud ? (pd === ud ? ` (dados de ${fmtDia(pd)})` : ` (dados de ${fmtDia(pd)} a ${fmtDia(ud)})`) : '';
  t.push(`${r.parcial ? 'Até agora, em' : 'Em'} ${r.titulo}, o Radar fez ${s.checagens.toLocaleString('pt-BR')} checagens em ${s.servicos} serviços${periodo}. A disponibilidade média ficou em ${fmt(s.disponibilidade!)}%.`);
  const tema = r.servicos.filter((x) => x.tema);
  if (tema.length) {
    const piorTema = [...tema].sort((x, y) => x.disponibilidade - y.disponibilidade)[0];
    const situacao = tema.every((x) => x.disponibilidade === 100)
      ? `Os ${tema.length} serviços do tema ficaram 100% no ar.`
      : `No tema, o ponto fraco foi ${piorTema.nome}, com ${fmt(piorTema.disponibilidade)}% de disponibilidade.`;
    t.push(`O tema do mês foi ${r.tema.nome.toLowerCase()}, porque ${r.tema.porque}. ${situacao}`);
  }
  if (!s.incidentes) t.push('Nenhum incidente confirmado no período: as falhas isoladas não se repetiram duas vezes seguidas.');
  else {
    const maior = [...r.incidentes].sort((x, y) => y.minutos - x.minutos)[0];
    const mttr = s.mttrMin !== null ? `, com tempo médio de recuperação de ${fmtDur(s.mttrMin)}` : '';
    if (s.incidentes === 1) t.push(`Houve 1 incidente confirmado, em ${maior.nome}: ${fmtDur(maior.minutos)}${maior.fim ? ' até a recuperação' : ', ainda em aberto'}.`);
    else t.push(`Foram ${s.incidentes} incidentes confirmados${mttr}. O mais longo foi em ${maior.nome}: ${fmtDur(maior.minutos)}${maior.fim ? '' : ', ainda em aberto'}.`);
  }
  const rap = r.servicos.find((x) => x.nome === s.maisRapido);
  const len = r.servicos.find((x) => x.nome === s.maisLento);
  if (rap && len && rap !== len) t.push(`Resposta mais rápida: ${rap.nome} (média de ${rap.mediaMs} ms). Mais lenta: ${len.nome} (${len.mediaMs} ms).`);
  t.push(`No próximo mês, o tema é ${r.proximoTema.nome.toLowerCase()}: ${r.proximoTema.porque}.`);
  return t;
}

/** Reescreve o resumo com IA quando há chave configurada; senão, mantém o texto das regras. */
export async function textoComIA(r: Relatorio, env: { GROQ_API_KEY?: string; ANTHROPIC_API_KEY?: string }, fetchImpl: typeof fetch = fetch): Promise<Relatorio> {
  if (!env.ANTHROPIC_API_KEY && !env.GROQ_API_KEY) return r;
  const fatos = {
    mes: r.titulo, parcial: r.parcial, tema: r.tema, proximoTema: r.proximoTema, resumo: r.resumo, piores: r.servicos.slice(0, 5),
    incidentes: r.incidentes.slice(0, 10).map(({ nome, minutos, causa }) => ({ nome, minutos: Math.round(minutos), causa })),
  };
  const prompt = 'Você escreve o relatório mensal do Radar, um monitor de APIs públicas brasileiras. Com base SOMENTE nestes fatos, escreva de 3 a 5 parágrafos curtos em português do Brasil, tom técnico e direto, sem emojis, sem exageros e sem inventar números. Termine citando o tema do próximo mês. Responda apenas JSON no formato {"paragrafos": ["..."]}.\n\nFatos: ' + JSON.stringify(fatos);
  try {
    let txt = '';
    let fonte: Relatorio['fonteTexto'];
    if (env.ANTHROPIC_API_KEY) {
      fonte = 'claude';
      const resp = await fetchImpl('https://api.anthropic.com/v1/messages', {
        method: 'POST', signal: AbortSignal.timeout(20000),
        headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 900, messages: [{ role: 'user', content: prompt }] }),
      });
      txt = ((await resp.json()) as { content?: { text: string }[] }).content?.[0]?.text ?? '';
    } else {
      fonte = 'groq';
      const resp = await fetchImpl('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST', signal: AbortSignal.timeout(20000),
        headers: { 'content-type': 'application/json', authorization: `Bearer ${env.GROQ_API_KEY}` },
        body: JSON.stringify({ model: 'llama-3.3-70b-versatile', temperature: 0.3, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: prompt }] }),
      });
      txt = ((await resp.json()) as { choices?: { message: { content: string } }[] }).choices?.[0]?.message.content ?? '';
    }
    const p = (JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1)) as { paragrafos?: unknown }).paragrafos;
    if (Array.isArray(p) && p.length && p.every((x) => typeof x === 'string')) return { ...r, texto: p as string[], fonteTexto: fonte };
  } catch { /* cai para o texto das regras */ }
  return r;
}

/** Gera e grava o relatório fechado de um mês, atualizando o índice. */
export async function fecharMes(loja: Loja, mes: string, agora: number, env: { GROQ_API_KEY?: string; ANTHROPIC_API_KEY?: string }, fetchImpl?: typeof fetch) {
  const rel = await textoComIA(await montarRelatorio(loja, mes, agora), env, fetchImpl);
  await loja.gravar(`relatorios/${mes}`, rel);
  const indice = (await loja.ler<string[]>('relatorios/indice')) ?? [];
  await loja.gravar('relatorios/indice', [...new Set([...indice, mes])].sort());
  return rel;
}
