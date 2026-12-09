import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { randomBytes, timingSafeEqual } from 'node:crypto';

export async function createDataApi(directory) {
  await mkdir(directory, { recursive: true });
  const file = new URL('sessions.json', directory);
  let records = {};
  try {
    records = JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  let writes = Promise.resolve();
  const logins = new Map();
  const attempts = new Map();
  const password = Buffer.from(process.env.CAMPO_MINADO_DEV_PASSWORD || 'campominado');

  const reply = (response, status, body, headers = {}) => {
    response.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...headers,
    }).end(JSON.stringify(body));
  };
  async function body(request) {
    if (!request.headers['content-type']?.startsWith('application/json')) throw new Error('JSON esperado');
    const chunks = [];
    let length = 0;
    for await (const chunk of request) {
      length += chunk.length;
      if (length > 1024 * 1024) throw new Error('Limite de tamanho');
      chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  }
  function authenticated(request) {
    const token = request.headers.cookie?.split(';').map(item => item.trim())
      .find(item => item.startsWith('campo_dev='))?.slice('campo_dev='.length);
    const expires = logins.get(token);
    if (expires && expires > Date.now()) return true;
    if (token) logins.delete(token);
    return false;
  }
  async function save(session) {
    if ((records[session.code]?.revision ?? -1) >= session.revision) return;
    const next = { ...records, [session.code]: session };
    const temporary = new URL('sessions.pending.json', directory);
    await writeFile(temporary, JSON.stringify(next), 'utf8');
    await rename(temporary, file);
    records = next;
  }

  return async (request, response, path) => {
    if (!path.startsWith('/api/')) return false;
    const expected = 'http://' + request.headers.host;
    if (request.method !== 'GET' && request.headers.origin !== expected) {
      reply(response, 403, { error: 'Origem não permitida' });
      return true;
    }
    try {
      if (path === '/api/sessions' && request.method === 'POST') {
        const session = await body(request);
        if (!/^P-[a-f0-9-]{36}$/.test(session.code) || session.mode !== 'piloto'
            || !Number.isInteger(session.revision) || session.revision < 1
            || session.version !== '0.7.0' || !session.profile?.authorized
            || typeof session.profile.nickname !== 'string' || session.profile.nickname.length > 24
            || !Array.isArray(session.games) || session.games.length > 2) {
          reply(response, 400, { error: 'Sessão inválida' });
          return true;
        }
        const operation = writes.then(() => save(session));
        writes = operation.catch(() => {});
        await operation;
        reply(response, 200, { saved: true });
      } else if (path === '/api/dev/login' && request.method === 'POST') {
        const key = request.socket.remoteAddress;
        const previous = attempts.get(key);
        const recent = previous && Date.now() - previous.started < 600000 ? previous : { count: 0, started: Date.now() };
        attempts.set(key, recent);
        if (recent.count >= 10) {
          reply(response, 429, { error: 'Aguarde dez minutos antes de tentar novamente.' });
          return true;
        }
        const supplied = Buffer.from(String((await body(request)).password ?? ''));
        if (supplied.length !== password.length || !timingSafeEqual(supplied, password)) {
          recent.count++;
          reply(response, 401, { error: 'Senha incorreta.' });
          return true;
        }
        attempts.delete(key);
        const token = randomBytes(32).toString('hex');
        logins.set(token, Date.now() + 8 * 60 * 60 * 1000);
        reply(response, 200, { authenticated: true }, {
          'Set-Cookie': 'campo_dev=' + token + '; HttpOnly; SameSite=Strict; Path=/api/dev; Max-Age=28800',
        });
      } else if (path === '/api/dev/sessions' && request.method === 'GET') {
        if (!authenticated(request)) reply(response, 401, { error: 'Entre na área dev.' });
        else reply(response, 200, { sessions: Object.values(records) });
      } else if (path === '/api/dev/logout' && request.method === 'POST') {
        const token = request.headers.cookie?.split(';').map(item => item.trim())
          .find(item => item.startsWith('campo_dev='))?.slice('campo_dev='.length);
        if (token) logins.delete(token);
        reply(response, 200, { ok: true }, {
          'Set-Cookie': 'campo_dev=; HttpOnly; SameSite=Strict; Path=/api/dev; Max-Age=0',
        });
      } else reply(response, 404, { error: 'Endereço não encontrado' });
    } catch (error) {
      reply(response, error instanceof SyntaxError || /JSON|tamanho/.test(error.message) ? 400 : 500, {
        error: 'Não foi possível concluir. Os registros do navegador continuam disponíveis.',
      });
    }
    return true;
  };
}
