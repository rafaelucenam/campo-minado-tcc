import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { centralApi } from '../central-api.mjs';
import { localDatabase } from '../local-db.mjs';
import { startGame, interruptSession } from '../study.mjs';
import { act } from '../game.mjs';

test('coleta central entre navegadores, concorrência, persistência e autorização',async t=>{
  const directory=await mkdtemp(join(tmpdir(),'campo-central-'));
  let DB=await localDatabase(pathToFileURL(directory+'/'));
  t.after(async()=>{DB.close();await rm(directory,{recursive:true,force:true});});
  const admin='responsavel@example.test';
  async function call(path,body,headers={}) {
    return centralApi(new Request('https://pesquisa.test'+path,{
      method:body===undefined?'GET':'POST',
      headers:{origin:'https://pesquisa.test','content-type':'application/json',...headers},
      ...(body===undefined?{}:{body:JSON.stringify(body)}),
    }),{DB,ADMIN_EMAIL:admin,CAMPO_MINADO_DEV_PASSWORD:'campominado'});
  }
  const profile={adult:true,authorized:true,nickname:'QA-Central',consentedAt:new Date().toISOString(),
    ageRange:'21_23',gamingFrequency:'semanal',played:'nao',playedHex:'nao',frequency:null,wonBefore:null,
    gridTypes:['nenhum'],otherGridGames:null};
  const starts=await Promise.all(Array.from({length:32},async(_,i)=>{
    const draft={code:'P-'+crypto.randomUUID(),token:crypto.randomUUID().replaceAll('-','').repeat(2),
      profile:{...profile,played:i%2?'sim':'nao',frequency:i%2?'uma_vez':null,wonBefore:i%2?'nunca':null}};
    const result=await call('/api/sessions/start',draft);
    assert.equal(result.status,200);
    return {draft,session:(await result.json()).session};
  }));
  for(const experience of ['sim','nao'])for(const first of ['quadrada','hexagonal'])
    assert.equal(starts.filter(({session:s})=>s.profile.played===experience&&s.order[0]===first).length,8);
  for(const first of ['quadrada','hexagonal'])for(const configuration of ['C01','C02','C03','C04'])
    assert.equal(starts.filter(({session:s})=>s.order[0]===first&&s.configuration===configuration).length,4);
  const {draft,session}=starts[0];
  const repeated=(await (await call('/api/sessions/start',draft)).json()).session;
  assert.deepEqual(repeated,session);
  assert.equal((await call('/api/sessions/start',{...draft,token:'b'.repeat(64)})).status,403);
  const headers={authorization:'Bearer '+draft.token};
  startGame(session,new Date().toISOString());
  act(session.games[0],'revelar',40,new Date().toISOString(),0);
  interruptSession(session,'interrompida',new Date().toISOString(),1000);
  session.revision=3;
  assert.equal((await call('/api/sessions',session,headers)).status,200);
  assert.equal((await call('/api/sessions',{...session,revision:2,status:'em_andamento'},headers)).status,200);
  assert.equal((await call('/api/sessions',session)).status,403);
  assert.equal((await call('/api/sessions',{...session,configuration:'C99'},headers)).status,400);
  assert.equal((await call('/api/sessions',{...session,mode:'simulacao'},headers)).status,400);
  assert.equal((await call('/api/sessions/start',{...draft,code:'P-'+crypto.randomUUID(),profile:{...profile,adult:false}})).status,400);
  assert.equal((await call('/api/sessions',session,{...headers,origin:'https://outro.test'})).status,403);
  assert.equal((await call('/api/dev/sessions')).status,401);
  assert.equal((await call('/api/dev/login',{password:'campominado'})).status,403);
  assert.equal((await call('/api/dev/login',{password:'errada'},{'oai-authenticated-user-email':admin})).status,401);
  const login=await call('/api/dev/login',{password:'campominado'},{'oai-authenticated-user-email':admin});
  assert.equal(login.status,200);
  assert.match(login.headers.get('set-cookie'),/HttpOnly.*Secure/);
  const devHeaders={cookie:login.headers.get('set-cookie').split(';')[0],'oai-authenticated-user-email':admin};
  assert.equal((await call('/api/dev/sessions',undefined,{cookie:devHeaders.cookie})).status,401);
  const rows=(await (await call('/api/dev/sessions',undefined,devHeaders)).json()).sessions;
  assert.equal(rows.length,32);
  assert.equal(rows.find(row=>row.code===draft.code).revision,3);
  assert.equal((await call('/api/dev/remove',{codes:[draft.code]})).status,401);
  assert.equal((await call('/api/dev/remove',{codes:[draft.code]},{cookie:devHeaders.cookie})).status,401);
  assert.equal((await call('/api/dev/remove',{codes:[draft.code]},{...devHeaders,origin:'https://outro.test'})).status,403);
  assert.equal((await call('/api/dev/remove',{codes:[draft.code]},devHeaders)).status,200);
  let panel=await (await call('/api/dev/sessions',undefined,devHeaders)).json();
  assert.equal(panel.sessions.length,31);
  assert.equal(panel.trash.length,1);
  assert.equal(panel.trash[0].session.code,draft.code);
  assert.equal((await call('/api/sessions',{...session,revision:99},headers)).status,410);
  assert.equal((await call('/api/sessions/start',draft)).status,410);
  DB.close();DB=await localDatabase(pathToFileURL(directory+'/'));
  panel=await (await call('/api/dev/sessions',undefined,devHeaders)).json();
  assert.equal(panel.sessions.length,31);
  assert.equal(panel.trash.length,1);
  assert.equal((await call('/api/dev/restore',{codes:[draft.code]},devHeaders)).status,200);
  panel=await (await call('/api/dev/sessions',undefined,devHeaders)).json();
  assert.equal(panel.sessions.length,32);
  assert.equal(panel.sessions.find(row=>row.code===draft.code).revision,3);
  assert.equal((await call('/api/dev/remove',{codes:starts.map(item=>item.draft.code)},devHeaders)).status,200);
  panel=await (await call('/api/dev/sessions',undefined,devHeaders)).json();
  assert.equal(panel.sessions.length,0);
  assert.equal(panel.trash.length,32);
  const later={...draft,code:'P-'+crypto.randomUUID()};
  assert.equal((await call('/api/sessions/start',later)).status,200);
  panel=await (await call('/api/dev/sessions',undefined,devHeaders)).json();
  assert.equal(panel.sessions.length,1);
  assert.equal(panel.trash.length,32);
  assert.equal((await call('/api/dev/restore',{codes:starts.map(item=>item.draft.code)},devHeaders)).status,200);
  assert.equal((await (await call('/api/dev/sessions',undefined,devHeaders)).json()).sessions.length,33);
  assert.equal((await call('/api/dev/remove',{codes:[draft.code]},devHeaders)).status,200);
  assert.equal((await call('/api/dev/purge',{codes:[draft.code],confirmation:'LIMPAR'})).status,401);
  assert.equal((await call('/api/dev/purge',{codes:[draft.code]},devHeaders)).status,400);
  assert.equal((await call('/api/dev/purge',{codes:[draft.code],confirmation:'LIMPAR'},{...devHeaders,origin:'https://outro.test'})).status,403);
  assert.equal((await (await call('/api/dev/purge',{codes:[later.code],confirmation:'LIMPAR'},devHeaders)).json()).codes.length,0);
  assert.equal((await call('/api/dev/purge',{codes:[draft.code],confirmation:'LIMPAR'},devHeaders)).status,200);
  panel=await (await call('/api/dev/sessions',undefined,devHeaders)).json();
  assert.equal(panel.sessions.length,32);
  assert.equal(panel.trash.length,0);
  assert.deepEqual(panel.purgedCodes,[draft.code]);
  const erased=await DB.prepare('SELECT * FROM sessions WHERE code=?').bind(draft.code).first();
  assert.equal(erased.document,null);assert.equal(erased.profile_json,'{}');
  assert.equal(erased.experience,'');assert.equal(erased.configuration,'');assert.equal(erased.created_at,'');
  assert.equal(Object.values(erased).some(value=>String(value).includes('QA-Central')),false);
  const resent=await call('/api/sessions',{...session,revision:100},headers);
  assert.equal(resent.status,410);assert.equal((await resent.json()).purged,true);
  assert.equal((await call('/api/sessions/start',draft)).status,410);
  assert.equal((await call('/api/dev/restore',{codes:[draft.code]},devHeaders)).status,409);
  DB.close();DB=await localDatabase(pathToFileURL(directory+'/'));
  panel=await (await call('/api/dev/sessions',undefined,devHeaders)).json();
  assert.equal(panel.sessions.length,32);assert.equal(panel.trash.length,0);
  assert.deepEqual(panel.purgedCodes,[draft.code]);
  assert.equal((await call('/api/dev/logout',{},devHeaders)).status,200);
  assert.equal((await call('/api/dev/sessions',undefined,devHeaders)).status,401);
});
