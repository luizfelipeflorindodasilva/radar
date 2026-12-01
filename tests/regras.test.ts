import { describe, expect, it } from 'vitest';
import { ALVOS, metaStatus } from '../src/core/alvos';
import { analisarPorRegras } from '../src/core/analise';
import { executarRodada, medir, retrato, type Loja } from '../src/core/checador';
import { avaliar, barrasDias, disponibilidade, falhaDaOrigem, somarDia, transicionar } from '../src/core/regras';
import type { Checagem } from '../src/core/tipos';

const viacep = ALVOS.find((a) => a.id === 'viacep')!;
const ok = (t: number, ms = 100): Checagem => ({ t, ok: true, lento: false, ms, codigo: 200 });
const falha = (t: number, codigo: number | null = 500): Checagem => ({ t, ok: false, lento: false, ms: 50, codigo, motivo: codigo ? `HTTP ${codigo}` : 'timeout de 10 s' });

describe('avaliar', () => {
  it('aceita 200 com o campo esperado', () => {
    expect(avaliar(viacep, { codigo: 200, ms: 120, corpo: '{"logradouro":"Praça da Sé"}' }, 1).ok).toBe(true);
  });
  it('reprova 200 com conteúdo errado (contrato quebrado)', () => {
    const c = avaliar(viacep, { codigo: 200, ms: 120, corpo: '{"erro":true}' }, 1);
    expect(c.ok).toBe(false);
    expect(c.motivo).toContain('logradouro');
  });
  it('reprova 5xx e sem resposta', () => {
    expect(avaliar(viacep, { codigo: 503, ms: 10, corpo: '' }, 1).motivo).toBe('HTTP 503');
    expect(avaliar(viacep, { codigo: null, ms: 10000, corpo: '', erro: 'timeout de 10 s' }, 1).motivo).toContain('timeout');
  });
  it('marca lentidão acima de 3 s sem reprovar', () => {
    const c = avaliar(viacep, { codigo: 200, ms: 3500, corpo: '{"logradouro":"x"}' }, 1);
    expect(c.ok).toBe(true);
    expect(c.lento).toBe(true);
  });
});

describe('transicionar (regra das 2 falhas)', () => {
  it('1 falha = degradado, sem incidente; 2 falhas = fora e confirma', () => {
    const a = transicionar(undefined, falha(1));
    expect(a.estado.status).toBe('degradado');
    expect(a.confirmar).toBe(false);
    const b = transicionar(a.estado, falha(2));
    expect(b.estado.status).toBe('fora');
    expect(b.confirmar).toBe(true);
    const c = transicionar(b.estado, falha(3));
    expect(c.confirmar).toBe(false); // não reabre
  });
  it('fecha o incidente no primeiro sucesso depois de 2+ falhas', () => {
    const fora = { falhasSeguidas: 3, status: 'fora' as const, incidenteAberto: 'x' };
    const r = transicionar(fora, ok(4));
    expect(r.fechar).toBe(true);
    expect(r.estado.status).toBe('ok');
  });
  it('uma falha isolada não fecha nada', () => {
    expect(transicionar({ falhasSeguidas: 1, status: 'degradado' }, ok(2)).fechar).toBe(false);
  });
});

describe('falhaDaOrigem', () => {
  it('detecta quando quase tudo cai junto', () => {
    expect(falhaDaOrigem([falha(1), falha(1), falha(1), falha(1), ok(1)])).toBe(true);
    expect(falhaDaOrigem([falha(1), ok(1), ok(1), ok(1), ok(1)])).toBe(false);
  });
});

describe('disponibilidade e barras', () => {
  it('calcula a porcentagem na janela', () => {
    expect(disponibilidade([ok(10), ok(20), falha(30), ok(40)], 0)).toBe(75);
    expect(disponibilidade([ok(10)], 100)).toBeNull();
  });
  it('acumula por dia e devolve 90 barras com dias sem dados', () => {
    const agora = Date.UTC(2026, 11, 1, 15);
    let dias = {};
    dias = somarDia(dias, ok(agora));
    dias = somarDia(dias, falha(agora));
    const b = barrasDias(dias, agora);
    expect(b).toHaveLength(90);
    expect(b[89].pct).toBe(50);
    expect(b[0].pct).toBeNull();
  });
});

describe('analisarPorRegras', () => {
  const base = { alvo: viacep, historico: [ok(0, 120), ok(1, 140)], dependenciasFora: [], outrosForaMesmoProvedor: [] };
  it('explica erro 5xx', () => {
    const l = analisarPorRegras({ ...base, falhas: [falha(1e12, 500), falha(1e12 + 3e5, 500)] });
    expect(l.causa).toMatch(/Erro interno/);
    expect(l.evidencias[0]).toMatch(/2 checagens/);
    expect(l.comunicado).toMatch(/ViaCEP/);
  });
  it('aponta cascata quando a dependência caiu', () => {
    const l = analisarPorRegras({ ...base, falhas: [falha(1), falha(2)], dependenciasFora: ['Pagamentos'] });
    expect(l.causa).toMatch(/cascata/);
    expect(l.confianca).toBe('alta');
  });
  it('reconhece incidente oficial do provedor', () => {
    const f = (n: number) => ({ ...falha(n), codigo: 200, motivo: 'a própria página de status informa: Cloud API (Partial Outage)' });
    expect(analisarPorRegras({ ...base, falhas: [f(1), f(2)] }).causa).toMatch(/reconhecido pelo próprio provedor/);
  });
  it('explica timeout e limite de requisições', () => {
    expect(analisarPorRegras({ ...base, falhas: [falha(1, null), falha(2, null)] }).causa).toMatch(/Tempo esgotado/);
    expect(analisarPorRegras({ ...base, falhas: [falha(1, 429), falha(2, 429)] }).causa).toMatch(/429/);
  });
});

describe('rodada completa (com loja em memória e fetch falso)', () => {
  const memoria = (): Loja => { const m = new Map<string, string>(); return { ler: async (k) => (m.has(k) ? JSON.parse(m.get(k)!) : null), gravar: async (k, v) => { m.set(k, JSON.stringify(v)); } }; };
  const corpoOk = JSON.stringify({ logradouro: 'x', city: 'x', cnpj: 'x', date: 'x', name: 'x', sigla: 'x', valor: 'x', ldhName: 'x', servico: 'x', status: { indicator: 'none' }, value: [1] });
  const fetchFalso = (cair: string[]) => (async (url: string) => {
    const u = String(url);
    if (cair.some((c) => u.includes(c))) return new Response('erro', { status: 500 });
    if (u.includes('metastatus')) return new Response(JSON.stringify([{ id: 'whatsapp-business-api', services: [{ name: 'Cloud API', status: 'No known issues' }] }]), { status: 200 });
    return new Response(u.includes('pomar') ? '<html>'.padEnd(100, 'x') : corpoOk, { status: 200 });
  }) as unknown as typeof fetch;

  it('abre incidente na 2ª falha, analisa e fecha na recuperação', async () => {
    const loja = memoria();
    let t = Date.UTC(2026, 11, 1, 12);
    const amb = (cair: string[]) => ({ baseUrl: 'https://radar.test', agora: () => t, fetchImpl: fetchFalso(cair) });
    await executarRodada(loja, amb([]));
    t += 3e5; await executarRodada(loja, amb(['/demo/pagamentos']));
    let r = await retrato(loja, { baseUrl: 'https://radar.test', agora: () => t });
    expect(r.incidentes).toHaveLength(0);
    expect(r.alvos.find((a) => a.id === 'demo-pagamentos')!.status).toBe('degradado');
    t += 3e5; await executarRodada(loja, amb(['/demo/pagamentos']));
    r = await retrato(loja, { baseUrl: 'https://radar.test', agora: () => t });
    expect(r.incidentes).toHaveLength(1);
    expect(r.incidentes[0].laudo?.fonte).toBe('regras');
    expect(r.alvos.find((a) => a.id === 'demo-pagamentos')!.status).toBe('fora');
    t += 3e5; await executarRodada(loja, amb([]));
    r = await retrato(loja, { baseUrl: 'https://radar.test', agora: () => t });
    expect(r.incidentes[0].fim).toBe(t);
    expect(r.incidentes[0].eventos.map((e) => e.tipo)).toEqual(['detectado', 'confirmado', 'analise', 'recuperado']);
    expect(r.resumo.disponibilidade24h).toBe(100);
  });

  it('não acusa as APIs quando a falha é da origem', async () => {
    const loja = memoria();
    let t = Date.UTC(2026, 11, 1, 12);
    const tudo = ['viacep', 'brasilapi', 'ibge', 'bcb', 'registro', 'github', 'npm', 'python', 'pomar'];
    await executarRodada(loja, { baseUrl: 'https://radar.test', agora: () => t, fetchImpl: fetchFalso(tudo) });
    t += 3e5;
    const r1 = await executarRodada(loja, { baseUrl: 'https://radar.test', agora: () => t, fetchImpl: fetchFalso(tudo) });
    expect(r1.origemFalhou).toBe(true);
    const r = await retrato(loja, { baseUrl: 'https://radar.test', agora: () => t });
    expect(r.incidentes).toHaveLength(0);
  });
});

describe('Meta Status (WhatsApp Business)', () => {
  const org = (status: string) => JSON.stringify([{ id: 'whatsapp-business-api', services: [{ name: 'Cloud API', status }] }]);
  it('ok quando não há problemas conhecidos', () => expect(metaStatus('whatsapp-business-api')(org('No known issues'))).toBeNull());
  it('falha citando o serviço afetado', () => expect(metaStatus('whatsapp-business-api')(org('Partial Outage'))).toContain('Cloud API (Partial Outage)'));
  it('falha se a organização sumir', () => expect(metaStatus('whatsapp-business-api')('[]')).toContain('não encontrada'));
});

describe('medir', () => {
  it('repete a requisição quando recebe 304 sem corpo', async () => {
    const urls: string[] = [];
    const f = (async (u: string) => { urls.push(String(u)); return urls.length === 1 ? new Response(null, { status: 304 }) : new Response('{"valor":"1"}', { status: 200 }); }) as unknown as typeof fetch;
    const r = await medir('https://x.test/a?b=1', f);
    expect(r.codigo).toBe(200);
    expect(urls[1]).toMatch(/&_radar=\d+/);
  });
});

describe('tema do mês e relatório mensal', async () => {
  const { temaDoMes, alvosAtivos, mesAnterior, limitesMes } = await import('../src/core/temporadas');
  const { montarRelatorio, fecharMes } = await import('../src/core/relatorio');
  const memoria = (): Loja => { const m = new Map<string, string>(); return { ler: async (k) => (m.has(k) ? JSON.parse(m.get(k)!) : null), gravar: async (k, v) => { m.set(k, JSON.stringify(v)); } }; };

  it('roda os temas pelo calendário e recomeça a cada 6 meses', () => {
    expect(temaDoMes('2026-12').id).toBe('pagamentos');
    expect(temaDoMes('2027-01').id).toBe('nuvem');
    expect(temaDoMes('2027-06').id).toBe(temaDoMes('2026-12').id);
    expect(temaDoMes('2026-11').id).toBe('devtools');
    expect(mesAnterior('2027-01')).toBe('2026-12');
    expect(limitesMes('2026-12').inicio).toBe(Date.UTC(2026, 11, 1, 3));
  });

  it('inclui os serviços do tema só no mês dele', () => {
    const dez = alvosAtivos(Date.UTC(2026, 11, 15)).map((a) => a.id);
    const jan = alvosAtivos(Date.UTC(2027, 0, 15)).map((a) => a.id);
    expect(dez).toContain('t-mercadopago');
    expect(jan).not.toContain('t-mercadopago');
    expect(jan).toContain('t-cloudflare');
    expect(new Set(dez).size).toBe(dez.length);
  });

  it('consolida disponibilidade, incidentes e texto do mês', async () => {
    const loja = memoria();
    await loja.gravar('dias/viacep', { '2026-12-01': { ok: 288, total: 288, msSoma: 288 * 100 }, '2026-12-02': { ok: 276, total: 288, msSoma: 288 * 120 }, '2026-11-30': { ok: 0, total: 10, msSoma: 0 } });
    await loja.gravar('dias/t-pagarme', { '2026-12-01': { ok: 288, total: 288, msSoma: 288 * 300 } });
    await loja.gravar('dias/demo-pagamentos', { '2026-12-01': { ok: 100, total: 288, msSoma: 0 } });
    const t0 = Date.UTC(2026, 11, 2, 15);
    await loja.gravar('incidentes', [
      { id: 'a', alvo: 'viacep', inicio: t0, fim: t0 + 50 * 60e3, eventos: [], laudo: { causa: 'HTTP 503' } },
      { id: 'b', alvo: 'demo-pagamentos', inicio: t0, fim: t0 + 6e5, eventos: [] },
    ]);
    const r = await montarRelatorio(loja, '2026-12', Date.UTC(2027, 0, 1, 4));
    expect(r.parcial).toBe(false);
    expect(r.servicos.map((s) => s.id)).toEqual(['viacep', 't-pagarme']); // demo fica de fora
    expect(r.servicos[0].disponibilidade).toBe(97.92);
    expect(r.servicos[0].piorDia).toEqual({ d: '2026-12-02', pct: 95.83 });
    expect(r.incidentes).toHaveLength(1);
    expect(r.resumo.mttrMin).toBe(50);
    expect(r.texto.join(' ')).toContain('pagamentos e e-commerce');
    expect(r.texto.join(' ')).toContain('Houve 1 incidente confirmado, em ViaCEP: 50 min');
    await fecharMes(loja, '2026-12', Date.UTC(2027, 0, 1, 4), {});
    expect(await loja.ler('relatorios/indice')).toEqual(['2026-12']);
  });
});
