// Fundo: grade sutil + partículas. Com "fundo interativo" ligado, as partículas
// fogem do mouse, formam uma constelação em volta dele e o clique solta um ping de radar.
import { fx, matiz } from './fx';

export function iniciarFundo(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w = 0, h = 0, dpr = 1;
  type P = { x: number; y: number; vx: number; vy: number; r: number; a: number; ox: number; oy: number; vida?: number };
  let ps: P[] = [];
  const nova = (x = Math.random() * w, y = Math.random() * h): P => ({ x, y, vx: (Math.random() - 0.5) * 0.12, vy: -0.04 - Math.random() * 0.12, r: 0.5 + Math.random() * 1.4, a: 0.15 + Math.random() * 0.5, ox: 0, oy: 0 });
  const popular = () => {
    const n = Math.round(Math.min(110, (w * h) / 14000) * fx.cfg.densidade);
    ps = ps.filter((p) => p.vida === undefined).slice(0, n);
    while (ps.length < n) ps.push(nova());
  };
  const medir = () => {
    dpr = Math.min(2, devicePixelRatio || 1);
    w = innerWidth; h = innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ps = [];
    popular();
  };
  medir();
  addEventListener('resize', medir);
  fx.ouvintes.push(popular);

  // ping: clique em área vazia (fora de botões, links e do radar) solta anéis e uma explosão de partículas
  addEventListener('pointerdown', (e) => {
    if (!fx.cfg.interativo) return;
    const alvo = e.target as HTMLElement;
    if (alvo.closest('button, a, input, label, canvas#radar, .card, .laudo, .linha-status, .painel-fx, .painel-no')) return;
    fx.pings.push({ x: e.clientX, y: e.clientY, t0: performance.now(), cor: matiz(t) });
    for (let k = 0; k < 18; k++) {
      const ang = (k / 18) * Math.PI * 2, vel = 1.2 + Math.random() * 2.2;
      ps.push({ ...nova(e.clientX, e.clientY), vx: Math.cos(ang) * vel, vy: Math.sin(ang) * vel, r: 1 + Math.random() * 1.6, a: 0.9, vida: 1 });
    }
  });

  let t = 0;
  const quadro = () => {
    t += 1;
    const cfg = fx.cfg, H = matiz(t), m = fx.mouse, inter = cfg.interativo && m.ativo;
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w * 0.7, h * 0.35, 0, w * 0.7, h * 0.35, Math.max(w, h) * 0.8);
    g.addColorStop(0, `hsla(${H + 30}, 100%, 55%, 0.07)`); g.addColorStop(0.45, `hsla(${H}, 88%, 56%, 0.03)`); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // holofote que segue o mouse
    if (inter) {
      const s = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, 260);
      s.addColorStop(0, `hsla(${H}, 90%, 60%, 0.09)`); s.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = s; ctx.fillRect(m.x - 260, m.y - 260, 520, 520);
    }
    // grade
    const passo = 56, desloc = reduzir ? 0 : (t * 0.15) % passo;
    ctx.lineWidth = 1;
    ctx.strokeStyle = `hsla(${H}, 88%, 56%, 0.035)`;
    for (let x = -passo + desloc; x < w + passo; x += passo) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = -passo + desloc; y < h + passo; y += passo) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    // cruzinhas: acendem perto do mouse
    for (let x = -passo + desloc; x < w + passo; x += passo) for (let y = -passo + desloc; y < h + passo; y += passo) {
      const d = inter ? Math.hypot(x - m.x, y - m.y) : 9999;
      const perto = d < 200 ? 1 - d / 200 : 0;
      if (!perto && ((x - desloc) / passo + (y - desloc) / passo) % 2) continue;
      const tam = 2 + perto * 2;
      ctx.fillStyle = `hsla(${H}, 88%, 60%, ${0.09 + perto * 0.5})`;
      ctx.fillRect(x - tam / 2, y - tam / 2, tam, tam);
    }
    // pings
    const agora = performance.now();
    fx.pings = fx.pings.filter((p) => agora - p.t0 < 1600);
    for (const p of fx.pings) {
      const k = (agora - p.t0) / 1600;
      for (const atraso of [0, 0.18, 0.36]) {
        const kk = k - atraso;
        if (kk <= 0 || kk >= 1) continue;
        ctx.beginPath(); ctx.arc(p.x, p.y, 8 + kk * 220, 0, Math.PI * 2);
        ctx.strokeStyle = `hsla(${p.cor}, 95%, 62%, ${(1 - kk) * 0.6})`; ctx.lineWidth = 1.5; ctx.stroke();
      }
    }
    // partículas
    const raio = 150;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      if (p.vida !== undefined) {
        p.vida -= 0.018; p.vx *= 0.96; p.vy *= 0.96;
        if (p.vida <= 0) { ps.splice(i, 1); continue; }
      }
      if (!reduzir) { p.x += p.vx; p.y += p.vy; }
      // repulsão suave do mouse (deslocamento elástico que volta sozinho)
      if (inter && !reduzir) {
        const dx = p.x + p.ox - m.x, dy = p.y + p.oy - m.y, d = Math.hypot(dx, dy);
        if (d < raio && d > 0.1) { const f = (1 - d / raio) * 3.2; p.ox += (dx / d) * f; p.oy += (dy / d) * f; }
      }
      p.ox *= 0.92; p.oy *= 0.92;
      if (p.y < -5) { p.y = h + 5; p.x = Math.random() * w; }
      if (p.x < -5) p.x = w + 5; if (p.x > w + 5) p.x = -5;
      const x = p.x + p.ox, y = p.y + p.oy;
      const brilho = (p.vida ?? 1) * p.a * (0.6 + 0.4 * Math.sin(t * 0.02 + p.x));
      ctx.beginPath(); ctx.arc(x, y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${matiz(t, p.x * 0.1)}, 100%, 74%, ${brilho})`;
      ctx.shadowColor = `hsla(${H}, 88%, 56%, 0.8)`; ctx.shadowBlur = 6;
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    // constelação: linhas entre o mouse e as partículas próximas
    if (inter) {
      const perto = ps.filter((p) => Math.hypot(p.x + p.ox - m.x, p.y + p.oy - m.y) < 190);
      ctx.lineWidth = 0.7;
      for (const p of perto) {
        const d = Math.hypot(p.x + p.ox - m.x, p.y + p.oy - m.y);
        ctx.strokeStyle = `hsla(${H}, 95%, 65%, ${(1 - d / 190) * 0.35})`;
        ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(p.x + p.ox, p.y + p.oy); ctx.stroke();
      }
      for (let a = 0; a < perto.length; a++) for (let b = a + 1; b < perto.length; b++) {
        const pa = perto[a], pb = perto[b], d = Math.hypot(pa.x + pa.ox - pb.x - pb.ox, pa.y + pa.oy - pb.y - pb.oy);
        if (d > 90) continue;
        ctx.strokeStyle = `hsla(${H}, 95%, 65%, ${(1 - d / 90) * 0.18})`;
        ctx.beginPath(); ctx.moveTo(pa.x + pa.ox, pa.y + pa.oy); ctx.lineTo(pb.x + pb.ox, pb.y + pb.oy); ctx.stroke();
      }
    }
    // vinheta
    const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
    v.addColorStop(0, 'rgba(4,6,11,0)'); v.addColorStop(1, 'rgba(4,6,11,0.85)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
    requestAnimationFrame(quadro);
  };
  requestAnimationFrame(quadro);
}
