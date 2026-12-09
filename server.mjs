import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { centralApi } from './central-api.mjs';
import { localDatabase } from './local-db.mjs';

const database = await localDatabase(new URL('./data/', import.meta.url));

// Porta informada na linha de comando (ex.: node server.mjs 4180); sem argumento, usa 4173.
const port = Number(process.argv[2] ?? 4173);
// Únicos endereços atendidos: cada caminho corresponde a um arquivo da pasta do aplicativo e ao seu tipo.
const files = new Map([
  ['/', ['index.html', 'text/html']],
  ['/styles.css', ['styles.css', 'text/css']],
  ['/desktop.css', ['desktop.css', 'text/css']],
  ['/app.mjs', ['app.mjs', 'text/javascript']],
  ['/study.mjs', ['study.mjs', 'text/javascript']],
  ['/game.mjs', ['game.mjs', 'text/javascript']],
  ['/report.mjs', ['report.mjs', 'text/javascript']],
  ['/session-pdf.mjs', ['session-pdf.mjs', 'text/javascript']],
  ['/pdf-archive.mjs', ['pdf-archive.mjs', 'text/javascript']],
  ['/collector.mjs', ['collector.mjs', 'text/javascript']],
  ['/dev-panel.mjs', ['dev-panel.mjs', 'text/javascript']],
  ['/practice.mjs', ['practice.mjs', 'text/javascript']],
  ['/vapor-scene.svg', ['vapor-scene.svg', 'image/svg+xml']],
  ['/desktop-collage.png', ['desktop-collage.png', 'image/png']],
  ['/ambient-scene.svg', ['ambient-scene.svg', 'image/svg+xml']],
]);

// A API salva os registros e autentica o painel; os demais pedidos só acessam a lista estática acima.
const server = createServer(async (request, response) => {
  if (!['127.0.0.1:' + port, 'localhost:' + port].includes(request.headers.host)) {
    response.writeHead(403).end();
    return;
  }
  if (request.url.startsWith('/api/')) {
    try {
      const chunks=[];let size=0;
      for await(const chunk of request) {
        size+=chunk.length;
        if(size>1024*1024){response.writeHead(413).end();return;}
        chunks.push(chunk);
      }
      const incoming=new Request('http://'+request.headers.host+request.url,{
        method:request.method,headers:request.headers,
        ...(size?{body:Buffer.concat(chunks)}:{}),
      });
      const result=await centralApi(incoming,{DB:database,CAMPO_MINADO_DEV_PASSWORD:process.env.CAMPO_MINADO_DEV_PASSWORD});
      response.writeHead(result.status,Object.fromEntries(result.headers));
      response.end(Buffer.from(await result.arrayBuffer()));
    }catch(error){console.error(error);response.writeHead(500).end();}
    return;
  }
  const file = files.get(request.url);
  if (request.method !== 'GET' || !file) {
    response.writeHead(404).end();
    return;
  }
  try {
    const [name, type] = file;
    const body = await readFile(new URL(name, import.meta.url));
    response.writeHead(200, {
      'Content-Type': type + '; charset=utf-8',
      // Sem cache, para o navegador sempre carregar a versão atual; a política de segurança só permite
      // recursos vindos deste próprio servidor.
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'",
    }).end(body);
  } catch (error) {
    console.error(error);
    response.writeHead(500).end();
  }
});

// Mensagem clara quando a porta já está em uso (por exemplo, com o aplicativo aberto em outra janela).
// O código de saída 1 faz os scripts Abrir_Campo_Minado manterem a mensagem visível.
server.on('error', error => {
  if (error.code === 'EADDRINUSE') {
    console.error('A porta ' + port + ' já está em uso. Se o Campo Minado já estiver aberto, use a janela existente.');
  } else {
    console.error(error);
  }
  process.exitCode = 1;
});

// Escuta apenas no endereço local: o aplicativo não fica acessível a outros computadores da rede.
// A frase "Campo Minado em" é a que os scripts de abertura pedem para aguardar.
server.listen(port, '127.0.0.1', () => {
  console.log('Campo Minado em http://127.0.0.1:' + server.address().port);
});
