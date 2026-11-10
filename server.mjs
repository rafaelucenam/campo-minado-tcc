import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const port = Number(process.argv[2] ?? 4173);
const files = new Map([
  ['/', ['index.html', 'text/html']],
  ['/styles.css', ['styles.css', 'text/css']],
  ['/app.mjs', ['app.mjs', 'text/javascript']],
  ['/study.mjs', ['study.mjs', 'text/javascript']],
  ['/game.mjs', ['game.mjs', 'text/javascript']],
  ['/report.mjs', ['report.mjs', 'text/javascript']],
]);

const server = createServer(async (request, response) => {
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
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'",
    }).end(body);
  } catch (error) {
    console.error(error);
    response.writeHead(500).end();
  }
});

server.on('error', error => {
  if (error.code === 'EADDRINUSE') {
    console.error('A porta ' + port + ' já está em uso. Se o Campo Minado já estiver aberto, use a janela existente.');
  } else {
    console.error(error);
  }
  process.exitCode = 1;
});

server.listen(port, '127.0.0.1', () => {
  console.log('Campo Minado em http://127.0.0.1:' + server.address().port);
});
