// Exporta a PNG las piezas del perfil con Microsoft Edge sin interfaz (viene con Windows).
//
//   node fuentes/render.mjs            → banner (t = 65) y avatar
//   node fuentes/render.mjs banner 75  → solo el banner, con otro giro del planeta
//   node fuentes/render.mjs variantes  → hoja con varios giros, para elegir (fuentes/salida/)
//   node fuentes/vista-previa.mjs      → README como en GitHub, escritorio y móvil (fuentes/salida/)
//
// Escribe en assets/ (lo que se publica) y en fuentes/salida/ (lo que no se publica).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');

const EDGE = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].find((path) => existsSync(path));
if (!EDGE) throw new Error('No se encuentra Microsoft Edge.');

const PIECES = {
  banner: { page: 'banner.html', size: [1600, 600], out: join(root, 'assets', 'banner.png') },
  avatar: { page: 'avatar.svg', size: [500, 500], out: join(here, 'salida', 'avatar.png') },
  variantes: { page: 'variantes.html', size: [1640, 1260], out: join(here, 'salida', 'variantes.png') },
  'vista-escritorio': {
    page: 'salida/vista-previa.html?modo=escritorio',
    size: [1920, 1240],
    out: join(here, 'salida', 'vista-escritorio.png'),
  },
  'vista-movil': {
    page: 'salida/vista-previa.html?modo=movil',
    size: [780, 1480],
    out: join(here, 'salida', 'vista-movil.png'),
  },
};

/** Espera sin bloquear la CPU (Atomics.wait sobre un búfer propio). */
function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/**
 * msedge.exe devuelve el control enseguida y otro proceso termina la captura: se espera a que
 * el PNG exista y deje de crecer.
 */
function waitForFile(path, timeout = 60_000) {
  const start = Date.now();
  let lastSize = -1;
  while (Date.now() - start < timeout) {
    if (existsSync(path)) {
      const size = statSync(path).size;
      if (size > 0 && size === lastSize) return;
      lastSize = size;
    }
    sleep(500);
  }
  throw new Error(`Edge no ha escrito ${path}`);
}

export function render(name, t, out) {
  const piece = PIECES[name];
  if (!piece) throw new Error(`Pieza desconocida: ${name}`);
  const target = out ?? piece.out;
  mkdirSync(dirname(target), { recursive: true });
  rmSync(target, { force: true });
  const [page, query] = piece.page.split('?');
  const url = pathToFileURL(join(here, page));
  if (query) url.search = `?${query}`;
  if (t !== undefined) url.search = `?t=${t}`;
  const profile = mkdtempSync(join(tmpdir(), 'lumera-edge-'));
  execFileSync(EDGE, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    `--window-size=${piece.size.join(',')}`,
    `--user-data-dir=${profile}`,
    '--virtual-time-budget=8000',
    `--screenshot=${target}`,
    url.href,
  ], { stdio: 'ignore', timeout: 120_000 });
  waitForFile(target);
  // Edge puede tardar en soltar el perfil temporal: se intenta borrar unas cuantas veces.
  for (let i = 0; i < 10 && existsSync(profile); i++) {
    try {
      rmSync(profile, { recursive: true, force: true });
    } catch {
      sleep(1000);
    }
  }
  console.log(`${name}: ${target}`);
}

// Solo al ejecutarlo directamente (vista-previa.mjs lo importa).
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [only, t, out] = process.argv.slice(2);
  if (only) render(only, t, out && resolve(out));
  else {
    render('banner');
    render('avatar');
  }
}
