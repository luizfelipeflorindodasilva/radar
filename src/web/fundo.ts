// Fundo: grade sutil em perspectiva + partículas flutuando (canvas 2D).
export function iniciarFundo(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w = 0, h = 0, dpr = 1;
  type P = { x: number; y: number; vx: number; vy: number; r: number; a: number };
  let ps: P[] = [];
  const medir = () => {
    dpr = Math.min(2, devicePixelRatio || 1);
    w = innerWidth; h = innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(110, (w * h) / 14000));
    ps = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 0.12, vy: -0.04 - Math.random() * 0.12, r: 0.5 + Math.random() * 1.4, a: 0.15 + Math.random() * 0.5 }));
  };
  medir();
  addEventListener('resize', medir);
  let t = 0;
  const quadro = () => {
    t += 1;
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w * 0.7, h * 0.35, 0, w * 0.7, h * 0.35, Math.max(w, h) * 0.8);
    g.addColorStop(0, 'rgba(25, 184, 255, 0.07)'); g.addColorStop(0.45, 'rgba(46, 242, 208, 0.03)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // grade
    const passo = 56, desloc = reduzir ? 0 : (t * 0.15) % passo;
    ctx.lineWidth = 1;
    for (let x = -passo + desloc; x < w + passo; x += passo) {
      ctx.strokeStyle = 'rgba(46, 242, 208, 0.035)';
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = -passo + desloc; y < h + passo; y += passo) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    // cruzinhas nos cruzamentos
    ctx.fillStyle = 'rgba(46, 242, 208, 0.09)';
    for (let x = -passo + desloc; x < w + passo; x += passo * 2) for (let y = -passo + desloc; y < h + passo; y += passo * 2) ctx.fillRect(x - 1, y - 1, 2, 2);
    // partículas
    for (const p of ps) {
      if (!reduzir) { p.x += p.vx; p.y += p.vy; }
      if (p.y < -5) { p.y = h + 5; p.x = Math.random() * w; }
      if (p.x < -5) p.x = w + 5; if (p.x > w + 5) p.x = -5;
      const brilho = p.a * (0.6 + 0.4 * Math.sin(t * 0.02 + p.x));
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(120, 255, 230, ${brilho})`;
      ctx.shadowColor = 'rgba(46, 242, 208, 0.8)'; ctx.shadowBlur = 6;
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    // vinheta
    const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
    v.addColorStop(0, 'rgba(4,6,11,0)'); v.addColorStop(1, 'rgba(4,6,11,0.85)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
    requestAnimationFrame(quadro);
  };
  requestAnimationFrame(quadro);
}
