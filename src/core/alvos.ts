import type { Alvo } from './tipos';

export const temCampo = (campo: string) => (corpo: string) => {
  try {
    const j = JSON.parse(corpo);
    const v = Array.isArray(j) ? j[0]?.[campo] : j?.[campo];
    return v === undefined || v === null || v === '' ? `resposta sem o campo "${campo}"` : null;
  } catch {
    return 'resposta não é JSON válido';
  }
};
export const statuspage = (corpo: string) => {
  try {
    const ind = JSON.parse(corpo)?.status?.indicator;
    if (!ind) return 'resposta sem status';
    return ind === 'none' || ind === 'minor' ? null : `a própria página de status informa: ${ind}`;
  } catch {
    return 'resposta não é JSON válido';
  }
};
/** Meta Status: falha quando algum serviço da organização sai de "No known issues". */
export const metaStatus = (org: string) => (corpo: string) => {
  try {
    const o = (JSON.parse(corpo) as { id: string; services: { name: string; status: string }[] }[]).find((x) => x.id === org);
    if (!o) return `organização "${org}" não encontrada`;
    const ruins = o.services.filter((sv) => !/no known issues/i.test(sv.status));
    return ruins.length ? `a própria página de status informa: ${ruins.map((sv) => `${sv.name} (${sv.status})`).join('; ')}` : null;
  } catch {
    return 'resposta não é JSON válido';
  }
};
const naoVazio = (corpo: string) => (corpo.length > 50 ? null : 'página vazia');

/** Cotação PTAX: pede um intervalo de 10 dias para sempre ter dia útil. */
export function urlPtax(agora = new Date()) {
  const f = (d: Date) => `${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}-${d.getUTCFullYear()}`;
  const ini = new Date(agora.getTime() - 10 * 864e5);
  return `https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarPeriodo(dataInicial=@i,dataFinalCotacao=@f)?@i='${f(ini)}'&@f='${f(agora)}'&$top=1&$format=json&$select=cotacaoVenda`;
}

export const ALVOS: Alvo[] = [
  // APIs públicas brasileiras
  { id: 'viacep', nome: 'ViaCEP', descricao: 'Busca de CEP', grupo: 'brasil', url: 'https://viacep.com.br/ws/01001000/json/', cidade: 'São Paulo', lon: -46.6, lat: -23.5, validar: temCampo('logradouro') },
  { id: 'brasilapi-cep', nome: 'BrasilAPI · CEP', descricao: 'CEP v2', grupo: 'brasil', url: 'https://brasilapi.com.br/api/cep/v2/01001000', cidade: 'Curitiba', lon: -49.3, lat: -25.4, validar: temCampo('city') },
  { id: 'brasilapi-cnpj', nome: 'BrasilAPI · CNPJ', descricao: 'Consulta de CNPJ', grupo: 'brasil', url: 'https://brasilapi.com.br/api/cnpj/v1/00000000000191', cidade: 'Porto Alegre', lon: -51.2, lat: -30.0, validar: temCampo('cnpj') },
  { id: 'brasilapi-feriados', nome: 'BrasilAPI · Feriados', descricao: 'Feriados nacionais', grupo: 'brasil', url: 'https://brasilapi.com.br/api/feriados/v1/2027', cidade: 'Florianópolis', lon: -48.5, lat: -27.6, validar: temCampo('date') },
  { id: 'brasilapi-bancos', nome: 'BrasilAPI · Bancos', descricao: 'Lista de bancos', grupo: 'brasil', url: 'https://brasilapi.com.br/api/banks/v1/001', cidade: 'Belo Horizonte', lon: -43.9, lat: -19.9, validar: temCampo('name') },
  { id: 'ibge', nome: 'IBGE · Localidades', descricao: 'Estados e municípios', grupo: 'brasil', url: 'https://servicodados.ibge.gov.br/api/v1/localidades/estados/35', cidade: 'Rio de Janeiro', lon: -43.2, lat: -22.9, validar: temCampo('sigla') },
  { id: 'bcb-selic', nome: 'Banco Central · Selic', descricao: 'Série SGS 432', grupo: 'brasil', url: 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.432/dados/ultimos/1?formato=json', cidade: 'Brasília', lon: -47.9, lat: -15.8, validar: temCampo('valor') },
  { id: 'bcb-ptax', nome: 'Banco Central · PTAX', descricao: 'Cotação do dólar', grupo: 'brasil', url: 'ptax', cidade: 'Goiânia', lon: -49.3, lat: -16.7, validar: (c) => { try { return JSON.parse(c)?.value ? null : 'resposta sem cotações'; } catch { return 'resposta não é JSON válido'; } } },
  { id: 'registro-br', nome: 'Registro.br · RDAP', descricao: 'Consulta de domínio .br', grupo: 'brasil', url: 'https://rdap.registro.br/domain/registro.br', cidade: 'Campinas', lon: -47.1, lat: -22.9, validar: temCampo('ldhName') },
  // Ecossistema dev
  { id: 'github', nome: 'GitHub', descricao: 'githubstatus.com', grupo: 'dev', url: 'https://www.githubstatus.com/api/v2/status.json', cidade: 'Recife', lon: -34.9, lat: -8.05, validar: statuspage },
  { id: 'npm', nome: 'npm Registry', descricao: 'registry.npmjs.org', grupo: 'dev', url: 'https://registry.npmjs.org/-/ping', cidade: 'Fortaleza', lon: -38.5, lat: -3.7 },
  { id: 'pypi', nome: 'PyPI', descricao: 'status.python.org', grupo: 'dev', url: 'https://status.python.org/api/v2/status.json', cidade: 'Salvador', lon: -38.5, lat: -12.97, validar: statuspage },
  { id: 'whatsapp-business', nome: 'WhatsApp Business', descricao: 'Meta Status · Cloud API e conexão', grupo: 'dev', url: 'https://metastatus.com/data/orgs.json', cidade: 'Natal', lon: -35.2, lat: -5.8, validar: metaStatus('whatsapp-business-api') },
  // Projetos do autor
  { id: 'pomar-vivo', nome: 'Pomar Vivo', descricao: 'pomar-vivo.netlify.app', grupo: 'projetos', url: 'https://pomar-vivo.netlify.app/', cidade: 'Bauru', lon: -49.07, lat: -22.3, validar: naoVazio },
  // Serviços de demonstração (e-commerce fictício servido pelo próprio Radar)
  { id: 'demo-catalogo', nome: 'Catálogo', descricao: 'demo · e-commerce fictício', grupo: 'demo', url: '/api/demo/catalogo', cidade: 'Manaus', lon: -60.0, lat: -3.1, validar: temCampo('servico') },
  { id: 'demo-estoque', nome: 'Estoque', descricao: 'demo · e-commerce fictício', grupo: 'demo', url: '/api/demo/estoque', cidade: 'Belém', lon: -48.5, lat: -1.45, validar: temCampo('servico') },
  { id: 'demo-pagamentos', nome: 'Pagamentos', descricao: 'demo · e-commerce fictício', grupo: 'demo', url: '/api/demo/pagamentos', cidade: 'Cuiabá', lon: -56.1, lat: -15.6, validar: temCampo('servico') },
  { id: 'demo-checkout', nome: 'Checkout', descricao: 'demo · depende de estoque e pagamentos', grupo: 'demo', url: '/api/demo/checkout', cidade: 'Campo Grande', lon: -54.6, lat: -20.4, validar: temCampo('servico'), dependeDe: ['demo-estoque', 'demo-pagamentos'] },
];

export const ORIGEM = { cidade: 'Bauru', lon: -49.07, lat: -22.3 };
export const USER_AGENT = 'Radar/1.0 (+https://github.com/luizfelipeflorindodasilva/radar)';
