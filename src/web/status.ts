// Cena 5: página pública de status com barrinhas dos últimos 90 dias.
import { esc, fmtHora, fmtPct, NOME_GRUPO, NOME_STATUS, type Retrato } from './dados';

export function iniciarStatus(lista: HTMLElement, resumo: HTMLElement) {
  function atualizar(r: Retrato) {
    const grupos = ['brasil', 'dev', 'projetos', 'demo'];
    lista.innerHTML = grupos.map((g) => {
      const alvos = r.alvos.filter((a) => a.grupo === g);
      if (!alvos.length) return '';
      return `<div class="grupo-status"><h3>${NOME_GRUPO[g]}</h3>${alvos.map((a) => {
        const dias = a.dias.filter((d) => d.pct !== null);
        const media = dias.length ? dias.reduce((s, d) => s + (d.pct ?? 0), 0) / dias.length : null;
        const barras = a.dias.map((d) => `<i class="${d.pct === null ? 'd-sem' : d.pct < 95 ? 'd-fora' : d.pct < 99.5 ? 'd-degradado' : ''}" title="${/^\d{4}-\d{2}-\d{2}$/.test(d.d) ? d.d.split('-').reverse().join('/') : d.d} · ${d.pct === null ? 'sem dados' : fmtPct(d.pct) + '%'}"></i>`).join('');
        return `<div class="linha-status"><div><strong>${esc(a.nome)}</strong><small>${esc(a.host)}</small></div><span class="chip ${a.status}">${NOME_STATUS[a.status]}</span><div class="dias">${barras}</div><span class="pct">${media === null ? '—' : fmtPct(media) + '%'}</span></div>`;
      }).join('')}</div>`;
    }).join('');
    const fora = r.alvos.filter((a) => a.status === 'fora' && a.grupo !== 'demo');
    resumo.textContent = r.origemFalhou
      ? 'Falha na origem das checagens: os dados desta rodada foram descartados.'
      : `${fora.length ? `${fora.length} fora agora` : 'Todos os serviços reais operando'} · última checagem ${r.ultimaRodada ? fmtHora(r.ultimaRodada) : '—'}`;
  }
  return { atualizar };
}
