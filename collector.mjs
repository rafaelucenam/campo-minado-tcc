const pending = new Map();
let sending = false;
let retries = 0;
let retryTimer;
let generation = 0;
let active = true;
const status = text => { document.querySelector('#save-status').textContent = text; };

export function setCollectionActive(value) {
  active = value;
  if (!value) status('PLAYGROUND · dados separados da participação');
}

export function collect(session) {
  if (!active || session.mode !== 'piloto' || session.version !== '0.7.0') return;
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
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(session), signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error('Falha ao salvar no servidor');
    if (pending.get(code) === session) pending.delete(code);
    retries = 0;
    if (active && !pending.size) status('Dados salvos automaticamente');
  } catch {
    retries++;
    if (active) status('Salvo neste navegador · envio pendente');
    sending = false;
    if (startedGeneration !== generation) { void flush(); return; }
    if (retries <= 3) retryTimer = setTimeout(() => void flush(), 5000 * retries);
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
