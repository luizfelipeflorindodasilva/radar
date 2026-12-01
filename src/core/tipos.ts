export type Grupo = 'brasil' | 'dev' | 'projetos' | 'demo';
export type Status = 'ok' | 'degradado' | 'fora' | 'sem-dados';

export type Alvo = {
  id: string;
  nome: string;
  descricao: string;
  grupo: Grupo;
  /** URL absoluta ou caminho começando com "/" (serviços de demonstração no próprio site). */
  url: string;
  /** Posição ilustrativa no mapa do Brasil (cidade de referência). */
  cidade: string;
  lon: number;
  lat: number;
  /** Confere o corpo da resposta; devolve o motivo da falha ou null se está tudo certo. */
  validar?: (corpo: string) => string | null;
  /** Ids de alvos dos quais este depende (usado na demo para mostrar propagação). */
  dependeDe?: string[];
  /** Nome do tema do mês, quando o serviço faz parte da rotação mensal. */
  tema?: string;
};

/** Resultado bruto de uma checagem HTTP. */
export type Resposta = {
  codigo: number | null; // null = erro de rede ou timeout
  ms: number;
  corpo: string;
  erro?: string;
};

export type Checagem = { t: number; ok: boolean; lento: boolean; ms: number; codigo: number | null; motivo?: string };

export type Dia = { ok: number; total: number; msSoma: number };

export type EstadoAlvo = { falhasSeguidas: number; status: Status; incidenteAberto?: string };

export type EventoIncidente = { t: number; tipo: 'detectado' | 'confirmado' | 'analise' | 'recuperado'; texto: string };

export type Laudo = {
  fonte: 'regras' | 'groq' | 'claude';
  causa: string;
  evidencias: string[];
  proximosPassos: string[];
  confianca: 'baixa' | 'media' | 'alta';
  comunicado: string;
};

export type Incidente = {
  id: string;
  alvo: string;
  inicio: number;
  fim?: number;
  eventos: EventoIncidente[];
  laudo?: Laudo;
};
