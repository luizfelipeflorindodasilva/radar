// Interações visuais opcionais: cursor neon, cartões 3D com reflexo, botões magnéticos,
// ondinha no clique, títulos decodificando, dicas neon e o painel "Efeitos" (tecla E).
import gsap from 'gsap';
import { fx, matiz, mudar, restaurar, toque, type Config } from './fx';

const TILT = '.card, .laudo, .linha-status, .numero-gigante, .metodologia, .vazio-inc';
const MAGNETICO = '.btn-apresentar, .alternar button, .chips-inc button, .marca, .btn-fx';
const INTERATIVO = 'a, button, [data-ir], canvas#radar, .card, input, label';

export function iniciarEfeitos() {
  const raiz = document.documentElement;
  const cfgClasses = (c: Config) => {
    raiz.classList.toggle('fx-cursor', c.cursor && !toque);
    raiz.classList.toggle('fx-tilt', c.tilt);
    raiz.classList.toggle('fx-aurora', c.aurora);
  };
  fx.ouvintes.push(cfgClasses);
  cfgClasses(fx.cfg);

  // ---- mouse global
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    fx.mouse.x = e.clientX; fx.mouse.y = e.clientY; fx.mouse.ativo = true;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { fx.mouse.ativo = false; });

  // ---- cursor neon (ponto + anel com atraso)
  const ponto = document.createElement('div'); ponto.className = 'cursor-ponto';
  const anel = document.createElement('div'); anel.className = 'cursor-anel';
  document.body.append(anel, ponto);
  let ax = -100, ay = -100;
  const segue = () => {
    const { x, y } = fx.mouse;
    ax += (x - ax) * 0.18; ay += (y - ay) * 0.18;
    ponto.style.translate = `${x}px ${y}px`;
    anel.style.translate = `${ax}px ${ay}px`;
    raiz.style.setProperty('--fx-h', String(Math.round(matiz(performance.now() / 16))));
    requestAnimationFrame(segue);
  };
  requestAnimationFrame(segue);
  addEventListener('pointerover', (e) => {
    const sobre = (e.target as HTMLElement).closest?.(INTERATIVO);
    anel.classList.toggle('sobre', !!sobre);
  });
  addEventListener('pointerdown', () => anel.classList.add('apertado'));
  addEventListener('pointerup', () => anel.classList.remove('apertado'));

  // ---- cartões 3D com reflexo que segue o mouse
  let tiltAtual: HTMLElement | null = null;
  addEventListener('pointermove', (e) => {
    if (!fx.cfg.tilt || e.pointerType === 'touch') return;
    const el = (e.target as HTMLElement).closest?.<HTMLElement>(TILT) ?? null;
    if (tiltAtual && tiltAtual !== el) soltar(tiltAtual);
    tiltAtual = el;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    const forca = el.matches('.linha-status, .metodologia') ? 3 : 9;
    const rx = (0.5 - py) * forca, ry = (px - 0.5) * forca, ang = Math.hypot(rx, ry);
    el.classList.add('tilt-ativo');
    el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    el.style.rotate = ang > 0.01 ? `${rx.toFixed(3)} ${ry.toFixed(3)} 0 ${ang.toFixed(2)}deg` : '';
  }, { passive: true });
  function soltar(el: HTMLElement) { el.classList.remove('tilt-ativo'); el.style.rotate = ''; }
  fx.ouvintes.push((c) => { if (!c.tilt && tiltAtual) { soltar(tiltAtual); tiltAtual = null; } });

  // ---- botões magnéticos (usam a propriedade translate, sem brigar com o transform do GSAP)
  let magAtual: HTMLElement | null = null;
  addEventListener('pointermove', (e) => {
    if (!fx.cfg.tilt || e.pointerType === 'touch') return;
    const el = (e.target as HTMLElement).closest?.<HTMLElement>(MAGNETICO) ?? null;
    if (magAtual && magAtual !== el) gsap.to(magAtual, { '--tx': '0px', '--ty': '0px', duration: 0.5, ease: 'elastic.out(1, 0.4)' });
    magAtual = el;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    gsap.to(el, { '--tx': `${dx * 0.25}px`, '--ty': `${dy * 0.35}px`, duration: 0.3, ease: 'power3.out' });
  }, { passive: true });

  // ---- ondinha neon no clique de botões
  addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest?.<HTMLElement>('button');
    if (!b || !fx.cfg.interativo) return;
    const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2;
    const o = document.createElement('span');
    o.className = 'onda';
    o.style.cssText = `width:${d}px;height:${d}px;left:${(e as MouseEvent).clientX - r.left - d / 2}px;top:${(e as MouseEvent).clientY - r.top - d / 2}px`;
    if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
    b.style.overflow = 'hidden';
    b.append(o);
    setTimeout(() => o.remove(), 700);
  });

  // ---- dicas neon (substituem o title nativo nas barrinhas e chips)
  const dica = document.createElement('div'); dica.className = 'dica-fx'; dica.hidden = true;
  document.body.append(dica);
  addEventListener('pointerover', (e) => {
    const el = (e.target as HTMLElement).closest?.<HTMLElement>('[title], [data-dica]');
    if (!el || el.closest('.painel-fx')) { dica.hidden = true; return; }
    if (el.title) { el.dataset.dica = el.title; el.removeAttribute('title'); }
    dica.textContent = el.dataset.dica ?? '';
    dica.hidden = !dica.textContent;
    const r = el.getBoundingClientRect();
    dica.style.left = `${Math.min(innerWidth - 12, Math.max(12, r.left + r.width / 2))}px`;
    dica.style.top = `${r.top - 8}px`;
    if (el.matches('.dias i')) el.classList.add('realce');
  });
  addEventListener('pointerout', (e) => {
    const el = (e.target as HTMLElement).closest?.<HTMLElement>('[data-dica]');
    if (el) { el.classList.remove('realce'); dica.hidden = true; }
  });

  // ---- painel de efeitos
  montarPainel();

  return { entrouNaCena: decodificar };
}

// Títulos "decodificando": letras aleatórias que assentam no texto certo.
const GLIFOS = '!<>-_\\/[]{}—=+*^?#01ABCDEFX';
function decodificar(cena: HTMLElement) {
  if (!fx.cfg.decodificar) return;
  cena.querySelectorAll<HTMLElement>('.eyebrow, h2 em, h1').forEach((el, idx) => {
    if (el.children.length && !el.matches('h1')) return;
    const no = el.matches('h1') ? el.firstChild : el;
    if (!no) return;
    const final = el.dataset.texto ?? no.textContent ?? '';
    el.dataset.texto = final;
    const alvo = el.matches('h1') ? (no as Text) : el;
    const inicio = performance.now() + idx * 120, dur = 650 + final.length * 18;
    const passo = () => {
      const k = Math.min(1, Math.max(0, (performance.now() - inicio) / dur));
      const fixos = Math.floor(final.length * k);
      alvo.textContent = final.slice(0, fixos) + [...final.slice(fixos)].map((c) => (c === ' ' ? ' ' : GLIFOS[(Math.random() * GLIFOS.length) | 0])).join('');
      if (k < 1) requestAnimationFrame(passo);
      else alvo.textContent = final;
    };
    requestAnimationFrame(passo);
  });
}

function montarPainel() {
  const btn = document.createElement('button');
  btn.className = 'btn-fx';
  btn.setAttribute('aria-label', 'Efeitos visuais (tecla E)');
  btn.title = 'Efeitos visuais · tecla E';
  btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l1.8 5.2L19 9l-5.2 1.8L12 16l-1.8-5.2L5 9l5.2-1.8z"/><path d="M19 14l.9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9z"/></svg>';
  const painel = document.createElement('aside');
  painel.className = 'painel-fx';
  painel.hidden = true;
  painel.setAttribute('aria-label', 'Efeitos visuais');
  const itens: [keyof Config, string, string][] = [
    ['interativo', 'Fundo interativo', 'partículas fogem do mouse e o clique solta um ping'],
    ['cursor', 'Cursor neon', 'anel que segue e reage ao que é clicável'],
    ['tilt', 'Cartões 3D', 'inclinação com reflexo e botões magnéticos'],
    ['decodificar', 'Títulos decodificando', 'letras se embaralham ao trocar de cena'],
    ['aurora', 'Modo aurora', 'as cores do fundo giram pelo espectro'],
  ];
  painel.innerHTML = `<header><b>Efeitos visuais</b>${toque ? '' : '<span class="mono">tecla E</span>'}</header>
    ${itens.map(([k, nome, desc]) => `<label class="opcao${(k === 'cursor' || k === 'tilt') && toque ? ' indisponivel' : ''}"><span><b>${nome}</b><small>${desc}</small></span><input type="checkbox" data-k="${k}" role="switch"/><i class="chave"></i></label>`).join('')}
    <label class="faixa"><span><b>Densidade de partículas</b><small id="fx-dens"></small></span><input type="range" min="0.4" max="2" step="0.1" data-k="densidade"/></label>
    <button class="restaurar" type="button">Restaurar padrão</button>`;
  document.body.append(btn, painel);

  const sincronizar = () => {
    painel.querySelectorAll<HTMLInputElement>('input').forEach((i) => {
      const k = i.dataset.k as keyof Config;
      if (i.type === 'checkbox') i.checked = !!fx.cfg[k];
      else i.value = String(fx.cfg[k]);
    });
    painel.querySelector('#fx-dens')!.textContent = `${Math.round(fx.cfg.densidade * 100)}%`;
  };
  sincronizar();
  fx.ouvintes.push(sincronizar);
  painel.addEventListener('input', (e) => {
    const i = e.target as HTMLInputElement, k = i.dataset.k as keyof Config;
    mudar({ [k]: i.type === 'checkbox' ? i.checked : Number(i.value) } as Partial<Config>);
  });
  painel.querySelector('.restaurar')!.addEventListener('click', restaurar);

  let aberto = false;
  const alternar = (v = !aberto) => {
    aberto = v;
    btn.classList.toggle('ativo', v);
    if (v) {
      painel.hidden = false;
      gsap.fromTo(painel, { autoAlpha: 0, y: 16, scale: 0.96 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.35, ease: 'power3.out' });
      gsap.fromTo(painel.querySelectorAll('.opcao, .faixa, .restaurar'), { autoAlpha: 0, x: -10 }, { autoAlpha: 1, x: 0, stagger: 0.04, duration: 0.3, delay: 0.08 });
    } else gsap.to(painel, { autoAlpha: 0, y: 10, duration: 0.2, onComplete: () => { painel.hidden = true; } });
  };
  btn.addEventListener('click', () => alternar());
  addEventListener('keydown', (e) => {
    const alvo = e.target as HTMLElement;
    if (alvo.matches('input, textarea')) return;
    if (e.key.toLowerCase() === 'e' && !e.ctrlKey && !e.metaKey && !e.altKey) alternar();
    if (e.key === 'Escape' && aberto) alternar(false);
  });
  addEventListener('pointerdown', (e) => {
    if (aberto && !(e.target as HTMLElement).closest('.painel-fx, .btn-fx')) alternar(false);
  });
}
