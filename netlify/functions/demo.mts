import type { Config, Context } from '@netlify/functions';
import { lojaBlobs } from '../lib/loja.mts';

type Caos = { servico: string; ate: number; modo: 'erro' | 'lento' };
const SERVICOS = ['catalogo', 'estoque', 'pagamentos', 'checkout'];
const DEPENDE: Record<string, string[]> = { checkout: ['estoque', 'pagamentos'] };

// Serviços de um e-commerce fictício, para demonstrar incidentes de verdade sem depender de terceiros.
// POST /api/demo/caos  (Authorization: Bearer $RADAR_ADMIN) {"servico":"pagamentos","minutos":12,"modo":"erro"}
export default async (req: Request, ctx: Context) => {
  const servico = ctx.params.servico;
  const loja = lojaBlobs();
  if (servico === 'caos') {
    if (!process.env.RADAR_ADMIN || req.headers.get('authorization') !== `Bearer ${process.env.RADAR_ADMIN}`) return new Response('proibido', { status: 403 });
    const b = (await req.json().catch(() => ({}))) as Partial<Caos> & { minutos?: number };
    if (!b.servico || !SERVICOS.includes(b.servico)) return new Response('serviço inválido', { status: 400 });
    const caos: Caos = { servico: b.servico, ate: Date.now() + Math.min(60, b.minutos ?? 12) * 60e3, modo: b.modo === 'lento' ? 'lento' : 'erro' };
    await loja.gravar('caos', caos);
    return Response.json({ ok: true, caos });
  }
  if (!SERVICOS.includes(servico)) return new Response('não encontrado', { status: 404 });
  const caos = await loja.ler<Caos>('caos');
  const ativo = caos && caos.ate > Date.now() ? caos : null;
  const afetado = ativo && (ativo.servico === servico || DEPENDE[servico]?.includes(ativo.servico));
  if (afetado && ativo!.modo === 'erro') return Response.json({ servico, erro: 'falha simulada' }, { status: ativo!.servico === servico ? 500 : 503 });
  if (afetado && ativo!.modo === 'lento') await new Promise((r) => setTimeout(r, 3500));
  else await new Promise((r) => setTimeout(r, 20 + Math.random() * 60));
  return Response.json({ servico, ok: true, versao: '1.4.2', t: Date.now() }, { headers: { 'cache-control': 'no-store' } });
};

export const config: Config = { path: '/api/demo/:servico', method: ['GET', 'POST'] };
