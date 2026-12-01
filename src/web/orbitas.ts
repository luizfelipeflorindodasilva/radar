// Cena 2: radar com órbitas por categoria. Feixe girando, nós respirando, pulsos saindo do centro,
// queda com tremor + onda de choque, e zoom ao clicar num nó.
import gsap from 'gsap';
import { COR_GRUPO, COR_STATUS, esc, fmtMs, fmtPct, NOME_GRUPO, NOME_STATUS, type AlvoPublico, type Retrato } from './dados';

type No = { a: AlvoPublico; ang: number; anel: number; aceso: number; ondas: number[]; pulsos: number[]; x: number; y: number };
const ANEIS: Record<string, number> = { brasil: 0.38, dev: 0.6, projetos: 0.76, demo: 0.95 };
const DESLOC: Record<string, number> = { brasil: -Math.PI / 2, dev: 0.4, projetos: 2.6, demo: -0.25 };
const DERIVA: Record<string, number> = { brasil: 0.012, dev: -0.009, projetos: 0.006, demo: -0.005 };
const ROT_ANEL: Record<string, string> = { brasil: 'APIS BRASILEIRAS', dev: 'ECOSSISTEMA DEV', projetos: 'MEUS PROJETOS', demo: 'DEMO' };
const VOLTA = 4.2; // segundos por volta do feixe

export function iniciarOrbitas(canvas: HTMLCanvasElement, painel: HTMLElement) {
  const ctx = canvas.getContext('2d')!;
  let w = 0, h = 0, dpr = 1, ativo = false, nos: No[] = [], foco: No | null = null;
  // câmera: ponto do mundo (wx, wy) que aparece na âncora de tela (ax, ay), com escala s; tudo suavizado até o alvo
  const cam = { wx: 0, wy: 0, ax: 0, ay: 0, s: 1 };
  const alvoCam = { wx: 0, wy: 0, ax: 0, ay: 0, s: 1 };
  const t0 = performance.now();
  const agoraS = () => (performance.now() - t0) / 1000;
  const celular = () => innerWidth < 900;

  const centroBase = () => ({ x: celular() ? w / 2 : w * 0.6, y: celular() ? h * 0.56 : h / 2 + 20 });
  const raio = () => Math.min(w * (celular() ? 0.46 : 0.36), h * (celular() ? 0.34 : 0.42));
  function medir() {
    dpr = Math.min(2, devicePixelRatio || 1);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const c = centroBase();
    if (!foco) { alvoCam.ax = c.x; alvoCam.ay = c.y; }
    if (!cam.ax) { cam.ax = c.x; cam.ay = c.y; }
  }
  new ResizeObserver(medir).observe(canvas);

  function atualizar(r: Retrato) {
    const antigos = new Map(nos.map((n) => [n.a.id, n]));
    const porGrupo: Record<string, AlvoPublico[]> = {};
    r.alvos.forEach((a) => (porGrupo[a.grupo] ??= []).push(a));
    nos = [];
    for (const [g, lista] of Object.entries(porGrupo)) {
      lista.forEach((a, i) => {
        const velho = antigos.get(a.id);
        const n: No = velho ?? { a, ang: DESLOC[g] + (i / lista.length) * Math.PI * 2, anel: ANEIS[g], aceso: 0, ondas: [], pulsos: [], x: 0, y: 0 };
        if (velho && velho.a.status !== 'fora' && a.status === 'fora') n.ondas.push(agoraS());
        n.a = a;
        nos.push(n);
      });
    }
    if (foco) { foco = nos.find((n) => n.a.id === foco!.a.id) ?? null; if (foco) preencherPainel(foco.a); }
  }

  function pos(n: No, t: number) {
    const R = raio();
    const ang = n.ang + t * DERIVA[n.a.grupo];
    return { x: Math.cos(ang) * R * n.anel, y: Math.sin(ang) * R * n.anel, ang };
  }

  function desenhar() {
    requestAnimationFrame(desenhar);
    if (!ativo || !w) return;
    const t = agoraS();
    const R = raio();
    const base = centroBase();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    if (foco) { const p = pos(foco, t); alvoCam.wx = p.x; alvoCam.wy = p.y; }
    for (const k of ['wx', 'wy', 'ax', 'ay', 's'] as const) cam[k] += (alvoCam[k] - cam[k]) * 0.075;
    ctx.translate(cam.ax, cam.ay);
    ctx.scale(cam.s, cam.s);
    ctx.translate(-cam.wx, -cam.wy);
    // anéis e marcações
    for (const [g, f] of Object.entries(ANEIS)) {
      ctx.beginPath(); ctx.arc(0, 0, R * f, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(46,242,208,0.13)'; ctx.lineWidth = 1 / cam.s; ctx.stroke();
      ctx.save(); ctx.setLineDash([2, 10]); ctx.beginPath(); ctx.arc(0, 0, R * f + 7, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(46,242,208,0.07)'; ctx.stroke(); ctx.restore();
      ctx.font = `600 ${(9.5 / Math.sqrt(cam.s)).toFixed(1)}px JetBrains Mono`; ctx.fillStyle = COR_GRUPO[g] + '88'; ctx.textAlign = 'center';
      ctx.fillText(ROT_ANEL[g], 0, -R * f - 10);
    }
    ctx.strokeStyle = 'rgba(46,242,208,0.06)';
    ctx.beginPath(); ctx.moveTo(-R * 1.05, 0); ctx.lineTo(R * 1.05, 0); ctx.moveTo(0, -R * 1.05); ctx.lineTo(0, R * 1.05); ctx.stroke();
    // feixe
    const angF = ((t % VOLTA) / VOLTA) * Math.PI * 2 - Math.PI / 2;
    const cone = (ctx as any).createConicGradient ? ctx.createConicGradient(angF - 0.9, 0, 0) : null;
    if (cone) {
      cone.addColorStop(0, 'rgba(46,242,208,0)'); cone.addColorStop(0.143, 'rgba(46,242,208,0.22)'); cone.addColorStop(0.1432, 'rgba(46,242,208,0)'); cone.addColorStop(1, 'rgba(46,242,208,0)');
      ctx.fillStyle = cone;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R * 1.02, angF - 0.9, angF); ctx.closePath(); ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(angF) * R * 1.02, Math.sin(angF) * R * 1.02);
    ctx.strokeStyle = 'rgba(120,255,230,0.85)'; ctx.lineWidth = 1.6 / cam.s; ctx.shadowColor = '#2ef2d0'; ctx.shadowBlur = 12; ctx.stroke(); ctx.shadowBlur = 0;
    // posições + varredura
    for (const n of nos) {
      const p = pos(n, t);
      n.x = p.x; n.y = p.y;
      let dif = ((angF - Math.atan2(p.y, p.x)) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      if (dif < 0.06 && n.aceso < 0.5) { n.aceso = 1; n.pulsos.push(t); }
      n.aceso = Math.max(0, n.aceso - 0.012);
      n.pulsos = n.pulsos.filter((s) => t - s < 0.7);
      if (n.a.status === 'fora' && (n.ondas.length === 0 || t - n.ondas[n.ondas.length - 1] > 1.3)) n.ondas.push(t);
      n.ondas = n.ondas.filter((s) => t - s < 2.2);
    }
    // linhas centro → nó e dependências
    for (const n of nos) {
      const fora = n.a.status === 'fora';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(n.x, n.y);
      ctx.strokeStyle = fora ? 'rgba(255,61,110,0.5)' : `rgba(46,242,208,${0.05 + n.aceso * 0.25})`;
      ctx.lineWidth = (fora ? 1.4 : 1) / cam.s;
      if (fora) ctx.setLineDash([5, 6]);
      ctx.stroke(); ctx.setLineDash([]);
      for (const dep of n.a.dependeDe) {
        const d = nos.find((x) => x.a.id === dep);
        if (!d) continue;
        const ruim = d.a.status === 'fora';
        ctx.beginPath(); ctx.moveTo(n.x, n.y);
        ctx.quadraticCurveTo((n.x + d.x) / 2 * 0.82, (n.y + d.y) / 2 * 0.82, d.x, d.y);
        ctx.strokeStyle = ruim ? 'rgba(255,61,110,0.85)' : 'rgba(255,61,216,0.28)';
        ctx.lineWidth = (ruim ? 2 : 1) / cam.s; ctx.setLineDash(ruim ? [] : [3, 5]); ctx.stroke(); ctx.setLineDash([]);
      }
      for (const s of n.pulsos) {
        const k = (t - s) / 0.7;
        ctx.beginPath(); ctx.arc(n.x * k, n.y * k, 2.4 / Math.sqrt(cam.s), 0, Math.PI * 2);
        ctx.fillStyle = fora ? '#ff3d6e' : '#9ffff0'; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 10; ctx.fill(); ctx.shadowBlur = 0;
      }
    }
    // centro (Radar)
    const pulsoC = 1 + 0.08 * Math.sin(t * 3);
    ctx.beginPath(); ctx.arc(0, 0, 9 * pulsoC, 0, Math.PI * 2); ctx.fillStyle = '#2ef2d0'; ctx.shadowColor = '#2ef2d0'; ctx.shadowBlur = 26; ctx.fill(); ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(46,242,208,0.5)'; ctx.lineWidth = 1 / cam.s; ctx.stroke();
    ctx.font = '600 10px JetBrains Mono'; ctx.fillStyle = '#e6f6f3'; ctx.textAlign = 'center'; ctx.fillText('RADAR · BAURU', 0, 34);
    // nós
    for (const n of nos) {
      const cor = COR_STATUS[n.a.status];
      const fora = n.a.status === 'fora';
      const tremor = fora ? 2.2 : 0;
      const x = n.x + (Math.random() - 0.5) * tremor, y = n.y + (Math.random() - 0.5) * tremor;
      const resp = 1 + 0.14 * Math.sin(t * 2.2 + n.ang * 3) + n.aceso * 0.35;
      for (const s of n.ondas) {
        const k = (t - s) / 2.2;
        ctx.beginPath(); ctx.arc(x, y, 8 + k * 46, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255,61,110,${0.75 * (1 - k)})`; ctx.lineWidth = (2.4 * (1 - k) + 0.4) / cam.s; ctx.stroke();
      }
      const halo = ctx.createRadialGradient(x, y, 0, x, y, 22 * resp);
      halo.addColorStop(0, cor + (fora ? 'aa' : '66')); halo.addColorStop(1, cor + '00');
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, 22 * resp, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, 8.5 * resp, 0, Math.PI * 2); ctx.strokeStyle = COR_GRUPO[n.a.grupo]; ctx.lineWidth = 1.4 / cam.s; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, 4.6 * resp, 0, Math.PI * 2); ctx.fillStyle = cor; ctx.shadowColor = cor; ctx.shadowBlur = 14 + n.aceso * 16; ctx.fill(); ctx.shadowBlur = 0;
      if (foco === n) { ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1 / cam.s; ctx.setLineDash([2, 3]); ctx.stroke(); ctx.setLineDash([]); }
      const mostrarRot = !celular() || fora || foco === n;
      if (mostrarRot) {
        ctx.textAlign = 'center';
        const fs = 1 / Math.sqrt(cam.s);
        ctx.font = `600 ${(11 * fs).toFixed(1)}px Space Grotesk`; ctx.fillStyle = fora ? '#ff8fab' : 'rgba(230,246,243,0.92)';
        ctx.fillText(n.a.nome, x, y + 24 * fs);
        ctx.font = `${(10 * fs).toFixed(1)}px JetBrains Mono`; ctx.fillStyle = fora ? '#ff3d6e' : 'rgba(138,163,173,0.9)';
        ctx.fillText(fora ? 'FORA' : fmtMs(n.a.latenciaMs), x, y + 37 * fs);
      }
    }
    ctx.restore();
    void base;
  }
  requestAnimationFrame(desenhar);

  function noEm(mx: number, my: number): No | null {
    const wx = (mx - cam.ax) / cam.s + cam.wx, wy = (my - cam.ay) / cam.s + cam.wy;
    let melhor: No | null = null, dist = 26 / cam.s + 6;
    for (const n of nos) { const d = Math.hypot(n.x - wx, n.y - wy); if (d < dist) { dist = d; melhor = n; } }
    return melhor;
  }

  function preencherPainel(a: AlvoPublico) {
    const max = Math.max(1, ...a.ultimas.filter((v): v is number => v !== null));
    const barras = a.ultimas.length
      ? a.ultimas.map((v) => (v === null ? '<i class="falha" style="height:18%"></i>' : `<i style="height:${Math.max(6, (v / max) * 100).toFixed(0)}%" title="${v} ms"></i>`)).join('')
      : '<i class="vazio" style="height:100%"></i>';
    const dias = a.dias.slice(-30).map((d) => `<i class="${d.pct === null ? 'd-sem' : d.pct < 95 ? 'd-fora' : d.pct < 99.5 ? 'd-degradado' : ''}" title="${d.d}: ${d.pct === null ? 'sem dados' : fmtPct(d.pct) + '%'}"></i>`).join('');
    painel.innerHTML = `
      <button class="fechar" aria-label="Fechar">×</button>
      <span class="chip ${a.status}">${NOME_STATUS[a.status]}</span>
      <h3 style="margin-top:12px">${esc(a.nome)}</h3>
      <p class="host">${esc(a.host)} · ${esc(NOME_GRUPO[a.grupo])}</p>
      <div class="metricas">
        <div><b>${fmtMs(a.latenciaMs)}</b><span>agora</span></div>
        <div><b>${fmtPct(a.uptime24h, 1)}%</b><span>24 h</span></div>
        <div><b>${fmtPct(a.uptime7d, 1)}%</b><span>7 dias</span></div>
      </div>
      <p class="rotulo-mini">últimas ${a.ultimas.length} checagens · latência</p>
      <div class="barras-neon">${barras}</div>
      <p class="rotulo-mini">últimos 30 dias</p>
      <div class="dias mini">${dias}</div>
      ${a.motivo ? `<p class="motivo">${a.codigo === null ? 'sem resposta' : 'HTTP ' + a.codigo} · ${esc(a.motivo)}</p>` : ''}`;
    painel.querySelector('.fechar')!.addEventListener('click', () => focar(null));
  }

  function focar(id: string | null) {
    const n = id ? nos.find((x) => x.a.id === id) ?? null : null;
    const base = centroBase();
    if (!n) {
      if (!foco) return;
      foco = null;
      document.querySelector('.orbitas-copy')?.classList.remove('some');
      Object.assign(alvoCam, { wx: 0, wy: 0, ax: base.x, ay: base.y, s: 1 });
      gsap.to(painel, { autoAlpha: 0, x: 30, duration: 0.3, onComplete: () => { painel.hidden = true; } });
      return;
    }
    foco = n;
    document.querySelector('.orbitas-copy')?.classList.add('some');
    Object.assign(alvoCam, { ax: celular() ? w / 2 : w * 0.36, ay: celular() ? h * 0.3 : h / 2, s: celular() ? 1.9 : 2.3 });
    preencherPainel(n.a);
    painel.hidden = false;
    gsap.fromTo(painel, { autoAlpha: 0, x: 30 }, { autoAlpha: 1, x: 0, duration: 0.5, delay: 0.25, ease: 'power3.out' });
    gsap.fromTo(painel.querySelectorAll('.barras-neon i'), { scaleY: 0 }, { scaleY: 1, duration: 0.6, stagger: 0.012, delay: 0.45, ease: 'power2.out' });
  }

  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    const n = noEm(e.clientX - r.left, e.clientY - r.top);
    if (n) focar(n.a.id); else focar(null);
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    canvas.style.cursor = noEm(e.clientX - r.left, e.clientY - r.top) ? 'pointer' : 'crosshair';
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') focar(null); });

  return { atualizar, focar, ativar: (v: boolean) => { ativo = v; if (v) medir(); else if (foco) focar(null); }, temFoco: () => !!foco };
}
