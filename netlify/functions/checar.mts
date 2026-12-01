import type { Config } from '@netlify/functions';
import { executarRodada } from '../../src/core/checador';
import { ambiente, lojaBlobs } from '../lib/loja.mts';

// Rodada agendada: a cada 5 minutos (frequência educada para APIs de terceiros).
export default async () => {
  const r = await executarRodada(lojaBlobs(), ambiente());
  console.log('rodada', new Date(r.agora).toISOString(), 'falhas:', r.falhas.join(',') || 'nenhuma', r.origemFalhou ? '(origem)' : '');
};

export const config: Config = { schedule: '*/5 * * * *' };
