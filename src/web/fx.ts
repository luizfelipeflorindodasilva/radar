// Estado compartilhado dos efeitos visuais opcionais (painel "Efeitos").
export type Config = {
  interativo: boolean; // partículas reagem ao mouse, constelação e pings no clique
  cursor: boolean; // cursor neon
  tilt: boolean; // cartões 3D com reflexo
  decodificar: boolean; // títulos "decodificando" ao entrar na cena
  aurora: boolean; // cores em ciclo
  densidade: number; // 0.4 a 2
};

const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const toque = matchMedia('(pointer: coarse)').matches;

const PADRAO: Config = { interativo: !reduzir, cursor: !toque && !reduzir, tilt: !toque && !reduzir, decodificar: !reduzir, aurora: false, densidade: 1 };
const CHAVE = 'radar-efeitos';

function carregar(): Config {
  try {
    const s = localStorage.getItem(CHAVE);
    return s ? { ...PADRAO, ...JSON.parse(s) } : { ...PADRAO };
  } catch {
    return { ...PADRAO };
  }
}

export const fx = {
  cfg: carregar(),
  mouse: { x: -9999, y: -9999, ativo: false },
  pings: [] as { x: number; y: number; t0: number; cor: number }[],
  ouvintes: [] as ((c: Config) => void)[],
};

export function mudar(parcial: Partial<Config>) {
  Object.assign(fx.cfg, parcial);
  try { localStorage.setItem(CHAVE, JSON.stringify(fx.cfg)); } catch { /* modo privado */ }
  fx.ouvintes.forEach((f) => f(fx.cfg));
}

export function restaurar() { mudar({ ...PADRAO }); }

/** Matiz atual: ciano fixo, ou girando no modo aurora. */
export function matiz(t: number, desloc = 0) {
  return fx.cfg.aurora ? (168 + t * 0.12 + desloc) % 360 : 168 + desloc * 0.08;
}
