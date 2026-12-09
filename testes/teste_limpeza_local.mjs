import test from 'node:test';
import assert from 'node:assert/strict';

test('limpeza local remove respostas e credenciais, preservando outras participações e bloqueando reenvio',async()=>{
  const memory=new Map();const indicator={textContent:''};let requests=0;
  globalThis.localStorage={getItem:key=>memory.get(key)??null,setItem:(key,value)=>memory.set(key,value)};
  globalThis.document={querySelector:()=>indicator};
  globalThis.window={addEventListener(){}};
  globalThis.fetch=async()=>{requests++;throw new Error('Não deve reenviar um registro apagado');};
  const erased={code:'QA-apagada',profile:{nickname:'Apagar'},mode:'piloto',version:'0.11.0'};
  const kept={code:'QA-preservada',profile:{nickname:'Preservar'},mode:'piloto',version:'0.11.0'};
  memory.set('campo-minado-tcc-v2',JSON.stringify([erased,kept]));
  memory.set('campo-minado-credentials-v8',JSON.stringify({'QA-apagada':'segredo-a','QA-preservada':'segredo-b'}));
  const {purgeLocalRecords,isPurged,collect}=await import('../collector.mjs');
  purgeLocalRecords([erased.code]);
  assert.deepEqual(JSON.parse(memory.get('campo-minado-tcc-v2')),[kept]);
  assert.deepEqual(JSON.parse(memory.get('campo-minado-credentials-v8')),{'QA-preservada':'segredo-b'});
  assert.equal(isPurged(erased.code),true);assert.equal(isPurged(kept.code),false);
  collect(erased);
  assert.equal(requests,0);
  assert.match(indicator.textContent,/Registro removido/);
});
