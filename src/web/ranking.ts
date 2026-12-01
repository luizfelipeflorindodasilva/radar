// Cena 3: ranking em cards que se reordenam com animação (técnica FLIP).
import gsap from 'gsap';
import { esc, fmtMs, fmtPct, type AlvoPublico, type Retrato } from './dados';

type Ordem = 'uptime' | 'rapida' | 'lenta';
export function iniciarRanking(lista: HTMLElement, botoes: NodeListOf<HTMLButtonElement>) {
  let ordem: Ordem = 'uptime';
  let ultimo: Retrato | null = null;
  const cards = new Map<string, HTMLLIElement>();

  const ordenar = (a: AlvoPublico[]) => {
    const ms = (x: AlvoPublico) => x.mediaMs24h ?? Number.MAX_SAFE_INTEGER;
    if (ordem === 'rapida') return [...a].sort((x, y) => ms(x) - ms(y));
    if (ordem === 'lenta') return [...a].sort((x, y) => (y.mediaMs24h ?? -1) - (x.mediaMs24h ?? -1));
    return [...a].sort((x, y) => (y.uptime7d ?? -1) - (x.uptime7d ?? -1) || ms(x) - ms(y));
  };

  function render(r: Retrato) {
    ultimo = r;
    const alvos = ordenar(r.alvos.filter((a) => a.grupo !== 'demo'));
    const maxMs = Math.max(1, ...alvos.map((a) => a.mediaMs24h ?? 0));
    const antes = new Map([...cards].map(([id, el]) => [id, el.getBoundingClientRect()]));
    alvos.forEach((a, i) => {
      let li = cards.get(a.id);
      if (!li) { li = document.createElement('li'); cards.set(a.id, li); }
      const valor = ordem === 'uptime' ? `${fmtPct(a.uptime7d)}%` : fmtMs(a.mediaMs24h);
      const sub = ordem === 'uptime' ? `${fmtMs(a.mediaMs24h)} média` : `${fmtPct(a.uptime7d)}% em 7 dias`;
      const medida = ordem === 'uptime' ? Math.max(3, ((a.uptime7d ?? 95) - 95) * 20) : a.mediaMs24h ? (ordem === 'rapida' ? Math.max(4, 100 - (a.mediaMs24h / maxMs) * 96) : (a.mediaMs24h / maxMs) * 100) : 0;
      li.className = `card${i < 3 ? ' top' : ''}${a.status === 'fora' ? ' fora' : ''}`;
      li.innerHTML = `<span class="pos">#${i + 1}</span><h4>${esc(a.nome)}</h4><p class="sub">${esc(a.host)}</p>
        <div class="linha"><b>${valor}</b><span>${sub}</span></div><div class="medidor"><i style="width:${medida.toFixed(1)}%"></i></div>`;
      lista.append(li);
    });
    // FLIP: inverte a diferença de posição e anima até o lugar novo
    for (const [id, el] of cards) {
      const r0 = antes.get(id);
      if (!r0) continue;
      const r1 = el.getBoundingClientRect();
      const dx = r0.left - r1.left, dy = r0.top - r1.top;
      if (dx || dy) gsap.fromTo(el, { x: dx, y: dy }, { x: 0, y: 0, duration: 0.8, ease: 'power3.inOut', clearProps: 'transform' });
    }
    lista.querySelectorAll<HTMLElement>('.medidor i').forEach((i) => gsap.from(i, { width: 0, duration: 0.9, ease: 'power2.out' }));
  }

  botoes.forEach((b) => b.addEventListener('click', () => {
    ordem = b.dataset.ordem as Ordem;
    botoes.forEach((x) => x.classList.toggle('ativo', x === b));
    if (ultimo) render(ultimo);
  }));
  return { atualizar: render };
}
