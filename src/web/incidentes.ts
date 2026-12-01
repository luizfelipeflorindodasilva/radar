// Cena 4: linha do tempo vertical que acende em sequência + laudo digitado ao vivo.
import gsap from 'gsap';
import { esc, fmtHora, type Incidente, type Retrato } from './dados';

const TITULO: Record<string, string> = { detectado: 'Detectado', confirmado: 'Confirmado', analise: 'Análise', recuperado: 'Recuperado' };
const FONTE: Record<string, string> = { regras: 'Motor de regras', groq: 'IA · Groq', claude: 'IA · Claude' };

export function iniciarIncidentes(chips: HTMLElement, linha: HTMLElement, laudo: HTMLElement, aoSimular: () => void) {
  let selecionado: string | null = null;
  let anim: gsap.core.Timeline | null = null;
  let digitando = 0;
  let ultimaChave: string | null = null;

  let mostradoId: string | null = null;

  async function digitar(el: HTMLElement, texto: string, token: number, cps = 150) {
    el.classList.add('cursor');
    for (let i = 1; i <= texto.length; i += 2) {
      if (token !== digitando) return false;
      el.textContent = texto.slice(0, i + 1);
      await new Promise((r) => setTimeout(r, 2000 / cps));
    }
    el.textContent = texto;
    el.classList.remove('cursor');
    return true;
  }

  function linhaDoTempo(inc: Incidente, soNovos: boolean) {
    const jaAcesos = soNovos ? linha.querySelectorAll('li.aceso').length : 0;
    anim?.kill();
    linha.innerHTML = `<span class="progresso"></span>` + inc.eventos.map((e) => `<li data-tipo="${e.tipo}"><time>${fmtHora(e.t)}</time><h5>${TITULO[e.tipo]}</h5><p>${esc(e.texto)}</p></li>`).join('')
      + (inc.fim ? '' : `<li data-tipo="aberto"><time>agora</time><h5>Em andamento</h5><p>Aguardando recuperação.</p></li>`);
    const itens = [...linha.querySelectorAll('li')];
    anim = gsap.timeline();
    itens.forEach((li, i) => { if (i < jaAcesos) li.classList.add('aceso'); else anim!.call(() => li.classList.add('aceso'), [], (i - jaAcesos) * 0.55); });
    const prog = linha.querySelector<HTMLElement>('.progresso')!;
    if (jaAcesos) prog.style.height = `${(itens[Math.min(jaAcesos, itens.length) - 1]?.offsetTop ?? 0) + 10}px`;
    anim.to(prog, { height: () => Math.max(0, (itens[itens.length - 1]?.offsetTop ?? 0) + 10), duration: Math.max(0.5, (itens.length - jaAcesos) * 0.55), ease: 'none' }, 0);
  }

  async function mostrar(inc: Incidente, nomes: Record<string, string>) {
    // mesmo incidente com evento novo (ex.: recuperação): só a linha do tempo avança, o laudo não recomeça
    if (inc.id === mostradoId) {
      linhaDoTempo(inc, true);
      const f = laudo.querySelector('.fonte');
      if (f && inc.fim) f.textContent = `${inc.laudo ? FONTE[inc.laudo.fonte] : ''} · ${Math.max(1, Math.round((inc.fim - inc.inicio) / 60000))} min de duração`;
      return;
    }
    mostradoId = inc.id;
    const token = ++digitando;
    linhaDoTempo(inc, false);
    const l = inc.laudo;
    const dur = inc.fim ? Math.round((inc.fim - inc.inicio) / 60000) : null;
    laudo.innerHTML = `<header><h3>${esc(nomes[inc.alvo] ?? inc.alvo)}</h3><span class="fonte">${l ? FONTE[l.fonte] : ''} ${dur !== null ? `· ${dur} min de duração` : '· em andamento'}</span></header>
      <h6>Causa provável</h6><p data-d="causa"></p>
      <h6>Evidências</h6><ul data-d="evid"></ul>
      <h6>Próximos passos</h6><ul data-d="passos"></ul>
      <h6>Rascunho do comunicado</h6><p class="comunicado" data-d="com"></p>`;
    if (!l) return;
    if (!(await digitar(laudo.querySelector('[data-d="causa"]')!, l.causa, token))) return;
    for (const [sel, lista] of [['evid', l.evidencias], ['passos', l.proximosPassos]] as const) {
      const ul = laudo.querySelector(`[data-d="${sel}"]`)!;
      for (const item of lista) { const li = document.createElement('li'); ul.append(li); if (!(await digitar(li, item, token, 240))) return; }
    }
    await digitar(laudo.querySelector('[data-d="com"]')!, l.comunicado, token, 260);
  }

  function atualizar(r: Retrato) {
    const nomes = Object.fromEntries(r.alvos.map((a) => [a.id, a.nome]));
    const chave = r.incidentes.map((i) => i.id + (i.fim ?? '')).join();
    if (chave === ultimaChave) return;
    ultimaChave = chave;
    if (!r.incidentes.length) {
      chips.innerHTML = '';
      linha.innerHTML = '';
      mostradoId = null;
      laudo.innerHTML = `<div class="vazio-inc"><b>Nenhum incidente registrado ainda.</b>Todas as APIs responderam bem desde que o Radar começou a vigiar. Para ver o fluxo completo, rode a simulação.<br/><button class="btn-apresentar" type="button">▶ Ver simulação de incidente</button></div>`;
      laudo.querySelector('button')!.addEventListener('click', aoSimular);
      return;
    }
    chips.innerHTML = r.incidentes.slice(0, 6).map((i) => `<button data-id="${esc(i.id)}"><span class="ponto-st ${i.fim ? 'resolvido' : ''}"></span>${esc(nomes[i.alvo] ?? i.alvo)} · ${fmtHora(i.inicio)}</button>`).join('');
    chips.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      selecionado = b.dataset.id!;
      chips.querySelectorAll('button').forEach((x) => x.classList.toggle('ativo', x === b));
      mostrar(r.incidentes.find((i) => i.id === selecionado)!, nomes);
    }));
    const alvo = r.incidentes.find((i) => i.id === selecionado) ?? r.incidentes[0];
    selecionado = alvo.id;
    chips.querySelector(`[data-id="${CSS.escape(alvo.id)}"]`)?.classList.add('ativo');
    mostrar(alvo, nomes);
  }
  return { atualizar, reiniciar: () => { ultimaChave = null; mostradoId = null; selecionado = null; } };
}
