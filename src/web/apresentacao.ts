// Modo apresentação: um incidente simulado completo em 30 s, para gravar vídeo e demonstrar em entrevista.
// Não toca nos dados reais; o banner "Simulação" fica visível o tempo todo.
import gsap from 'gsap';
import { analisarPorRegras } from '../core/analise';
import { ALVOS } from '../core/alvos';
import type { Checagem, Incidente } from '../core/tipos';
import { dados, definirSimulacao, type Retrato } from './dados';

type Ctrl = { ir: (i: number) => void; bloquear: (v: boolean) => void; focar: (id: string | null) => void; reiniciarIncidentes: () => void };

export function iniciarApresentacao(botao: HTMLButtonElement, ctrl: Ctrl) {
  const banner = document.getElementById('banner-sim')!;
  const final = document.getElementById('final-sim')!;
  let rodando = false;

  function rodar() {
    const real = dados();
    if (!real || rodando) return;
    rodando = true;
    botao.disabled = true;
    ctrl.bloquear(true);
    banner.hidden = false;
    const base: Retrato = structuredClone(real);
    const t0 = Date.now();
    const mudar = (fn: (r: Retrato) => void) => { const r = structuredClone(dados()!) as Retrato; fn(r); definirSimulacao(r); };
    const alvo = (r: Retrato, id: string) => r.alvos.find((a) => a.id === id)!;
    const pag = ALVOS.find((a) => a.id === 'demo-pagamentos')!;
    const falhas: Checagem[] = [
      { t: t0 + 1500, ok: false, lento: false, ms: 41, codigo: 500, motivo: 'HTTP 500' },
      { t: t0 + 3500, ok: false, lento: false, ms: 38, codigo: 500, motivo: 'HTTP 500' },
    ];
    const laudo = analisarPorRegras({ alvo: pag, falhas, historico: Array.from({ length: 10 }, (_, i) => ({ t: t0 - i * 3e5, ok: true, lento: false, ms: 55 + (i % 4) * 9, codigo: 200 })), dependenciasFora: [], outrosForaMesmoProvedor: [] });
    const laudoCheckout = analisarPorRegras({ alvo: ALVOS.find((a) => a.id === 'demo-checkout')!, falhas, historico: [], dependenciasFora: ['Pagamentos'], outrosForaMesmoProvedor: [] });
    const incidente: Incidente = {
      id: 'sim-pagamentos', alvo: 'demo-pagamentos', inicio: falhas[0].t,
      eventos: [
        { t: falhas[0].t, tipo: 'detectado', texto: '1ª falha: HTTP 500 em /api/demo/pagamentos' },
        { t: falhas[1].t, tipo: 'confirmado', texto: '2ª falha seguida: incidente aberto. Checkout afetado em cascata.' },
        { t: falhas[1].t + 800, tipo: 'analise', texto: laudo.causa },
      ],
      laudo: { ...laudo, evidencias: [...laudo.evidencias, `Efeito em cascata: ${laudoCheckout.causa}`] },
    };

    const tl = gsap.timeline({ onComplete: terminar });
    tl.call(() => { definirSimulacao(base); ctrl.ir(1); }, [], 0)
      .call(() => mudar((r) => { Object.assign(alvo(r, 'demo-pagamentos'), { status: 'degradado', latenciaMs: 41, codigo: 500, motivo: 'HTTP 500' }); }), [], 2)
      .call(() => mudar((r) => {
        Object.assign(alvo(r, 'demo-pagamentos'), { status: 'fora', codigo: 500, motivo: 'HTTP 500', ultimas: [...alvo(r, 'demo-pagamentos').ultimas.slice(-34), null, null] });
        r.resumo.foraAgora = 1;
      }), [], 4)
      .call(() => mudar((r) => { Object.assign(alvo(r, 'demo-checkout'), { status: 'fora', codigo: 503, motivo: 'HTTP 503 · dependência fora (pagamentos)' }); r.resumo.foraAgora = 2; }), [], 5.6)
      .call(() => ctrl.focar('demo-pagamentos'), [], 7)
      .call(() => ctrl.focar(null), [], 11.2)
      .call(() => { ctrl.reiniciarIncidentes(); mudar((r) => { r.incidentes = [incidente, ...r.incidentes]; }); ctrl.ir(3); }, [], 12)
      .call(() => mudar((r) => {
        const inc = r.incidentes[0];
        inc.fim = Date.now();
        inc.eventos.push({ t: inc.fim, tipo: 'recuperado', texto: 'Pagamentos voltou a responder (52 ms). Checkout recuperado em seguida.' });
        for (const id of ['demo-pagamentos', 'demo-checkout']) Object.assign(alvo(r, id), { status: 'ok', latenciaMs: 52, codigo: 200, motivo: undefined });
        r.resumo.foraAgora = 0;
      }), [], 23)
      .call(() => ctrl.ir(1), [], 25.5)
      .call(() => { final.hidden = false; gsap.fromTo(final, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.8 }); gsap.fromTo(final.children, { y: 30, autoAlpha: 0 }, { y: 0, autoAlpha: 1, stagger: 0.12, duration: 0.8, delay: 0.2 }); }, [], 28)
      .to({}, { duration: 2.6 });
  }

  function terminar() {
    gsap.to(final, { autoAlpha: 0, duration: 0.5, onComplete: () => { final.hidden = true; } });
    banner.hidden = true;
    definirSimulacao(null);
    ctrl.reiniciarIncidentes();
    ctrl.bloquear(false);
    ctrl.ir(0);
    botao.disabled = false;
    rodando = false;
  }

  botao.addEventListener('click', rodar);
  return { rodar };
}
