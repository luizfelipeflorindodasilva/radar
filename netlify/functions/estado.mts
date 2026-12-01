import type { Config } from '@netlify/functions';
import { executarRodada, retrato } from '../../src/core/checador';
import { ambiente, lojaBlobs } from '../lib/loja.mts';

// GET /api/estado: retrato público. Se a última rodada tiver mais de 7 min (ex.: logo após o deploy), roda uma na hora.
export default async () => {
  const loja = lojaBlobs();
  const amb = ambiente();
  let r = await retrato(loja, amb);
  if (Date.now() - r.ultimaRodada > 7 * 60e3) {
    await executarRodada(loja, amb);
    r = await retrato(loja, amb);
  }
  return Response.json(r, { headers: { 'cache-control': 'public, max-age=20', 'access-control-allow-origin': '*' } });
};

export const config: Config = { path: '/api/estado' };
