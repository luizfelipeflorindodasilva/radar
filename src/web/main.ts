import gsap from 'gsap';
import './estilo.css';
import { iniciarApresentacao } from './apresentacao';
import { iniciarCenas } from './cenas';
import { aoAtualizar, buscar, emSimulacao, fmtMs, fmtPct } from './dados';
import { iniciarEfeitos } from './efeitos';
import { iniciarFundo } from './fundo';
import { iniciarIncidentes } from './incidentes';
import { iniciarMapa } from './mapa';
import { iniciarOrbitas } from './orbitas';
import { iniciarRanking } from './ranking';
import { iniciarStatus } from './status';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

iniciarFundo($('fundo'));
const efeitos = iniciarEfeitos();
const orbitas = iniciarOrbitas($<HTMLCanvasElement>('radar'), $('painel-no'));
const cenas = iniciarCenas((i) => { orbitas.ativar(i === 1); efeitos.entrouNaCena(document.querySelectorAll<HTMLElement>('.cena')[i]); });
const mapa = iniciarMapa(document.getElementById('mapa') as unknown as SVGSVGElement, (id) => { cenas.ir(1); setTimeout(() => orbitas.focar(id), 900); });
const ranking = iniciarRanking($('lista-ranking'), document.querySelectorAll('.alternar button'));
const apresentacao = { rodar: () => {} };
const incidentes = iniciarIncidentes($('chips-inc'), $('linha-tempo'), $('laudo'), () => apresentacao.rodar());
const status = iniciarStatus($('lista-status'), $('resumo-status'));
Object.assign(apresentacao, iniciarApresentacao($<HTMLButtonElement>('btn-apresentar'), {
  ir: cenas.ir, bloquear: cenas.bloquear, focar: orbitas.focar, reiniciarIncidentes: incidentes.reiniciar,
}));

let geralMostrado = 0;
aoAtualizar((r) => {
  mapa.atualizar(r);
  orbitas.atualizar(r);
  ranking.atualizar(r);
  incidentes.atualizar(r);
  status.atualizar(r);
  const reais = r.alvos.filter((a) => a.grupo !== 'demo');
  const geral = r.resumo.disponibilidade24h;
  if (geral !== null && geral !== geralMostrado) {
    const o = { v: geralMostrado };
    gsap.to(o, { v: geral, duration: geralMostrado ? 0.8 : 2.2, ease: 'power3.out', onUpdate: () => { $('geral').textContent = fmtPct(o.v); } });
    geralMostrado = geral;
  }
  $('st-monitorados').textContent = String(r.resumo.monitorados);
  $('st-fora').textContent = String(r.alvos.filter((a) => a.status === 'fora').length);
  const rapida = [...reais].filter((a) => a.mediaMs24h !== null).sort((a, b) => a.mediaMs24h! - b.mediaMs24h!)[0];
  $('st-rapida').textContent = rapida ? `${rapida.nome.split(' · ')[0]} ${fmtMs(rapida.mediaMs24h)}` : '—';
});

const aoVivo = $('ao-vivo');
async function ciclo() {
  const ok = await buscar();
  aoVivo.classList.toggle('erro', !ok);
  aoVivo.querySelector('b')!.textContent = ok ? (emSimulacao() ? 'simulação' : 'ao vivo · a cada 5 min') : 'sem conexão com a API';
}
ciclo();
setInterval(ciclo, 30_000);
