import { urlPtax, USER_AGENT } from './alvos';
import { analisar } from './analise';
import { avaliar, barrasDias, disponibilidade, falhaDaOrigem, mediaMs, somarDia, transicionar } from './regras';
import { alvosAtivos } from './temporadas';
import type { Alvo, Checagem, Dia, EstadoAlvo, Incidente, Resposta, Status } from './tipos';

/** Armazenamento mínimo (Netlify Blobs em produção, Map nos testes). */
export interface Loja {
  ler<T>(chave: string): Promise<T | null>;
  gravar(chave: string, valor: unknown): Promise<void>;
}

export type Ambiente = { baseUrl: string; GROQ_API_KEY?: string; ANTHROPIC_API_KEY?: string; agora?: () => number; fetchImpl?: typeof fetch };

type EstadoGeral = { ultimaRodada: number; origemFalhou: boolean; alvos: Record<string, EstadoAlvo> };
const MAX_CHECAGENS = 600; // ~2 dias a cada 5 min
const MAX_INCIDENTES = 150; // guarda o mês inteiro para o relatório mensal

export function urlDe(alvo: Alvo, baseUrl: string, agora: number) {
  if (alvo.url === 'ptax') return urlPtax(new Date(agora));
  return alvo.url.startsWith('/') ? baseUrl.replace(/\/$/, '') + alvo.url : alvo.url;
}

export async function medir(url: string, fetchImpl: typeof fetch = fetch, timeoutMs = 10000): Promise<Resposta> {
  const t0 = performance.now();
  try {
    const pedir = (u: string) => fetchImpl(u, { headers: { 'user-agent': USER_AGENT, accept: 'application/json,text/html', 'cache-control': 'no-cache' }, cache: 'no-store', signal: AbortSignal.timeout(timeoutMs), redirect: 'follow' });
    let r = await pedir(url);
    // 304 sem corpo não permite validar o conteúdo: pede de novo, sem cache intermediário
    if (r.status === 304) r = await pedir(url + (url.includes('?') ? '&' : '?') + '_radar=' + Date.now());
    const corpo = (await r.text()).slice(0, 500_000); // só para validar; não é guardado
    return { codigo: r.status, ms: performance.now() - t0, corpo };
  } catch (e) {
    const nome = (e as Error)?.name;
    return { codigo: null, ms: performance.now() - t0, corpo: '', erro: nome === 'TimeoutError' || nome === 'AbortError' ? 'timeout de 10 s' : 'erro de rede ou DNS' };
  }
}

const dominio = (u: string) => { try { return new URL(u).hostname.split('.').slice(-2).join('.'); } catch { return u; } };

/** Uma rodada completa: checa todos os alvos, atualiza histórico, abre/fecha incidentes e analisa. */
export async function executarRodada(loja: Loja, amb: Ambiente) {
  const agora = (amb.agora ?? Date.now)();
  const fetchImpl = amb.fetchImpl ?? fetch;
  const estado = (await loja.ler<EstadoGeral>('estado')) ?? { ultimaRodada: 0, origemFalhou: false, alvos: {} };
  const incidentes = (await loja.ler<Incidente[]>('incidentes')) ?? [];

  const ALVOS = alvosAtivos(agora);
  const resultados = await Promise.all(
    ALVOS.map(async (alvo) => ({ alvo, c: avaliar(alvo, await medir(urlDe(alvo, amb.baseUrl, agora), fetchImpl), agora) })),
  );
  const externos = resultados.filter((r) => r.alvo.grupo !== 'demo');
  const origemFalhou = falhaDaOrigem(externos.map((r) => r.c));

  for (const { alvo, c } of resultados) {
    const hist = (await loja.ler<Checagem[]>(`checagens/${alvo.id}`)) ?? [];
    hist.push(c);
    await loja.gravar(`checagens/${alvo.id}`, hist.slice(-MAX_CHECAGENS));
    const dias = (await loja.ler<Record<string, Dia>>(`dias/${alvo.id}`)) ?? {};
    await loja.gravar(`dias/${alvo.id}`, somarDia(dias, c));
    if (origemFalhou && alvo.grupo !== 'demo') continue; // não acusa as APIs quando o problema é nosso

    const tr = transicionar(estado.alvos[alvo.id], c);
    const prev = estado.alvos[alvo.id];
    if (tr.confirmar) {
      const falhas = hist.slice(-2);
      const deps = (alvo.dependeDe ?? []).filter((d) => resultados.find((r) => r.alvo.id === d && !r.c.ok)).map((d) => ALVOS.find((a) => a.id === d)!.nome);
      const mesmos = resultados.filter((r) => r.alvo.id !== alvo.id && !r.c.ok && r.alvo.grupo !== 'demo' && dominio(urlDe(r.alvo, amb.baseUrl, agora)) === dominio(urlDe(alvo, amb.baseUrl, agora))).map((r) => r.alvo.nome);
      const laudo = await analisar({ alvo, falhas, historico: hist.slice(-14, -2), dependenciasFora: deps, outrosForaMesmoProvedor: mesmos }, amb, fetchImpl);
      const inc: Incidente = {
        id: `${alvo.id}-${agora}`,
        alvo: alvo.id,
        inicio: falhas[0].t,
        eventos: [
          { t: falhas[0].t, tipo: 'detectado', texto: `1ª falha: ${falhas[0].motivo ?? 'erro'}` },
          { t: agora, tipo: 'confirmado', texto: '2ª falha seguida: incidente aberto' },
          { t: agora, tipo: 'analise', texto: laudo.causa },
        ],
        laudo,
      };
      incidentes.unshift(inc);
      tr.estado.incidenteAberto = inc.id;
    } else if (tr.fechar && prev?.incidenteAberto) {
      const inc = incidentes.find((i) => i.id === prev.incidenteAberto);
      if (inc && !inc.fim) {
        inc.fim = agora;
        inc.eventos.push({ t: agora, tipo: 'recuperado', texto: `Serviço voltou a responder (${c.ms} ms)` });
      }
    }
    estado.alvos[alvo.id] = tr.estado;
  }
  // serviço que saiu da rotação mensal com incidente aberto: encerra o acompanhamento
  for (const inc of incidentes) {
    if (!inc.fim && !ALVOS.some((a) => a.id === inc.alvo)) {
      inc.fim = agora;
      inc.eventos.push({ t: agora, tipo: 'recuperado', texto: 'Tema do mês encerrado: o serviço saiu do monitoramento' });
      delete estado.alvos[inc.alvo];
    }
  }
  estado.ultimaRodada = agora;
  estado.origemFalhou = origemFalhou;
  await loja.gravar('estado', estado);
  await loja.gravar('incidentes', incidentes.slice(0, MAX_INCIDENTES));
  return { agora, origemFalhou, falhas: resultados.filter((r) => !r.c.ok).map((r) => r.alvo.id) };
}

export type AlvoPublico = {
  id: string; nome: string; descricao: string; grupo: Alvo['grupo']; host: string; cidade: string; lon: number; lat: number; dependeDe: string[]; tema?: string;
  status: Status; latenciaMs: number | null; codigo: number | null; motivo?: string;
  ultimas: (number | null)[]; uptime24h: number | null; uptime7d: number | null; mediaMs24h: number | null;
  dias: { d: string; pct: number | null }[]; checagens: number;
};

/** Monta o retrato público (o que o front consome). */
export async function retrato(loja: Loja, amb: Ambiente) {
  const agora = (amb.agora ?? Date.now)();
  const estado = (await loja.ler<EstadoGeral>('estado')) ?? { ultimaRodada: 0, origemFalhou: false, alvos: {} };
  const incidentes = (await loja.ler<Incidente[]>('incidentes')) ?? [];
  const alvos: AlvoPublico[] = [];
  for (const a of alvosAtivos(agora)) {
    const hist = (await loja.ler<Checagem[]>(`checagens/${a.id}`)) ?? [];
    const dias = (await loja.ler<Record<string, Dia>>(`dias/${a.id}`)) ?? {};
    const ult = hist[hist.length - 1];
    const ultimas24 = hist.filter((c) => c.t >= agora - 864e5);
    alvos.push({
      id: a.id, nome: a.nome, descricao: a.descricao, grupo: a.grupo, host: new URL(urlDe(a, amb.baseUrl, agora)).hostname,
      cidade: a.cidade, lon: a.lon, lat: a.lat, dependeDe: a.dependeDe ?? [], tema: a.tema,
      status: estado.alvos[a.id]?.status ?? (ult ? (ult.ok ? 'ok' : 'degradado') : 'sem-dados'),
      latenciaMs: ult?.ms ?? null, codigo: ult?.codigo ?? null, motivo: ult && !ult.ok ? ult.motivo : undefined,
      ultimas: hist.slice(-36).map((c) => (c.ok ? c.ms : null)),
      uptime24h: disponibilidade(hist, agora - 864e5), uptime7d: disponibilidade(hist, agora - 7 * 864e5), mediaMs24h: mediaMs(ultimas24),
      dias: barrasDias(dias, agora), checagens: hist.length,
    });
  }
  const reais = alvos.filter((a) => a.grupo !== 'demo' && a.uptime24h !== null);
  const geral = reais.length ? Math.round((reais.reduce((s, a) => s + (a.uptime24h ?? 0), 0) / reais.length) * 100) / 100 : null;
  return {
    geradoEm: agora, ultimaRodada: estado.ultimaRodada, origemFalhou: estado.origemFalhou,
    resumo: { disponibilidade24h: geral, foraAgora: alvos.filter((a) => a.status === 'fora').length, monitorados: alvos.length },
    alvos, incidentes: incidentes.slice(0, 12),
  };
}
