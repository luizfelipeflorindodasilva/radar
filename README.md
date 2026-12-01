# Radar · o termômetro das APIs públicas brasileiras

O Radar vigia as APIs públicas que todo dev brasileiro usa (CEP, CNPJ, IBGE, Banco Central, Registro.br…) a cada 5 minutos. Quando uma delas cai, ele **mostra o incidente ao vivo**, **explica a causa provável** e publica tudo numa **página de status**.

**🔴 Ao vivo:** https://radar-apis-br.netlify.app · aperte **Modo apresentação** para ver um incidente completo em 30 s.

![Radar: órbitas ao vivo com um incidente em cascata](docs/radar-orbitas.jpg)

| Mapa do Brasil | Incidente com laudo | Status de 90 dias |
|---|---|---|
| ![](docs/radar-brasil.jpg) | ![](docs/radar-incidente.jpg) | ![](docs/radar-status.jpg) |

## O que ele faz

- **Checagens reais, a cada 5 minutos, de 18 serviços fixos e mais os do tema do mês:**
  - **APIs públicas brasileiras:** ViaCEP; BrasilAPI (CEP, CNPJ, feriados e bancos); IBGE; Banco Central (Selic e PTAX); Registro.br.
  - **Ecossistema dev:** GitHub, npm, PyPI e WhatsApp Business Platform (pela página oficial Meta Status: Cloud API, Coexistence e demais serviços).
  - **Meu projeto público:** o Pomar Vivo.
  - **Serviços de demonstração:** um e-commerce fictício.
- **Tema do mês.** A cada mês, o Radar acompanha também um grupo diferente de APIs importantes. A rotação segue o calendário e recomeça a cada 6 meses (`src/core/temporadas.ts`):
  - pagamentos e e-commerce (Mercado Pago, Pagar.me, Shopify);
  - nuvem e hospedagem (Cloudflare, Vercel, Netlify, Supabase, DigitalOcean);
  - governo e dados abertos (Câmara, Senado, Ipeadata, IBGE SIDRA);
  - IA generativa (Claude, OpenAI, Groq, Cohere);
  - comunicação e atendimento (Discord, Zoom, Twilio, Slack);
  - ferramentas de dev (Docker Hub, Bitbucket, Sentry, Postman, npm).
- **Relatório mensal ([/relatorio](https://radar-apis-br.netlify.app/relatorio)).** Uma função agendada fecha o mês todo dia 1º, à 01:00 de Brasília. O relatório traz a disponibilidade por serviço, o pior dia, a latência média, os incidentes com o tempo de recuperação, o destaque do tema e o anúncio do próximo tema. O texto é gerado por regras ou, com chave configurada, por IA, usando apenas os números do mês. O mês corrente aparece como parcial.
- **Checagem que olha o conteúdo, não só o HTTP.** Um 200 com o JSON errado também conta como falha (contrato quebrado).
- **Regra das 2 falhas.** Uma falha isolada vira só "instável"; o incidente abre na 2ª falha seguida e fecha na recuperação.
- **Falha da origem.** Se quase tudo cai junto, o problema é do Radar ou da nuvem, e nenhuma API é acusada.
- **Laudo do incidente.** Traz a causa provável, as evidências, os próximos passos e o rascunho do comunicado.
  - **Motor de regras (padrão):** diferencia erro 5xx, timeout, limite de requisições (429), contrato quebrado, falha em cascata por dependência e queda do provedor inteiro.
  - **LLM (opcional):** com `GROQ_API_KEY` ou `ANTHROPIC_API_KEY` configurada, o laudo é escrito por IA. Se a IA falhar, o motor de regras assume.
- **Front:**
  - mapa do Brasil com as APIs pulsando a partir de Bauru;
  - radar com órbitas por categoria, feixe girando, onda de choque na queda e zoom no nó;
  - ranking que se reordena;
  - linha do tempo do incidente, com o laudo digitado ao vivo;
  - página de status de 90 dias, com dica neon em cada dia;
  - **efeitos opcionais (botão ✦ ou tecla E):** fundo que reage ao mouse (constelação e ping de radar no clique), cursor neon, cartões 3D com reflexo, botões magnéticos, títulos decodificando e modo aurora. As escolhas ficam salvas no navegador e respeitam o "reduzir movimento" do sistema.

## Arquitetura

```
Netlify Scheduled Function (*/5 min) ──► checador ──► Netlify Blobs (histórico, dias, incidentes)
                                            │
                                            └─► análise (regras / Groq / Claude)
Navegador ◄── /api/estado (Netlify Function) ◄── retrato público
Serviços demo: /api/demo/:servico  ·  falha controlada: POST /api/demo/caos (token)
```

| Pasta | O quê |
|---|---|
| `src/core/` | Regras puras e testadas: avaliação, transição de estado, disponibilidade, análise, rodada |
| `netlify/functions/` | `checar` (agendada), `estado` (API pública) e `demo` (e-commerce fictício + caos) |
| `src/web/` | Front em TypeScript puro + Canvas 2D + SVG + GSAP, sem framework |
| `tests/` | 15 testes (Vitest), incluindo uma rodada completa com incidente abrindo e fechando |

## Rodar localmente

```bash
npm install
npm test          # testes das regras
npm run dev       # front com dados de exemplo (http://localhost:5173)
npx netlify dev   # front + funções + Blobs locais
```

### Simular uma falha de verdade nos serviços de demonstração

```bash
curl -X POST https://radar-apis-br.netlify.app/api/demo/caos \
  -H "Authorization: Bearer $RADAR_ADMIN" \
  -d '{"servico":"pagamentos","minutos":12,"modo":"erro"}'
```

## Boas práticas com APIs de terceiros

- Uma requisição leve por serviço a cada 5 minutos, com parâmetros fixos (um CEP, um CNPJ público).
- User-Agent identificado: `Radar/1.0 (+https://github.com/luizfelipeflorindodasilva/radar)`.
- Timeout de 10 s e nenhuma nova tentativa em rajada.
- O corpo das respostas é lido só para validar e nunca é guardado.
- A página pública usa texto neutro: os resultados refletem as nossas checagens, não comunicados oficiais.

## Como construí

O projeto foi desenvolvido com auxílio do **Claude Code**. As decisões de produto, as regras de incidente, a escolha das APIs e as revisões são minhas. O plano, as escolhas de visual e a evolução por níveis estão documentados em público no meu LinkedIn.

---

Feito por [Luiz Felipe](https://www.linkedin.com/in/luizflorindo03), de Bauru/SP. Licença MIT.
