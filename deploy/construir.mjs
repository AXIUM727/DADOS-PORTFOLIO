// Build da demonstração (dados fictícios, banco no navegador).
//
//   cd deploy && npm install && npm run build
//
// Gera:
//   dist/                         site estático para a Vercel (ou qualquer host)
//   saida/portfolio-consulta.html arquivo único: abre com dois cliques, sem internet
//
// O banco é montado aqui (migrations + seed) e salvo pronto (banco.tar.gz),
// então o navegador só carrega, sem rodar SQL de criação.

import { build } from 'esbuild';
import { cp, mkdir, readFile, rm, writeFile, readdir, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { montarBanco, RAIZ } from '../tests/banco_local.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const WEB = join(RAIZ, 'web');
const DIST = join(AQUI, 'dist');
const SAIDA = join(AQUI, 'saida');
const GERADO = join(AQUI, '.gerado');
const requerer = createRequire(join(RAIZ, 'tests', 'package.json'));
const PGLITE_DIST = dirname(requerer.resolve('@electric-sql/pglite'));

const log = (m) => console.log(`  ${m}`);
const mb = (bytes) => `${(bytes / 1048576).toFixed(1)} MB`;

// Configuração do front no modo demonstração (substitui web/js/config.js no pacote)
const CONFIG_DEMO = `export const CONFIG = Object.freeze({
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',
  AMBIENTE: 'demo',
});\n`;

// Módulos só de Node que o PGlite referencia; nunca rodam no navegador.
const SO_NODE = ['fs', 'fs/promises', 'path', 'url', 'crypto', 'module', 'zlib', 'stream', 'os', 'child_process', 'worker_threads', 'util', 'buffer'];

const pluginConfig = {
  name: 'config-demo',
  setup(b) {
    b.onResolve({ filter: /(^|\/)config\.js$/ }, () => ({ path: join(GERADO, 'config.js') }));
    // módulos de Node viram um módulo vazio (o PGlite só os usa quando roda em Node)
    const nomes = SO_NODE.concat(['stream/promises']).map((m) => m.replace('/', '\\/')).join('|');
    b.onResolve({ filter: new RegExp(`^(node:)?(${nomes})$`) }, (a) => ({ path: a.path, namespace: 'so-node' }));
    b.onLoad({ filter: /.*/, namespace: 'so-node' }, () => ({ contents: 'export default {};', loader: 'js' }));
  },
};

async function empacotar(formato) {
  const r = await build({
    entryPoints: [join(WEB, 'js', 'app.js')],
    bundle: true,
    format: formato,
    platform: 'browser',
    target: 'es2022',
    minify: true,
    write: false,
    nodePaths: [join(RAIZ, 'tests', 'node_modules')],
    plugins: [pluginConfig],
    // no arquivo único não existe import.meta.url: aponta para o endereço da página
    define: formato === 'iife' ? { 'import.meta.url': 'globalThis.__URL_BASE__' } : {},
    logLevel: 'error',
  });
  return r.outputFiles[0].text;
}

const ASSETS_PGLITE = { 'pglite.wasm': 'pglite.wasm', 'initdb.wasm': 'initdb.wasm', 'pglite.data': 'pglite.data', 'pg_trgm.tar.gz': 'pg_trgm.tar.gz' };

async function principal() {
  console.log('Construindo a demonstração…');
  // limpa dist/ mas preserva o vínculo com o projeto da Vercel (.vercel)
  await mkdir(DIST, { recursive: true });
  for (const item of await readdir(DIST)) {
    if (item !== '.vercel') await rm(join(DIST, item), { recursive: true, force: true });
  }
  await mkdir(join(DIST, 'demo'), { recursive: true });
  await mkdir(SAIDA, { recursive: true });
  await mkdir(GERADO, { recursive: true });
  await writeFile(join(GERADO, 'config.js'), CONFIG_DEMO);

  // 1. Banco pronto (migrations + seed + refresh das views)
  const db = await montarBanco();
  const dump = await db.dumpDataDir('gzip');
  const bancoBytes = Buffer.from(await dump.arrayBuffer());
  await writeFile(join(DIST, 'demo', 'banco.tar.gz'), bancoBytes);
  await db.close();
  log(`banco.tar.gz ${mb(bancoBytes.length)}`);

  // 2. Arquivos do PGlite
  for (const [origem, destino] of Object.entries(ASSETS_PGLITE)) {
    await cp(join(PGLITE_DIST, origem), join(DIST, 'demo', destino));
  }

  // 3. Site estático: css, fontes, Chart.js, tema.js, favicon + JS empacotado
  for (const item of ['css', 'fontes', 'favicon.svg', 'js/tema.js', 'vendor/chart-4.6.2.min.js']) {
    await cp(join(WEB, item), join(DIST, item), { recursive: true });
  }
  await writeFile(join(DIST, 'js', 'app.js'), await empacotar('esm'));
  let html = await readFile(join(WEB, 'index.html'), 'utf8');
  html = html
    .replace(/\s*<script src="vendor\/supabase-[^"]+" defer><\/script>/, '')
    // WebAssembly do banco precisa de 'wasm-unsafe-eval'; blob: para a extensão pg_trgm
    .replace("script-src 'self'", "script-src 'self' 'wasm-unsafe-eval'")
    .replace("connect-src 'self' https://*.supabase.co wss://*.supabase.co", "connect-src 'self' blob:")
    .replace('<title>Portfólio · Consulta</title>', '<title>Portfólio · Consulta (demonstração)</title>');
  await writeFile(join(DIST, 'index.html'), html);
  await writeFile(join(DIST, 'vercel.json'), JSON.stringify({
    headers: [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
      { source: '/demo/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] },
    ],
  }, null, 2));

  // 4. Arquivo HTML único (tudo embutido)
  const b64 = async (caminho) => (await readFile(caminho)).toString('base64');
  let css = await readFile(join(WEB, 'css', 'estilo.css'), 'utf8');
  for (const fonte of await readdir(join(WEB, 'fontes'))) {
    if (!fonte.endsWith('.woff2')) continue;
    css = css.replaceAll(`url('../fontes/${fonte}')`, `url(data:font/woff2;base64,${await b64(join(WEB, 'fontes', fonte))})`);
  }
  const recursos = {};
  for (const nome of Object.values(ASSETS_PGLITE)) recursos[nome] = await b64(join(DIST, 'demo', nome));
  recursos['banco.tar.gz'] = bancoBytes.toString('base64');
  // conteúdo dentro de <script> não pode conter "</script"
  const seguro = (js) => js.replace(/<\/script/gi, '<\\/script');
  const favicon = `data:image/svg+xml;base64,${await b64(join(WEB, 'favicon.svg'))}`;
  const unico = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="referrer" content="no-referrer">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#07090d">
<title>Portfólio · Consulta (demonstração)</title>
<link rel="icon" href="${favicon}">
<style>${css}</style>
<script>${seguro(await readFile(join(WEB, 'js', 'tema.js'), 'utf8'))}</script>
</head>
<body>
<a class="pular-conteudo" href="#conteudo">Pular para o conteúdo</a>
<div class="progresso" id="progresso" aria-hidden="true"></div>
<div id="app"><noscript><div class="aviso"><p class="aviso__titulo">Este arquivo precisa de JavaScript.</p></div></noscript></div>
<script>${seguro(await readFile(join(WEB, 'vendor', 'chart-4.6.2.min.js'), 'utf8'))}</script>
<script>globalThis.__URL_BASE__ = location.href; window.__DEMO_RECURSOS__ = ${JSON.stringify(recursos)};</script>
<script>${seguro(await empacotar('iife'))}</script>
</body>
</html>
`;
  const arquivo = join(SAIDA, 'portfolio-consulta.html');
  await writeFile(arquivo, unico);
  log(`site em ${relative(RAIZ, DIST)} · arquivo único ${relative(RAIZ, arquivo)} (${mb((await stat(arquivo)).size)})`);
  console.log('Pronto.');
}

principal().catch((e) => {
  console.error(e);
  process.exit(1);
});
