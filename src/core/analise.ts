import type { Alvo, Checagem, Laudo } from './tipos';

export type Contexto = {
  alvo: Alvo;
  falhas: Checagem[]; // checagens com falha deste incidente
  historico: Checagem[]; // últimas checagens antes do incidente
  dependenciasFora: string[]; // nomes de dependências que também estão fora
  outrosForaMesmoProvedor: string[]; // outros alvos do mesmo domínio fora agora
};

const hora = (t: number) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });

/** Motor de regras: diagnóstico determinístico a partir das evidências (sempre disponível, sem custo). */
export function analisarPorRegras(ctx: Contexto): Laudo {
  const { alvo, falhas, historico } = ctx;
  const ult = falhas[falhas.length - 1];
  const codigos = [...new Set(falhas.map((f) => f.codigo))];
  const motivos = [...new Set(falhas.map((f) => f.motivo).filter(Boolean))] as string[];
  const msAntes = historico.filter((c) => c.ok).map((c) => c.ms);
  const mediaAntes = msAntes.length ? Math.round(msAntes.reduce((a, b) => a + b, 0) / msAntes.length) : null;
  const evid = [
    `${falhas.length} checagens seguidas com falha desde ${hora(falhas[0].t)}`,
    `Resposta: ${codigos.map((c) => (c === null ? 'sem resposta' : `HTTP ${c}`)).join(', ')}`,
    ...motivos.slice(0, 2).map((m) => `Motivo registrado: ${m}`),
  ];
  if (mediaAntes !== null) evid.push(`Latência média antes do incidente: ${mediaAntes} ms`);

  let causa: string, passos: string[], confianca: Laudo['confianca'] = 'media';
  if (ctx.dependenciasFora.length) {
    causa = `Falha em cascata: ${alvo.nome} depende de ${ctx.dependenciasFora.join(' e ')}, que também está fora. A causa raiz provável está na dependência.`;
    passos = [`Priorizar a recuperação de ${ctx.dependenciasFora[0]}`, `Ativar fila ou modo degradado em ${alvo.nome} para não perder pedidos`, 'Confirmar a recuperação em cadeia depois da correção'];
    confianca = 'alta';
  } else if (ctx.outrosForaMesmoProvedor.length) {
    causa = `Instabilidade no provedor: outros serviços do mesmo domínio (${ctx.outrosForaMesmoProvedor.join(', ')}) caíram juntos. Indica problema de infraestrutura compartilhada, não de um endpoint só.`;
    passos = ['Acompanhar a página de status ou os canais do provedor', 'Usar um provedor alternativo enquanto isso (ex.: ViaCEP ↔ BrasilAPI)', 'Registrar a duração para o relatório mensal'];
    confianca = 'alta';
  } else if (codigos.includes(429)) {
    causa = 'Limite de requisições (HTTP 429): o serviço está recusando chamadas por excesso de tráfego.';
    passos = ['Reduzir a frequência ou aplicar backoff exponencial', 'Verificar se há cabeçalho Retry-After', 'Usar cache para respostas repetidas'];
  } else if (codigos.some((c) => c !== null && c >= 500)) {
    causa = `Erro interno no servidor (${codigos.filter((c) => c !== null && c >= 500).map((c) => `HTTP ${c}`).join(', ')}): o serviço responde, mas não consegue processar. Típico de falha na aplicação, banco de dados ou deploy com problema.`;
    passos = ['Conferir se houve deploy ou manutenção recente', 'Testar outro endpoint do mesmo serviço para medir o alcance', 'Acionar o responsável se passar de 15 minutos'];
  } else if (codigos.includes(null)) {
    const timeout = falhas.some((f) => /timeout|tempo/i.test(f.motivo ?? ''));
    causa = timeout
      ? 'Tempo esgotado: o servidor não respondeu em 10 s. Pode ser sobrecarga, rede ou o serviço travado.'
      : 'Sem resposta: falha de rede, DNS ou o serviço está desligado.';
    passos = ['Testar a resolução de DNS e a conectividade', 'Checar a partir de outra região para descartar problema de rota', 'Verificar certificados TLS e firewall'];
  } else if (codigos.some((c) => c !== null && c >= 400)) {
    causa = 'Erro do lado do cliente (4xx): o endpoint pode ter mudado de versão, exigir autenticação ou o recurso não existe mais.';
    passos = ['Comparar com a documentação atual da API', 'Atualizar o endpoint ou a versão usada', 'Avisar os sistemas que dependem dessa rota'];
    confianca = 'alta';
  } else if (motivos.some((m) => m.startsWith('a própria página de status informa'))) {
    causa = `Incidente reconhecido pelo próprio provedor na página de status oficial (${motivos.find((m) => m.startsWith('a própria'))!.replace('a própria página de status informa: ', '')}). A falha está do lado do fornecedor, não na integração.`;
    passos = ['Acompanhar a página de status oficial até a normalização', 'Avisar o time de atendimento e os clientes afetados', 'Registrar início e fim para o relatório mensal'];
    confianca = 'alta';
  } else {
    causa = `A API respondeu, mas o conteúdo veio errado (${motivos[0] ?? 'formato inesperado'}). Pode ser mudança de contrato ou resposta de erro com HTTP 200.`;
    passos = ['Comparar o JSON recebido com o esperado', 'Verificar se houve mudança de versão na API', 'Ajustar a validação ou o consumidor'];
  }
  const comunicado = `Estamos acompanhando uma indisponibilidade em ${alvo.nome} (${alvo.descricao}) desde ${hora(falhas[0].t)}, segundo as checagens do Radar. ${ult.codigo === null ? 'O serviço não está respondendo.' : `O serviço está respondendo com ${ult.codigo === 200 ? 'conteúdo inesperado' : `HTTP ${ult.codigo}`}.`} Atualizaremos assim que houver recuperação.`;
  return { fonte: 'regras', causa, evidencias: evid, proximosPassos: passos, confianca, comunicado };
}

/** Pede o laudo a um LLM (Groq ou Claude) se houver chave; senão, ou se der erro, usa o motor de regras. */
export async function analisar(ctx: Contexto, env: { GROQ_API_KEY?: string; ANTHROPIC_API_KEY?: string }, fetchImpl: typeof fetch = fetch): Promise<Laudo> {
  const base = analisarPorRegras(ctx);
  const prompt = `Você é um analista de incidentes (suporte N3/SRE). Explique em português do Brasil, de forma curta e técnica, a causa provável desta indisponibilidade. Responda SOMENTE um JSON com as chaves "causa" (1-2 frases), "proximosPassos" (array de 3 strings curtas) e "confianca" ("baixa"|"media"|"alta").
Serviço: ${ctx.alvo.nome} (${ctx.alvo.descricao})
Evidências: ${base.evidencias.join(' | ')}
Dependências fora: ${ctx.dependenciasFora.join(', ') || 'nenhuma'}
Outros do mesmo provedor fora: ${ctx.outrosForaMesmoProvedor.join(', ') || 'nenhum'}
Hipótese do motor de regras: ${base.causa}`;
  try {
    let texto: string | undefined, fonte: Laudo['fonte'];
    if (env.ANTHROPIC_API_KEY) {
      fonte = 'claude';
      const r = await fetchImpl('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 400, messages: [{ role: 'user', content: prompt }] }),
      });
      texto = (await r.json())?.content?.[0]?.text;
    } else if (env.GROQ_API_KEY) {
      fonte = 'groq';
      const r = await fetchImpl('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${env.GROQ_API_KEY}` },
        body: JSON.stringify({ model: 'llama-3.3-70b-versatile', temperature: 0.2, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: prompt }] }),
      });
      texto = (await r.json())?.choices?.[0]?.message?.content;
    } else return base;
    const j = JSON.parse((texto ?? '').replace(/^```json|```$/g, '').trim());
    if (typeof j.causa !== 'string' || !Array.isArray(j.proximosPassos)) return base;
    return { ...base, fonte, causa: j.causa, proximosPassos: j.proximosPassos.slice(0, 4).map(String), confianca: ['baixa', 'media', 'alta'].includes(j.confianca) ? j.confianca : base.confianca };
  } catch {
    return base;
  }
}
