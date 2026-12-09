import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
const names=['index.html','styles.css','app.mjs','game.mjs','study.mjs','report.mjs','session-pdf.mjs','collector.mjs','dev-panel.mjs','practice.mjs','vapor-scene.svg'];
const assets={};
for(const name of names) {
  const type=name.endsWith('.html')?'text/html':name.endsWith('.css')?'text/css':name.endsWith('.svg')?'image/svg+xml':'text/javascript';
  assets[name==='index.html'?'/':'/'+name]={body:await readFile(new URL(name,import.meta.url),'utf8'),type};
}
await mkdir(new URL('./dist/server/',import.meta.url),{recursive:true});
await mkdir(new URL('./dist/.openai/',import.meta.url),{recursive:true});
await build({entryPoints:[new URL('./worker.mjs',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1')],
  bundle:true,format:'esm',platform:'browser',target:'es2022',outfile:new URL('./dist/server/index.js',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1'),
  define:{__ASSETS__:JSON.stringify(assets)},
});
await writeFile(new URL('./dist/.openai/hosting.json',import.meta.url),await readFile(new URL('./.openai/hosting.json',import.meta.url)));
console.log('Worker e interface empacotados sem dados de participantes.');
