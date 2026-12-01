// Tema do mês: além dos serviços fixos, cada mês o Radar acompanha um grupo diferente de APIs importantes.
// A rotação segue o calendário (fuso de Brasília) e recomeça a cada 6 meses. Para mudar, basta editar TEMAS.
import { ALVOS, statuspage, temCampo } from './alvos';
import type { Alvo } from './tipos';

export type Tema = { id: string; nome: string; porque: string; alvos: Omit<Alvo, 'cidade' | 'lon' | 'lat'>[] };

// Posições ilustrativas no mapa reservadas para os serviços do tema (cidades sem outros serviços).
const VAGAS = [
  { cidade: 'São Luís', lon: -44.3, lat: -2.53 },
  { cidade: 'Teresina', lon: -42.8, lat: -5.09 },
  { cidade: 'Palmas', lon: -48.3, lat: -10.2 },
  { cidade: 'Vitória', lon: -40.3, lat: -20.3 },
  { cidade: 'Porto Velho', lon: -63.9, lat: -8.76 },
];

const sp = (id: string, nome: string, host: string, grupo: Alvo['grupo'] = 'dev') => ({ id, nome, descricao: host, grupo, url: `https://${host}/api/v2/status.json`, validar: statuspage });

export const TEMAS: Tema[] = [
  {
    id: 'pagamentos', nome: 'Pagamentos e e-commerce', porque: 'fim de ano é o pico de vendas: uma queda de gateway vira carrinho abandonado',
    alvos: [sp('t-mercadopago', 'Mercado Pago', 'status.mercadopago.com'), sp('t-pagarme', 'Pagar.me', 'status.pagar.me'), sp('t-shopify', 'Shopify', 'www.shopifystatus.com')],
  },
  {
    id: 'nuvem', nome: 'Nuvem e hospedagem', porque: 'quando a infraestrutura cai, todos os sites em cima dela caem juntos',
    alvos: [sp('t-cloudflare', 'Cloudflare', 'www.cloudflarestatus.com'), sp('t-vercel', 'Vercel', 'www.vercel-status.com'), sp('t-netlify', 'Netlify', 'www.netlifystatus.com'), sp('t-supabase', 'Supabase', 'status.supabase.com'), sp('t-digitalocean', 'DigitalOcean', 'status.digitalocean.com')],
  },
  {
    id: 'governo', nome: 'Governo e dados abertos', porque: 'sistemas públicos alimentam pesquisas, jornalismo e integrações de empresas',
    alvos: [
      { id: 't-camara', nome: 'Câmara · Dados Abertos', descricao: 'dadosabertos.camara.leg.br', grupo: 'brasil', url: 'https://dadosabertos.camara.leg.br/api/v2/deputados?itens=1', validar: (c) => { try { return JSON.parse(c)?.dados?.length ? null : 'resposta sem deputados'; } catch { return 'resposta não é JSON válido'; } } },
      { id: 't-senado', nome: 'Senado · Dados Abertos', descricao: 'legis.senado.leg.br', grupo: 'brasil', url: 'https://legis.senado.leg.br/dadosabertos/senador/lista/atual.json', validar: (c) => (c.includes('ListaParlamentarEmExercicio') ? null : 'resposta sem a lista de senadores') },
      { id: 't-ipea', nome: 'Ipeadata', descricao: 'ipeadata.gov.br', grupo: 'brasil', url: "https://www.ipeadata.gov.br/api/odata4/Metadados('BM12_TJOVER12')", validar: (c) => { try { return JSON.parse(c)?.value?.length ? null : 'resposta sem metadados'; } catch { return 'resposta não é JSON válido'; } } },
      { id: 't-sidra', nome: 'IBGE · SIDRA', descricao: 'apisidra.ibge.gov.br', grupo: 'brasil', url: 'https://apisidra.ibge.gov.br/values/t/1419/n1/all/v/63/p/last%201', validar: temCampo('NC') },
    ],
  },
  {
    id: 'ia', nome: 'IA generativa', porque: 'cada vez mais produtos dependem de um provedor de modelo de linguagem',
    alvos: [sp('t-claude', 'Claude (Anthropic)', 'status.claude.com'), sp('t-openai', 'OpenAI', 'status.openai.com'), sp('t-groq', 'Groq', 'groqstatus.com'), sp('t-cohere', 'Cohere', 'status.cohere.com')],
  },
  {
    id: 'comunicacao', nome: 'Comunicação e atendimento', porque: 'é por esses canais que o cliente fala com a empresa, e o suporte sente primeiro',
    alvos: [
      sp('t-discord', 'Discord', 'discordstatus.com'), sp('t-zoom', 'Zoom', 'www.zoomstatus.com'), sp('t-twilio', 'Twilio', 'status.twilio.com'),
      { id: 't-slack', nome: 'Slack', descricao: 'slack-status.com', grupo: 'dev', url: 'https://slack-status.com/api/v2.0.0/current', validar: (c) => { try { const s = JSON.parse(c)?.status; return s === 'ok' ? null : `a própria página de status informa: ${s ?? 'sem status'}`; } catch { return 'resposta não é JSON válido'; } } },
    ],
  },
  {
    id: 'devtools', nome: 'Ferramentas de dev', porque: 'build, deploy e observabilidade param quando essas ferramentas param',
    alvos: [sp('t-docker', 'Docker Hub', 'www.dockerstatus.com'), sp('t-bitbucket', 'Bitbucket', 'bitbucket.status.atlassian.com'), sp('t-sentry', 'Sentry', 'status.sentry.io'), sp('t-postman', 'Postman', 'status.postman.com'), sp('t-npm-status', 'npm (status)', 'status.npmjs.org')],
  },
];

/** "AAAA-MM" no fuso de Brasília. */
export const chaveMes = (t: number) => new Date(t - 3 * 3600e3).toISOString().slice(0, 7);

/** Início e fim (exclusivo) de um mês "AAAA-MM", em ms, no fuso de Brasília. */
export function limitesMes(mes: string) {
  const [a, m] = mes.split('-').map(Number);
  return { inicio: Date.UTC(a, m - 1, 1, 3), fim: Date.UTC(a, m, 1, 3) };
}

export const mesAnterior = (mes: string) => chaveMes(limitesMes(mes).inicio - 3600e3);

const ANCORA = 2026 * 12 + 11; // dezembro de 2026 = primeiro tema da lista
export function temaDoMes(mes: string): Tema {
  const [a, m] = mes.split('-').map(Number);
  const i = (((a * 12 + m - 1 - ANCORA) % TEMAS.length) + TEMAS.length) % TEMAS.length;
  return TEMAS[i];
}

/** Serviços do tema de um mês, já posicionados no mapa. */
export function alvosDoTema(mes: string): Alvo[] {
  const tema = temaDoMes(mes);
  return tema.alvos.map((a, i) => ({ ...VAGAS[i % VAGAS.length], ...a, descricao: `Tema do mês · ${a.descricao}`, tema: tema.nome }));
}

export const NOME_MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const nomeMes = (mes: string) => { const [a, m] = mes.split('-').map(Number); return `${NOME_MES[m - 1]} de ${a}`; };

/** Todos os serviços monitorados num instante: os fixos e os do tema do mês. */
export const alvosAtivos = (t: number): Alvo[] => [...ALVOS, ...alvosDoTema(chaveMes(t))];
