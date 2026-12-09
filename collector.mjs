const pending = new Map();
let sending = false;
let retries = 0;
let retryTimer;
let generation = 0;
let active = true;
const status = text => { document.querySelector('#save-status').textContent = text; };
const credentialKey = 'campo-minado-credentials-v8';
const removedKey = 'campo-minado-removed-v1';
const purgedKey = 'campo-minado-purged-v1';
export const isPurged = code => new Set(JSON.parse(localStorage.getItem(purgedKey) ?? '[]')).has(code);
export function purgeLocalRecords(codes) {
  const purged=new Set(JSON.parse(localStorage.getItem(purgedKey) ?? '[]'));
  codes.forEach(code=>purged.add(code));
  localStorage.setItem(purgedKey,JSON.stringify([...purged]));
  markRemoved(codes);
  const records=JSON.parse(localStorage.getItem('campo-minado-tcc-v2') ?? '[]');
  localStorage.setItem('campo-minado-tcc-v2',JSON.stringify(records.filter(session=>!purged.has(session.code))));
  const credentials=JSON.parse(localStorage.getItem(credentialKey) ?? '{}');
  codes.forEach(code=>delete credentials[code]);
  localStorage.setItem(credentialKey,JSON.stringify(credentials));
}
export const removedCodes = () => new Set(JSON.parse(localStorage.getItem(removedKey) ?? '[]'));
export const isRemoved = code => removedCodes().has(code);
export function markRemoved(codes,value=true) {
  const removed=removedCodes();
  for(const code of codes) {
    if(value){removed.add(code);pending.delete(code);}else removed.delete(code);
  }
  localStorage.setItem(removedKey,JSON.stringify([...removed]));
}

export async function startParticipation(profile) {
  let draft = JSON.parse(localStorage.getItem('campo-minado-pending-start-v8') ?? 'null');
  const comparable = value => JSON.stringify({ ...value, consentedAt: null });
  if (!draft || comparable(draft.profile) !== comparable(profile)) {
    const token = Array.from(crypto.getRandomValues(new Uint8Array(32))).map(byte => byte.toString(16).padStart(2,'0')).join('');
    draft = { code: 'P-' + crypto.randomUUID(), token, profile };
    localStorage.setItem('campo-minado-pending-start-v8', JSON.stringify(draft));
  }
  // A credencial fica separada dos dados acadêmicos e nunca integra o PDF ou as exportações.
  const credentials = JSON.parse(localStorage.getItem(credentialKey) ?? '{}');
  credentials[draft.code] = draft.token;
  localStorage.setItem(credentialKey, JSON.stringify(credentials));
  const response = await fetch('./api/sessions/start', {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(draft),
    signal:AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    if(response.status===410)localStorage.removeItem('campo-minado-pending-start-v8');
    let failure; try { failure = await response.json(); } catch {}
    if(response.status===410&&failure?.purged)purgeLocalRecords([draft.code]);
    throw new Error(failure?.error || 'Não foi possível iniciar. Confira a conexão e tente novamente.');
  }
  const {session} = await response.json();
  return session;
}

export function confirmParticipation() { localStorage.removeItem('campo-minado-pending-start-v8'); }

export function setCollectionActive(value) {
  active = value;
  status(value ? 'Participações sincronizadas com o servidor' : 'PLAYGROUND · dados separados da participação');
}

export function collect(session) {
  if (!active || session.mode !== 'piloto' || !['0.8.0','0.9.0','0.9.1','0.10.0','0.11.0'].includes(session.version)) return;
  if(isRemoved(session.code)){status('Registro removido pelo responsável · envio encerrado');return;}
  pending.set(session.code, structuredClone(session));
  generation++;
  retries = 0;
  clearTimeout(retryTimer);
  void flush();
}

async function flush() {
  if (sending || !pending.size) return;
  sending = true;
  const code = pending.keys().next().value;
  const session = pending.get(code);
  const startedGeneration = generation;
  if (active) status('Salvo no navegador · enviando ao painel');
  try {
    const response = await fetch('./api/sessions', {
      method: 'POST', headers: { 'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + (JSON.parse(localStorage.getItem(credentialKey) ?? '{}')[code] ?? ''),
      },
      body: JSON.stringify(session), signal: AbortSignal.timeout(10000),
    });
    if(response.status===410) {
      const body=await response.json();
      if(body.purged)purgeLocalRecords([code]);else markRemoved([code]);
      if(active)status('Registro removido pelo responsável · envio encerrado');
      sending=false;
      if(pending.size)void flush();
      return;
    }
    if (!response.ok) throw new Error('Falha ao salvar no servidor');
    if (pending.get(code) === session) pending.delete(code);
    retries = 0;
    if (active && !pending.size) status('Dados salvos automaticamente');
  } catch {
    retries++;
    if (active) status('Salvo neste navegador · envio pendente');
    sending = false;
    if (startedGeneration !== generation) { void flush(); return; }
    retryTimer = setTimeout(() => void flush(), Math.min(60000, 5000 * retries));
    return;
  }
  sending = false;
  if (pending.size) void flush();
}

window.addEventListener('online', () => {
  retries = 0;
  clearTimeout(retryTimer);
  void flush();
});
