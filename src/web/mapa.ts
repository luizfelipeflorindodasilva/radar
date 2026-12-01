// Cena 1: mapa do Brasil em SVG com as APIs pulsando e arcos saindo de Bauru (origem das checagens).
import { ORIGEM } from '../core/alvos';
import { COR_STATUS, esc, NOME_STATUS, type Retrato } from './dados';

// Contorno simplificado do Brasil (lon, lat), desenhado à mão a partir de pontos de referência da fronteira e do litoral.
const CONTORNO: [number, number][] = [
  [-51.6, 4.2], [-50.8, 1.8], [-49.9, 1.7], [-48.5, -0.2], [-47.2, -0.6], [-44.9, -1.3], [-43.4, -2.4], [-41.5, -2.9], [-39.9, -2.9], [-38.5, -3.7],
  [-37.2, -4.8], [-35.5, -5.1], [-34.8, -7.1], [-35.1, -9.0], [-36.4, -10.5], [-37.6, -12.0], [-38.9, -13.0], [-39.1, -15.0], [-39.2, -17.6], [-39.8, -19.6],
  [-40.9, -21.9], [-42.0, -22.9], [-44.6, -23.3], [-46.9, -24.3], [-48.5, -25.9], [-48.6, -28.3], [-49.8, -29.3], [-51.2, -31.0], [-52.4, -32.6], [-53.4, -33.7],
  [-53.6, -32.6], [-55.0, -31.4], [-56.0, -30.8], [-57.6, -30.2], [-55.9, -28.3], [-54.3, -27.0], [-53.8, -25.6], [-54.6, -25.5], [-54.3, -24.0], [-55.4, -23.9],
  [-55.7, -22.6], [-57.9, -22.1], [-57.6, -20.0], [-58.2, -19.8], [-58.2, -17.6], [-60.2, -16.2], [-60.5, -13.8], [-62.2, -13.1], [-63.4, -12.4], [-65.0, -11.9],
  [-65.4, -9.8], [-67.2, -10.4], [-68.6, -11.1], [-70.6, -11.0], [-70.6, -9.5], [-72.9, -9.4], [-73.9, -7.5], [-73.0, -5.3], [-70.4, -4.0], [-69.9, -1.2],
  [-69.4, 1.2], [-67.3, 2.1], [-66.8, 1.2], [-65.4, 0.7], [-63.4, 2.2], [-64.0, 3.9], [-62.7, 4.0], [-60.7, 5.2], [-59.9, 4.4], [-58.0, 4.0],
  [-56.0, 1.9], [-54.0, 2.3], [-52.9, 2.2],
];
const LON0 = -75, LON1 = -33, LAT0 = 6.5, LAT1 = -35;
const W = 620, ESC = W / (LON1 - LON0), K = Math.cos((15 * Math.PI) / 180);
const H = Math.round((LAT0 - LAT1) * ESC / K);
const proj = (lon: number, lat: number): [number, number] => [(lon - LON0) * ESC, ((LAT0 - lat) * ESC) / K];
const NS = 'http://www.w3.org/2000/svg';
const el = (tag: string, attrs: Record<string, string | number> = {}) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v)); return e; };

export function iniciarMapa(svg: SVGSVGElement, aoClicar: (id: string) => void) {
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const caminho = 'M' + CONTORNO.map(([lo, la]) => proj(lo, la).map((n) => n.toFixed(1)).join(',')).join('L') + 'Z';
  svg.innerHTML = `
    <defs>
      <filter id="brilho" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <radialGradient id="preenche-br" cx="60%" cy="55%" r="70%"><stop offset="0" stop-color="#0d3a3a" stop-opacity="0.55"/><stop offset="1" stop-color="#061018" stop-opacity="0.2"/></radialGradient>
      <pattern id="pontos-br" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.05" fill="#2ef2d0"/></pattern>
      <clipPath id="recorte-br"><path d="${caminho}"/></clipPath>
    </defs>
    <path class="contorno" d="${caminho}"/>
    <rect class="pontilhado" x="0" y="0" width="${W}" height="${H}" clip-path="url(#recorte-br)"/>
    <g id="arcos"></g><g id="pulsos"></g><g id="apis"></g>`;
  const [ox, oy] = proj(ORIGEM.lon, ORIGEM.lat);
  const origem = el('g', { class: 'origem' });
  origem.append(el('circle', { class: 'anel', cx: ox, cy: oy, r: 10, 'stroke-width': 1.2 }), el('circle', { class: 'anel', cx: ox, cy: oy, r: 10, 'stroke-width': 1.2, style: 'animation-delay:1.6s' }), el('circle', { cx: ox, cy: oy, r: 5, fill: '#2ef2d0', filter: 'url(#brilho)' }));
  const rot = el('text', { x: ox + 10, y: oy - 9, fill: '#e6f6f3', 'font-family': 'JetBrains Mono', 'font-size': 11, 'font-weight': 600 });
  rot.textContent = 'Bauru · origem';
  origem.append(rot);
  svg.append(origem);

  const arcos = svg.querySelector('#arcos')!, pulsos = svg.querySelector('#pulsos')!, apis = svg.querySelector('#apis')!;
  let desenhado = '';
  const caminhoArco = (x: number, y: number) => { const mx = (ox + x) / 2, my = (oy + y) / 2 - Math.hypot(x - ox, y - oy) * 0.28; return `M${ox},${oy} Q${mx},${my} ${x},${y}`; };

  function atualizar(r: Retrato) {
    const chave = r.alvos.map((a) => a.id).join();
    if (chave !== desenhado) {
      desenhado = chave;
      arcos.innerHTML = pulsos.innerHTML = apis.innerHTML = '';
      r.alvos.forEach((a, i) => {
        const [x, y] = proj(a.lon, a.lat);
        const d = caminhoArco(x, y);
        arcos.append(el('path', { class: 'arco', d, 'data-id': a.id }));
        const p = el('path', { class: 'pulso-arco', d, 'data-id': a.id, pathLength: 100, 'stroke-dasharray': '6 100', 'stroke-dashoffset': 106 });
        p.innerHTML = `<animate attributeName="stroke-dashoffset" values="106;0" dur="2.4s" begin="${(i * 0.37).toFixed(2)}s" repeatCount="indefinite"/>`;
        pulsos.append(p);
        const g = el('g', { class: 'api', 'data-id': a.id, tabindex: 0, role: 'button' });
        g.append(el('circle', { class: 'onda', cx: x, cy: y, r: 6, style: `animation-delay:${(i * 0.31).toFixed(2)}s` }), el('circle', { class: 'nucleo', cx: x, cy: y, r: 4.2, filter: 'url(#brilho)' }));
        const t = el('text', { x: x + 8, y: y + 3.5 });
        g.append(t);
        g.addEventListener('click', () => aoClicar(a.id));
        g.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter') aoClicar(a.id); });
        apis.append(g);
      });
    }
    for (const a of r.alvos) {
      const cor = COR_STATUS[a.status];
      const g = apis.querySelector(`[data-id="${a.id}"]`)!;
      g.querySelector('.nucleo')!.setAttribute('fill', cor);
      g.querySelector('.onda')!.setAttribute('stroke', cor);
      g.classList.toggle('rotulo', a.status === 'fora');
      g.querySelector('text')!.textContent = `${a.nome} · ${a.status === 'fora' ? 'FORA' : a.latenciaMs !== null ? a.latenciaMs + ' ms' : NOME_STATUS[a.status]}`;
      g.setAttribute('aria-label', esc(`${a.nome}: ${NOME_STATUS[a.status]}`));
      arcos.querySelector(`[data-id="${a.id}"]`)!.classList.toggle('fora', a.status === 'fora');
      pulsos.querySelector(`[data-id="${a.id}"]`)!.classList.toggle('fora', a.status === 'fora');
    }
  }
  return { atualizar };
}
