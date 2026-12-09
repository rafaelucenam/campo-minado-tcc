import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import { createDataApi } from '../data-api.mjs';

test('coleta persistente, autenticação e separação do playground', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'campo-minado-api-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const location = pathToFileURL(directory + '/');
  let api = await createDataApi(location);
  async function request(path, method = 'GET', payload, cookie, origin = 'http://localhost:4173') {
    const req = {
      method, headers: { host: 'localhost:4173', origin, cookie, 'content-type': 'application/json' },
      socket: { remoteAddress: '127.0.0.1' },
      async *[Symbol.asyncIterator]() { if (payload !== undefined) yield Buffer.from(JSON.stringify(payload)); },
    };
    const result = {};
    const response = {
      writeHead(status, headers) { Object.assign(result, { status, headers }); return this; },
      end(body) { result.body = JSON.parse(body); },
    };
    assert.equal(await api(req, response, path), true);
    return result;
  }
  assert.equal((await request('/api/dev/sessions')).status, 401);
  assert.equal((await request('/api/dev/login', 'POST', { password: 'incorreta' })).status, 401);
  const login = await request('/api/dev/login', 'POST', {
    password: process.env.CAMPO_MINADO_DEV_PASSWORD || 'campominado',
  });
  assert.equal(login.status, 200);
  const cookie = login.headers['Set-Cookie'].split(';')[0];
  assert.match(login.headers['Set-Cookie'], /HttpOnly; SameSite=Strict/);
  const session = {
    code: 'P-' + randomUUID(), version: '0.7.0', mode: 'piloto', revision: 2,
    profile: { authorized: true, nickname: 'QA-API' }, games: [],
  };
  assert.equal((await request('/api/sessions', 'POST', session)).status, 200);
  assert.equal((await request('/api/sessions', 'POST', { ...session, revision: 1 })).status, 200);
  const saved = (await request('/api/dev/sessions', 'GET', undefined, cookie)).body.sessions;
  assert.equal(saved.length, 1);
  assert.equal(saved[0].revision, 2);
  assert.equal(JSON.parse(await readFile(new URL('sessions.json', location), 'utf8'))[session.code].revision, 2);
  assert.equal((await request('/api/sessions', 'POST', { ...session, mode: 'simulacao' })).status, 400);
  assert.equal((await request('/api/sessions', 'POST', session, undefined, 'https://outro.example')).status, 403);
  assert.equal((await request('/api/dev/logout', 'POST', {}, cookie)).status, 200);
  assert.equal((await request('/api/dev/sessions', 'GET', undefined, cookie)).status, 401);
  api = await createDataApi(location);
  const loginAgain = await request('/api/dev/login', 'POST', {
    password: process.env.CAMPO_MINADO_DEV_PASSWORD || 'campominado',
  });
  const again = loginAgain.headers['Set-Cookie'].split(';')[0];
  assert.equal((await request('/api/dev/sessions', 'GET', undefined, again)).body.sessions[0].code, session.code);
});
