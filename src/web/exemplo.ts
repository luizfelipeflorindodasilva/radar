// Dados de exemplo só para o desenvolvimento local (npm run dev sem as funções do Netlify). Nunca vão para produção.
import { ALVOS } from '../core/alvos';
import type { Retrato } from './dados';

export function retratoExemplo(): Retrato {
  const agora = Date.now();
  const alvos = ALVOS.map((a, i) => {
    const base = 60 + ((i * 37) % 300);
    return {
      id: a.id, nome: a.nome, descricao: a.descricao, grupo: a.grupo, host: a.url.startsWith('http') ? new URL(a.url).hostname : 'localhost', cidade: a.cidade, lon: a.lon, lat: a.lat, dependeDe: a.dependeDe ?? [],
      status: 'ok' as const, latenciaMs: base, codigo: 200,
      ultimas: Array.from({ length: 36 }, (_, k) => Math.round(base * (0.7 + 0.6 * Math.abs(Math.sin(k * 0.7 + i))))),
      uptime24h: 100 - (i % 4) * 0.35, uptime7d: 100 - (i % 5) * 0.21, mediaMs24h: base,
      dias: Array.from({ length: 90 }, (_, k) => ({ d: String(k), pct: k < 80 ? null : 100 - ((k + i) % 7 === 0 ? 1.4 : 0) })),
      checagens: 120,
    };
  });
  return { geradoEm: agora, ultimaRodada: agora - 60e3, origemFalhou: false, resumo: { disponibilidade24h: 99.74, foraAgora: 0, monitorados: alvos.length }, alvos, incidentes: [] };
}
