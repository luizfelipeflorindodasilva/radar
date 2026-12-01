import type { Config } from '@netlify/functions';
import { fecharMes } from '../../src/core/relatorio';
import { chaveMes, mesAnterior } from '../../src/core/temporadas';
import { ambiente, lojaBlobs } from '../lib/loja.mts';

// Todo dia 1º, à 01:00 de Brasília (04:00 UTC): fecha o relatório do mês que acabou.
// O tema de APIs do novo mês entra sozinho pela rotação do calendário (src/core/temporadas.ts).
export default async () => {
  const mes = mesAnterior(chaveMes(Date.now()));
  const rel = await fecharMes(lojaBlobs(), mes, Date.now(), ambiente());
  console.log('relatório fechado', mes, JSON.stringify(rel.resumo));
};

export const config: Config = { schedule: '0 4 1 * *' };
