import { createSession, VERSION, AGE_RANGES, GAMING_FREQUENCY, MINESWEEPER_FREQUENCY, WON_BEFORE, GRID_GAME_TYPES } from './study.mjs';
import { CentralStore } from './central-store.mjs';

const nicknamePattern = /^[A-Za-zÀ-ÖØ-öø-ÿ0-9 _-]{2,24}$/;
const codePattern = /^P-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const tokenPattern = /^[a-f0-9]{64}$/;
const oneOf = (value, entries) => entries.some(([key]) => key === value);
export function validProfile(p) {
  return p && p.adult === true && p.authorized === true && nicknamePattern.test(p.nickname)
    && p.nickname === p.nickname.trim() && Number.isFinite(Date.parse(p.consentedAt))
    && oneOf(p.ageRange, AGE_RANGES) && oneOf(p.gamingFrequency, GAMING_FREQUENCY)
    && ['sim','nao'].includes(p.played) && ['sim','nao','nao_sei'].includes(p.playedHex)
    && (p.played !== 'sim' || (oneOf(p.frequency, MINESWEEPER_FREQUENCY) && oneOf(p.wonBefore, WON_BEFORE)))
    && Array.isArray(p.gridTypes) && p.gridTypes.length > 0 && p.gridTypes.length <= GRID_GAME_TYPES.length
    && new Set(p.gridTypes).size === p.gridTypes.length && p.gridTypes.every(value => oneOf(value, GRID_GAME_TYPES))
    && !(p.gridTypes.includes('nenhum') && p.gridTypes.length > 1)
    && (p.otherGridGames == null || typeof p.otherGridGames === 'string' && p.otherGridGames.length <= 500);
}
export const digest = async value => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))))
  .map(byte=>byte.toString(16).padStart(2,'0')).join('');
const randomToken = () => Array.from(crypto.getRandomValues(new Uint8Array(32))).map(byte=>byte.toString(16).padStart(2,'0')).join('');
const json = (status, body, headers={}) => new Response(JSON.stringify(body), {status,headers:{
  'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers,
}});
async function readJson(request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw new SyntaxError('JSON esperado');
  const reader = request.body?.getReader();
  if (!reader) throw new SyntaxError('Corpo ausente');
  let size=0; const chunks=[];
  while (true) {
    const {done,value}=await reader.read(); if(done)break;
    size+=value.length;
    if(size>1024*1024){await reader.cancel();throw new SyntaxError('Limite de tamanho');}
    chunks.push(value);
  }
  const buffer=new Uint8Array(size);let position=0;
  for(const chunk of chunks){buffer.set(chunk,position);position+=chunk.length;}
  return JSON.parse(new TextDecoder().decode(buffer));
}
function cookie(request) {
  return request.headers.get('cookie')?.split(';').map(item=>item.trim()).find(item=>item.startsWith('campo_dev='))?.slice(10) ?? '';
}
function validUpdate(session, original) {
  const same = key=>JSON.stringify(session[key])===JSON.stringify(original[key]);
  return ['code','mode','profile','order','configuration','createdAt','timeLimitMs','version','allocation'].every(same)
    && Number.isInteger(session.revision) && session.revision>0
    && ['em_andamento','concluida','incompleta'].includes(session.status)
    && Array.isArray(session.games) && session.games.length<=2
    && session.games.every((game,index)=>game.grid===original.order[index]
      && ['mines','revealed','flags','events'].every(key=>Array.isArray(game[key]))
      && ['mines','revealed','flags'].every(key=>game[key].length<=81 && game[key].every(cell=>Number.isInteger(cell)&&cell>=0&&cell<81)))
    && Array.isArray(session.evaluations) && session.evaluations.length<=2;
}

export async function centralApi(request, env) {
  const url=new URL(request.url); const path=url.pathname;
  const store=new CentralStore(env.DB);
  if(request.method!=='GET' && request.headers.get('origin')!==url.origin) return json(403,{error:'Origem não permitida.'});
  const administrator = !env.ADMIN_EMAIL || request.headers.get('oai-authenticated-user-email')===env.ADMIN_EMAIL;
  const secure=url.protocol==='https:' ? '; Secure' : '';
  try {
    if(path==='/api/sessions/start' && request.method==='POST') {
      const {code,token,profile}=await readJson(request);
      if(!codePattern.test(code)||!tokenPattern.test(token)||!validProfile(profile))return json(400,{error:'Confira as respostas obrigatórias.'});
      const hash=await digest(token);
      let row=await store.get(code);
      if(!row){
        const ip=request.headers.get('cf-connecting-ip')||'local';
        if(await store.limited('start:'+await digest(ip),120,3600000))return json(429,{error:'Muitas participações iniciadas. Aguarde e tente novamente.'});
        row=await store.reserve(code,hash,profile,new Date().toISOString());
      }
      if(row.token_hash!==hash)return json(403,{error:'Esta sessão pertence a outro navegador.'});
      if(row.deleted_at)return json(410,{error:'Este registro foi removido pelo responsável.',purged:row.profile_json==='{}'});
      if(row.document)return json(200,{session:JSON.parse(row.document)});
      const session=createSession({code,mode:'piloto',profile:JSON.parse(row.profile_json),allocation:{
        order:row.first_grid==='quadrada'?'QH':'HQ',configuration:row.configuration,
      }},[],row.created_at);
      session.allocation='automatica_central';session.revision=1;
      await store.save(session,hash);
      return json(200,{session});
    }
    if(path==='/api/sessions' && request.method==='POST') {
      const session=await readJson(request);
      const token=request.headers.get('authorization')?.replace(/^Bearer /,'')??'';
      if(!codePattern.test(session.code)||!tokenPattern.test(token))return json(403,{error:'Credencial de participação ausente.'});
      const row=await store.get(session.code); const hash=await digest(token);
      if(!row||row.token_hash!==hash)return json(403,{error:'Participação não autorizada.'});
      if(row.deleted_at)return json(410,{error:'Este registro foi removido pelo responsável.',purged:row.profile_json==='{}'});
      if(!row.document)return json(403,{error:'Participação não autorizada.'});
      const original=JSON.parse(row.document);
      if(!['0.8.0','0.9.0','0.9.1','0.10.0','0.11.0','0.12.0','0.13.0','0.13.1'].includes(session.version)||!validUpdate(session,original))return json(400,{error:'Sessão inválida.'});
      await store.save(session,hash);
      const updated=await store.get(session.code);
      if(updated.deleted_at)return json(410,{error:'Este registro foi removido pelo responsável.',purged:updated.profile_json==='{}'});
      return json(200,{saved:true});
    }
    if(path==='/api/dev/login' && request.method==='POST') {
      if(!administrator)return json(403,{error:'Entre com a conta do responsável pela pesquisa.',signIn:true});
      const ip=request.headers.get('cf-connecting-ip')||'local';
      if(await store.limited('login:'+await digest(ip),20,600000))return json(429,{error:'Aguarde dez minutos antes de tentar novamente.'});
      const body=await readJson(request);
      if(await digest(String(body.password??''))!==await digest(env.CAMPO_MINADO_DEV_PASSWORD||'campominado'))return json(401,{error:'Senha incorreta.'});
      const token=randomToken();await store.login(await digest(token),Date.now()+28800000);
      return json(200,{authenticated:true},{'Set-Cookie':`campo_dev=${token}; HttpOnly; SameSite=Strict; Path=/api/dev; Max-Age=28800${secure}`});
    }
    if(path==='/api/dev/sessions'&&request.method==='GET') {
      if(!administrator||!await store.authenticated(await digest(cookie(request))))return json(401,{error:'Entre na área dev.'});
      return json(200,{sessions:await store.list(),trash:await store.trash(),purgedCodes:await store.purged()});
    }
    if(['/api/dev/remove','/api/dev/restore','/api/dev/purge'].includes(path)&&request.method==='POST') {
      if(!administrator||!await store.authenticated(await digest(cookie(request))))return json(401,{error:'Entre na área dev.'});
      const {codes,confirmation}=await readJson(request);
      if(!Array.isArray(codes)||!codes.length||codes.length>10000||codes.some(code=>typeof code!=='string'||code.length>80))return json(400,{error:'Selecione os registros.'});
      if(path.endsWith('/purge')) {
        if(confirmation!=='LIMPAR')return json(400,{error:'Confirme a limpeza digitando LIMPAR.'});
        await store.purge([...new Set(codes)]);
        const cleared=[];
        for(const code of codes) {
          const row=await store.get(code);
          if(!row||row.deleted_at&&row.profile_json==='{}')cleared.push(code);
        }
        return json(200,{codes:cleared});
      }else {
        if(path.endsWith('/restore'))for(const code of codes) {
          const row=await store.get(code);
          if(row?.deleted_at&&row.profile_json==='{}')return json(409,{error:'Este registro foi apagado definitivamente e não pode ser restaurado.'});
        }
        await store.remove([...new Set(codes)],path.endsWith('/restore'));
      }
      return json(200,{codes});
    }
    if(path==='/api/dev/logout'&&request.method==='POST') {
      await store.logout(await digest(cookie(request)));
      return json(200,{ok:true},{'Set-Cookie':`campo_dev=; HttpOnly; SameSite=Strict; Path=/api/dev; Max-Age=0${secure}`});
    }
    return json(404,{error:'Endereço não encontrado.'});
  } catch(error) {
    console.error('Falha da API:',error.message);
    return json(error instanceof SyntaxError?400:500,{error:'Não foi possível concluir. Seus dados continuam neste navegador.'});
  }
}
