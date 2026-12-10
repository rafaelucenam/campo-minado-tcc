import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { VERSION } from './study.mjs';
const names=['index.html','styles.css','desktop.css','app.mjs','game.mjs','study.mjs','report.mjs','session-pdf.mjs','pdf-archive.mjs','collector.mjs','dev-panel.mjs','practice.mjs','vapor-scene.svg','ambient-scene.svg','sky-moon.svg'];
const assets={};
for(const name of names) {
  const binary=name.endsWith('.png');
  const type=binary?'image/png':name.endsWith('.html')?'text/html':name.endsWith('.css')?'text/css':name.endsWith('.svg')?'image/svg+xml':'text/javascript';
  const contents=await readFile(new URL(name,import.meta.url));
  // Every relative asset and module import shares the same release URL, including CSS artwork.
  // This also avoids mixing documents and resources while a deployment replaces an older release.
  const body=binary?contents.toString('base64'):contents.toString('utf8').replace(
    /(['"])(\.\/([^'"?]+))\1/g,
    (match,quote,relative,file)=>names.includes(file)?`${quote}${relative}?v=${VERSION}${quote}`:match,
  );
  assets[name==='index.html'?'/':'/'+name]={body,type,binary};
}
await mkdir(new URL('./dist/server/',import.meta.url),{recursive:true});
await mkdir(new URL('./dist/.openai/',import.meta.url),{recursive:true});
await build({entryPoints:[new URL('./worker.mjs',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1')],
  bundle:true,format:'esm',platform:'browser',target:'es2022',outfile:new URL('./dist/server/index.js',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1'),
  define:{__ASSETS__:JSON.stringify(assets)},
});
await writeFile(new URL('./dist/.openai/hosting.json',import.meta.url),await readFile(new URL('./.openai/hosting.json',import.meta.url)));
console.log('Worker e interface empacotados sem dados de participantes.');
