// Troca de cenas por gesto (roda do mouse, teclado, toque), com entrada animada de cada cena.
import gsap from 'gsap';

export function iniciarCenas(aoMudar: (i: number, anterior: number) => void) {
  const cenas = [...document.querySelectorAll<HTMLElement>('.cena')];
  const pontos = document.getElementById('pontos')!;
  const menu = [...document.querySelectorAll<HTMLButtonElement>('.menu button')];
  const dica = document.getElementById('dica-rolar')!;
  let atual = -1, travado = false, bloqueio = false;
  pontos.innerHTML = cenas.map((c, i) => `<button aria-label="${c.getAttribute('aria-label')}" data-ir="${i}"></button>`).join('');

  function ir(i: number, instantaneo = false) {
    i = Math.max(0, Math.min(cenas.length - 1, i));
    if (i === atual || travado) return;
    const ant = atual, sai = cenas[ant], entra = cenas[i], desce = i > ant;
    atual = i;
    travado = true;
    entra.classList.add('atual');
    entra.scrollTop = 0;
    const filhos = entra.querySelectorAll('[data-entra]');
    const tl = gsap.timeline({ onComplete: () => { travado = false; } });
    if (sai) tl.to(sai, { autoAlpha: 0, y: desce ? -60 : 60, duration: instantaneo ? 0 : 0.55, ease: 'power3.in', onComplete: () => { sai.classList.remove('atual'); gsap.set(sai, { y: 0 }); } });
    tl.fromTo(entra, { autoAlpha: 0, y: desce ? 50 : -50 }, { autoAlpha: 1, y: 0, duration: instantaneo ? 0 : 0.7, ease: 'power3.out' }, sai ? '-=0.15' : 0);
    tl.fromTo(filhos, { autoAlpha: 0, y: 28 }, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.07, ease: 'power3.out' }, '<0.1');
    pontos.querySelectorAll('button').forEach((b, k) => b.classList.toggle('ativo', k === i));
    menu.forEach((b, k) => b.classList.toggle('ativo', k === i));
    dica.style.opacity = i === cenas.length - 1 ? '0' : '1';
    history.replaceState(null, '', '#' + entra.id);
    aoMudar(i, ant);
  }

  const podeRolarDentro = (alvo: EventTarget | null, dir: number) => {
    let el = alvo as HTMLElement | null;
    while (el && el !== document.body) {
      if (el.scrollHeight > el.clientHeight + 2 && getComputedStyle(el).overflowY !== 'visible') {
        if (dir > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 2) return true;
        if (dir < 0 && el.scrollTop > 2) return true;
      }
      el = el.parentElement;
    }
    return false;
  };
  let acumulado = 0, ultimoGesto = 0;
  addEventListener('wheel', (e) => {
    if (bloqueio) return;
    const dir = Math.sign(e.deltaY);
    if (!dir || podeRolarDentro(e.target, dir)) return;
    const agora = performance.now();
    if (agora - ultimoGesto > 220) acumulado = 0;
    ultimoGesto = agora;
    acumulado += e.deltaY;
    if (Math.abs(acumulado) > 40 && !travado) { acumulado = 0; ir(atual + dir); }
  }, { passive: true });
  addEventListener('keydown', (e) => {
    if (bloqueio) return;
    if (['ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); ir(atual + 1); }
    if (['ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); ir(atual - 1); }
  });
  let y0 = 0, alvo0: EventTarget | null = null;
  addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; alvo0 = e.target; }, { passive: true });
  addEventListener('touchend', (e) => {
    if (bloqueio) return;
    const dy = y0 - e.changedTouches[0].clientY;
    if (Math.abs(dy) < 60 || podeRolarDentro(alvo0, Math.sign(dy))) return;
    ir(atual + Math.sign(dy));
  }, { passive: true });
  document.querySelectorAll<HTMLElement>('[data-ir]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); ir(Number(b.dataset.ir)); }));
  pontos.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-ir]'); if (b) ir(Number(b.dataset.ir)); });

  const inicial = Math.max(0, cenas.findIndex((c) => '#' + c.id === location.hash));
  ir(inicial, true);
  addEventListener('hashchange', () => {
    const i = cenas.findIndex((c) => '#' + c.id === location.hash);
    if (i >= 0 && i !== atual && !bloqueio) { travado = false; ir(i); }
  });
  return { ir: (i: number) => { travado = false; ir(i); }, atual: () => atual, bloquear: (v: boolean) => { bloqueio = v; } };
}
