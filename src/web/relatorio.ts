// Página do relatório mensal (/relatorio).
import './relatorio.css';
import type { Relatorio } from '../core/relatorio';

type Lista = { fechados: { mes: string; titulo: string }[]; atual: { mes: string; titulo: string }; temaAtual: { nome: string; porque: string; servicos: string[] } };

const $ = (id: string) => document.getElementById(id)!;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const pct = (v: number | null) => (v === null ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const dur = (min: number) => (min < 60 ? `${Math.round(min)} min` : `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')} min`);
const quando = (t: number) => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
const dia = (d: string) => d.split('-').reverse().slice(0, 2).join('/');
const cor = (v: number) => (v >= 99.5 ? 'ok' : v >= 98 ? 'degradado' : 'fora');
const largura = (v: number) => Math.max(2, Math.min(100, ((v - 90) / 10) * 100)); // escala de 90% a 100%
const NOME_GRUPO: Record<string, string> = { brasil: 'Brasil', dev: 'Dev', projetos: 'Projeto' };

function desenhar(r: Relatorio) {
  const s = r.resumo;
  const tema = r.servicos.filter((x) => x.tema);
  $('conteudo').innerHTML = `
    <section class="capa">
      <p class="eyebrow">Relatório mensal · ${esc(r.titulo)} ${r.parcial ? '<span class="selo">parcial · atualiza a cada 5 min</span>' : '<span class="selo fechado">fechado</span>'}</p>
      <h1><span class="num">${pct(s.disponibilidade)}</span><small>% de disponibilidade média</small></h1>
      <p class="lead">${esc(r.texto[0] ?? '')}</p>
      <ul class="kpis">
        <li><b>${s.checagens.toLocaleString('pt-BR')}</b><span>checagens</span></li>
        <li><b>${s.servicos}</b><span>serviços</span></li>
        <li><b>${s.incidentes}</b><span>incidentes confirmados</span></li>
        <li><b>${s.mttrMin === null ? '—' : dur(s.mttrMin)}</b><span>tempo médio de recuperação</span></li>
      </ul>
    </section>

    <section class="tema">
      <div>
        <p class="eyebrow">Tema do mês</p>
        <h2>${esc(r.tema.nome)}</h2>
        <p>${esc(r.tema.porque[0].toUpperCase() + r.tema.porque.slice(1))}.</p>
        <p class="servicos-tema">${tema.length ? tema.map((x) => `<span class="${cor(x.disponibilidade)}">${esc(x.nome)} · ${pct(x.disponibilidade)}%</span>`).join('') : '<span>sem dados do tema neste mês</span>'}</p>
      </div>
      <div class="proximo">
        <p class="eyebrow">Próximo mês</p>
        <h3>${esc(r.proximoTema.nome)}</h3>
        <p>${esc(r.proximoTema.porque[0].toUpperCase() + r.proximoTema.porque.slice(1))}.</p>
      </div>
    </section>

    <section class="analise">
      <h2>Análise do mês</h2>
      ${r.texto.slice(1).map((p) => `<p>${esc(p)}</p>`).join('')}
      <p class="fonte">${r.fonteTexto === 'regras' ? 'Texto gerado pelas regras do Radar a partir dos números abaixo.' : `Texto redigido por IA (${r.fonteTexto === 'claude' ? 'Claude' : 'Groq'}) só com os números abaixo.`}</p>
    </section>

    <section class="tabela">
      <h2>Serviço por serviço</h2>
      <p class="escala"><span>90%</span><span>barra: disponibilidade no mês</span><span>100%</span></p>
      <ol>
        ${r.servicos.map((x) => `
          <li>
            <span class="nome">${esc(x.nome)}${x.tema ? '<i class="tag">tema</i>' : ''}<small>${NOME_GRUPO[x.grupo] ?? ''} · ${x.diasMonitorados} dia${x.diasMonitorados > 1 ? 's' : ''}</small></span>
            <span class="barra"><i class="${cor(x.disponibilidade)}" style="width:${largura(x.disponibilidade)}%"></i></span>
            <b class="${cor(x.disponibilidade)}">${pct(x.disponibilidade)}%</b>
            <span class="ms">${x.mediaMs} ms</span>
            <span class="pior">${x.piorDia ? `pior dia ${dia(x.piorDia.d)} (${pct(x.piorDia.pct)}%)` : 'sem falhas'}</span>
          </li>`).join('')}
      </ol>
    </section>

    <section class="incidentes">
      <h2>Incidentes</h2>
      ${r.incidentes.length ? `<ol>${r.incidentes.map((i) => `
        <li>
          <b>${esc(i.nome)}</b>
          <span class="mono">${quando(i.inicio)} · ${dur(i.minutos)}${i.fim ? '' : ' · em aberto'}</span>
          <p>${esc(i.causa || 'Sem laudo registrado.')}</p>
        </li>`).join('')}</ol>` : '<p class="vazio">Nenhum incidente confirmado no período.</p>'}
    </section>
    <p class="gerado mono">Gerado em ${quando(r.geradoEm)}</p>`;
  document.title = `Radar · Relatório de ${r.titulo}`;
}

async function abrir(mes: string, lista: Lista) {
  $('meses').querySelectorAll('button').forEach((b) => b.classList.toggle('ativo', b.dataset.mes === mes));
  try {
    const resp = await fetch(`/api/relatorio?mes=${mes}`);
    if (!resp.ok) throw new Error(String(resp.status));
    desenhar((await resp.json()) as Relatorio);
  } catch {
    $('conteudo').innerHTML = `<p class="carregando">Não foi possível carregar o relatório de ${esc(lista.fechados.find((f) => f.mes === mes)?.titulo ?? mes)}.</p>`;
  }
  history.replaceState(null, '', `?mes=${mes}`);
}

async function iniciar() {
  let lista: Lista;
  try {
    lista = (await (await fetch('/api/relatorio')).json()) as Lista;
  } catch {
    $('conteudo').innerHTML = '<p class="carregando">Sem conexão com a API do Radar.</p>';
    return;
  }
  const meses = [...lista.fechados.map((f) => ({ ...f, parcial: false })), { ...lista.atual, parcial: true }].reverse();
  $('meses').innerHTML = meses.map((m) => `<button type="button" data-mes="${m.mes}">${esc(m.titulo.replace(' de ', ' '))}${m.parcial ? ' <small>parcial</small>' : ''}</button>`).join('');
  $('meses').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-mes]');
    if (b) abrir(b.dataset.mes!, lista);
  });
  const pedido = new URLSearchParams(location.search).get('mes');
  const padrao = lista.fechados.length ? lista.fechados[lista.fechados.length - 1].mes : lista.atual.mes;
  abrir(meses.some((m) => m.mes === pedido) ? pedido! : padrao, lista);
}
iniciar();
