import type { Config } from '@netlify/functions';
import { fecharMes, montarRelatorio, type Relatorio } from '../../src/core/relatorio';
import { chaveMes, nomeMes, temaDoMes } from '../../src/core/temporadas';
import { ambiente, lojaBlobs } from '../lib/loja.mts';

const MES = /^\d{4}-(0[1-9]|1[0-2])$/;
const CORS = { 'access-control-allow-origin': '*' };

// GET  /api/relatorio             → relatórios fechados + mês atual e seu tema
// GET  /api/relatorio?mes=AAAA-MM → relatório fechado, ou parcial (calculado na hora) para o mês atual
// POST /api/relatorio?mes=AAAA-MM  (Authorization: Bearer $RADAR_ADMIN) → (re)gera e grava um mês encerrado
export default async (req: Request) => {
  const loja = lojaBlobs();
  const mes = new URL(req.url).searchParams.get('mes');
  const atual = chaveMes(Date.now());

  if (req.method === 'POST') {
    if (!process.env.RADAR_ADMIN || req.headers.get('authorization') !== `Bearer ${process.env.RADAR_ADMIN}`) return new Response('proibido', { status: 403 });
    if (!mes || !MES.test(mes) || mes >= atual) return new Response('mês inválido (só meses já encerrados)', { status: 400 });
    return Response.json(await fecharMes(loja, mes, Date.now(), ambiente()));
  }

  if (!mes) {
    const t = temaDoMes(atual);
    const fechados = ((await loja.ler<string[]>('relatorios/indice')) ?? []).map((m) => ({ mes: m, titulo: nomeMes(m) }));
    return Response.json(
      { fechados, atual: { mes: atual, titulo: nomeMes(atual) }, temaAtual: { nome: t.nome, porque: t.porque, servicos: t.alvos.map((a) => a.nome) } },
      { headers: { ...CORS, 'cache-control': 'public, max-age=300' } },
    );
  }
  if (!MES.test(mes)) return new Response('mês inválido', { status: 400 });
  const salvo = await loja.ler<Relatorio>(`relatorios/${mes}`);
  if (salvo) return Response.json(salvo, { headers: { ...CORS, 'cache-control': 'public, max-age=3600' } });
  if (mes !== atual) return new Response('relatório não encontrado', { status: 404 });
  return Response.json(await montarRelatorio(loja, mes, Date.now()), { headers: { ...CORS, 'cache-control': 'public, max-age=300' } });
};

export const config: Config = { path: '/api/relatorio', method: ['GET', 'POST'] };
