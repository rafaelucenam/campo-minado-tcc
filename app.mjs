import { act, BOARD, clue, finish, GRIDS, neighbors, percentRevealed, SAFE_CELLS } from './game.mjs';
import { formatDuration, formatPercent, OUTCOMES } from './report.mjs';
import { NICKNAME_PATTERN, reportFilename, sessionPdf } from './session-pdf.mjs';
import {
  AGE_RANGES, completeSession, COMPREHENSION, createSession, DEFAULT_TIME_LIMIT_MIN,
  EFFORT_LABELS, GAMING_FREQUENCY, GRID_GAME_TYPES, GUESSES, interruptSession, MINESWEEPER_FREQUENCY,
  saveComprehension, saveEvaluation, SEQ_LABELS, startGame, VERSION, WON_BEFORE,
} from './study.mjs';

// Área onde cada etapa é desenhada e caixa de confirmação (<dialog>), ambas definidas em index.html.
const screen = document.querySelector('#screen');
const confirmation = document.querySelector('#confirmation');
// v2: estrutura de dados das versões 0.4.0 e 0.5.0 (os registros da v1 permanecem no navegador, sem mistura).
const storageKey = 'campo-minado-tcc-v2';
const TOTAL_STEPS = 8;
const stepLabel = n => `Etapa ${n} de ${TOTAL_STEPS}`;
const minutes = ms => { const value = ms / 60000; return value + (value === 1 ? ' minuto' : ' minutos'); };
// Estado da página: todas as sessões salvas neste navegador; o instante (performance.now) da primeira
// revelação da partida atual, que é a origem do cronômetro; e o intervalo que atualiza o relógio.
let sessions = [];
let timerOrigin = null;
let ticker;

// Sessão em andamento (há no máximo uma), partida atual, instante em UTC e tempo desde a primeira revelação.
const current =() => sessions.find(session => session.status === 'em_andamento');
const game = () => current()?.games.at(-1);
const now = () => new Date().toISOString();
const elapsed = () => timerOrigin === null ? null : Math.max(0, Math.round(performance.now() - timerOrigin));
const flagIcon = '<span class="flag-icon" aria-hidden="true"></span>';

// Grava no armazenamento local e só então atualiza o estado em memória.
function persist(next) {
  localStorage.setItem(storageKey, JSON.stringify(next));
  sessions = next;
}

function showError(message) {
  const error = document.querySelector('#error');
  error.textContent = message;
  error.hidden = false;
}

// Tenta gravar o novo estado. Se o navegador recusar (armazenamento cheio ou bloqueado), o estado anterior
// é mantido e a tela mostra um aviso; o retorno indica se a gravação deu certo.
function commit(next) {
  try {
    persist(next);
    screen.querySelector('#error').hidden = true;
    return true;
  } catch {
    showError('O navegador não conseguiu salvar. Verifique o armazenamento e tente a ação novamente.');
    return false;
  }
}

// Aplica uma alteração à sessão em andamento sobre uma cópia do estado e grava o resultado.
function changeSession(change) {
  const next = structuredClone(sessions);
  change(next.find(session => session.status === 'em_andamento'));
  return commit(next);
}

// Desenha uma etapa: cabeçalho (rótulo, título e texto de apoio), área de erro e conteúdo. Também para o
// relógio da partida e leva o foco ao título, para que leitores de tela anunciem a nova etapa.
function show(section, { label, title, lead = '' }) {
  clearInterval(ticker);
  screen.innerHTML = `
    <div class="intro">
      <p class="eyebrow">${label}</p>
      <h1 tabindex="-1">${title}</h1>
      ${lead ? '<p class="lead">' + lead + '</p>' : ''}
    </div>
    <p id="error" class="error" role="alert" hidden></p>
    ${section}`;
  screen.querySelector('h1').focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

// Atalhos para ligar o clique de um botão da tela (pelo id) e o envio do formulário da etapa.
function action(id, listener) {
  screen.querySelector('#' + id).addEventListener('click', listener);
}

function submit(listener) {
  screen.querySelector('#step-form').addEventListener('submit', event => {
    event.preventDefault();
    listener(new FormData(event.currentTarget));
  });
}

// Geram o HTML de botões de opção (obrigatórios) e de itens de <select> a partir de pares [valor, rótulo].
function choices(name, entries) {
  return entries.map(([value, label]) => `
    <label class="choice"><input type="radio" name="${name}" value="${value}" required> <span>${label}</span></label>
  `).join('');
}

function options(entries) {
  return entries.map(([value, label]) => '<option value="' + value + '">' + label + '</option>').join('');
}

// Gera o arquivo no próprio navegador e inicia o download, sem passar pelo servidor.
function download(content, type, name) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadSession(session) {
  const downloadedAt = new Date();
  download(sessionPdf(session, downloadedAt), 'application/pdf', reportFilename(session, downloadedAt));
}

// Gera o HTML de caixas de seleção (permitem marcar várias opções).
function checks(name, entries) {
  return entries.map(([value, label]) => `
    <label class="choice"><input type="checkbox" name="${name}" value="${value}"> <span>${label}</span></label>
  `).join('');
}

// Entrada independente com apelido e alocação automática no piloto.
function intake() {
  show(`
    <form class="panel stack" id="step-form">
<section class="study-intro">
        <h2>Uma pesquisa, duas rodadas</h2>
        <p>Vamos comparar como a forma do tabuleiro influencia sua experiência no Campo Minado. Você jogará uma rodada quadrada e uma hexagonal, em ordem sorteada. Cada rodada dura até dez minutos.</p>
        <p>O jogo salva suas respostas, o tempo, o progresso e as ações de revelar e marcar células neste navegador. Ao terminar, você poderá baixar um PDF com seus resultados. Você pode parar a qualquer momento.</p>
      </section>
      <div class="stack eligibility">
        <label class="check"><input type="checkbox" name="adult" required> Declaro ter 18 anos ou mais.</label>
        <label>Seu apelido
          <input name="nickname" required minlength="2" maxlength="24" placeholder="Ex.: Pixel" autocomplete="off">
          <span class="hint">De 2 a 24 caracteres. Use letras, números, espaços, hífen ou sublinhado. Esse apelido identificará seu relatório.</span>
        </label>
      </div>
      <div class="fields">
        <label>Faixa etária
          <select name="ageRange" required><option value="">Selecione</option>${options(AGE_RANGES)}</select>
        </label>
        <label>Com que frequência você joga jogos digitais, em qualquer plataforma?
          <select name="gamingFrequency" required><option value="">Selecione</option>${options(GAMING_FREQUENCY)}</select>
        </label>
      </div>
      <fieldset>
        <legend>Você já jogou Campo Minado?</legend>
        <div class="choice-row">${choices('played', [['sim', 'Sim'], ['nao', 'Não']])}</div>
      </fieldset>
      <div class="stack" id="played-details" hidden>
        <label>Qual opção descreve melhor seu contato com o Campo Minado?
          <select name="frequency"><option value="">Selecione</option>${options(MINESWEEPER_FREQUENCY)}</select>
        </label>
        <fieldset>
          <legend>Você já venceu uma partida de Campo Minado?</legend>
          <div class="choice-row">${choices('wonBefore', WON_BEFORE)}</div>
        </fieldset>
      </div>
      <fieldset>
        <legend>Você já jogou uma versão hexagonal do Campo Minado ou um jogo de lógica semelhante com células hexagonais (por exemplo, Hexcells)?</legend>
        <div class="choice-row">${choices('playedHex', [['sim', 'Sim'], ['nao', 'Não'], ['nao_sei', 'Não tenho certeza']])}</div>
      </fieldset>
      <fieldset>
        <legend>Quais destes tipos de jogos você joga ou já jogou com frequência? <span class="hint">(marque todos os que se aplicam)</span></legend>
        <div class="rating-choices">${checks('gridTypes', GRID_GAME_TYPES)}</div>
        <label id="other-games" class="conditional-field" hidden>Quais outros jogos baseados em grade?
          <textarea name="otherGridGames" maxlength="500" rows="2" disabled></textarea>
        </label>
      </fieldset>
      <div class="consent" id="authorization">
        <p class="hint">A pesquisa compara duas versões do Campo Minado e registra as respostas e as ações no jogo. Você pode interromper a sessão a qualquer momento. A participação é voluntária. O relatório identifica você pelo apelido escolhido.</p>
        <label class="check"><input type="checkbox" name="authorized" required> Li as informações da pesquisa e concordo em participar voluntariamente.</label>
      </div>
      <div class="actions"><button class="primary" type="submit">Ver instruções</button></div>
    </form>
    `, {
    label: stepLabel(1), title: 'Antes de jogar',
    lead: 'Responda sobre sua experiência. Você vai jogar duas partidas, uma em cada grade.',
  });
  const form = screen.querySelector('form');
  // Mostra ou esconde campos conforme as respostas: detalhes para quem já jogou; alocação e consentimento
  // fora do modo de simulação; e o campo de outros jogos. "Nenhum desses" desmarca as demais opções e vice-versa.
  function updateIntake(event) {
    const played = form.elements.played.value === 'sim';
    screen.querySelector('#played-details').hidden = !played;
    form.elements.frequency.required = played;
    for (const radio of form.querySelectorAll('[name="wonBefore"]')) radio.required = played;
    const types = [...form.querySelectorAll('[name="gridTypes"]')];
    if (event?.target?.name === 'gridTypes') {
      const none = types.find(box => box.value === 'nenhum');
      if (event.target === none && none.checked) types.forEach(box => { if (box !== none) box.checked = false; });
      else if (event.target.checked) none.checked = false;
    }
    const others = types.find(box => box.value === 'outros').checked;
    screen.querySelector('#other-games').hidden = !others;
    form.elements.otherGridGames.disabled = !others;
  }
  form.addEventListener('change', updateIntake);
  updateIntake();
  submit(data => {
    const mode = 'piloto';
    const nickname = data.get('nickname').trim();
    if (!NICKNAME_PATTERN.test(nickname)) {
      showError('Escolha um apelido de 2 a 24 caracteres, usando letras, números, espaços, hífen ou sublinhado.');
      return;
    }
    const gridTypes = data.getAll('gridTypes');
    // Validações que o HTML não cobre: ao menos um tipo de jogo, formato do código e código repetido no
    // mesmo modo. Na simulação, o código é gerado automaticamente.
    if (!gridTypes.length) {
      showError('Marque ao menos uma opção sobre os tipos de jogos, ou “Nenhum desses”.');
      return;
    }
    const code = 'P-' + crypto.randomUUID();
    const startedAt = now();
    const played = data.get('played');
    const profile = {
      adult: data.has('adult'), authorized: data.has('authorized'),
      consentedAt: data.has('authorized') ? startedAt : null,
      nickname,
      ageRange: data.get('ageRange'), gamingFrequency: data.get('gamingFrequency'),
      played, frequency: played === 'sim' ? data.get('frequency') : null,
      wonBefore: played === 'sim' ? data.get('wonBefore') : null,
      playedHex: data.get('playedHex'), gridTypes,
      otherGridGames: gridTypes.includes('outros') ? (data.get('otherGridGames')?.trim() || null) : null,
    };
    const session = createSession({ code, mode, profile, timeLimitMin: DEFAULT_TIME_LIMIT_MIN }, sessions, startedAt);
    if (commit([...sessions, session])) render();
  });
}

// Recorte 5 × 5 usado na figura de vizinhança e na verificação de compreensão.
function miniBoard(grid, showNeighbors) {
  const size = 5;
  const center = 2 * size + 2;
  const around = new Set(neighbors(center, grid, size, size));
  let rows = '';
  for (let row = 0; row < size; row++) {
    let tiles = '';
    for (let column = 0; column < size; column++) {
      const cell = row * size + column;
      const kind = cell === center ? ' center' : showNeighbors && around.has(cell) ? ' neighbor' : '';
      const mark = cell === center ? 'C' : showNeighbors && around.has(cell) ? 'V' : '';
      tiles += `<span class="tile${kind}">${mark}</span>`;
    }
    rows += `<div class="tile-row">${tiles}</div>`;
  }
  return `<figure class="mini-figure"><div class="board mini ${grid}" aria-hidden="true">${rows}</div>
    <figcaption>${GRIDS[grid]}${showNeighbors ? ': ' + around.size + ' vizinhas' : ''}</figcaption></figure>`;
}

// Etapa 2: regras do jogo e figuras de vizinhança das duas grades.
function instructions(session) {
  show(`<div class="panel stack">
    <p>Primeiro você vai conhecer as regras e conferir se entendeu. Depois vêm duas rodadas, uma avaliação após cada rodada e uma comparação final. O cronômetro só começa quando você abrir a primeira célula de cada partida.</p>
    <ul class="rules">
      <li>Revele as células seguras para ganhar. Revelar uma mina encerra a partida.</li>
      <li>Clique com o botão esquerdo para revelar e com o direito (ou tecla F) para colocar ou retirar uma bandeira.</li>
      <li>O número informa quantas minas estão nas células vizinhas. Células sem minas vizinhas abrem uma área automaticamente.</li>
      <li>Cada partida tem tempo máximo de ${minutes(session.timeLimitMs)}. Jogue no seu ritmo.</li>
    </ul>
    <div class="mini-figures">${miniBoard('quadrada', true)}${miniBoard('hexagonal', true)}</div>
    <p class="hint">C: célula central · V: célula vizinha. Nas bordas do tabuleiro, há menos vizinhas.</p>
    <section class="tutorial-practice stack" aria-labelledby="practice-title">
      <h2 id="practice-title">Experimente os comandos</h2>
      <p>Esta área é só um exemplo e não conta nos resultados. Abra a célula de exemplo e experimente marcar uma suspeita.</p>
      <div class="actions">
        <button type="button" id="demo-reveal">Abrir célula de exemplo</button>
        <button type="button" id="demo-flag">Colocar bandeira de exemplo</button>
      </div>
      <p id="demo-feedback" role="status">Durante a partida, clique para abrir. Use o botão direito ou a tecla F para marcar.</p>
    </section>
    <p>Uma pista <strong>2</strong> significa que há duas minas entre as vizinhas dessa célula. Cruze as pistas de células próximas para escolher onde abrir. Uma bandeira marca sua suspeita e pode ser retirada. Você ganha ao abrir todas as células seguras.</p>
    <p>Se encontrar uma mina, a rodada acaba. Confira o resultado e responda sobre aquela experiência antes de passar à próxima. Você pode desistir de uma rodada ou encerrar sua participação pelos controles de ajuda.</p>
    <div class="actions"><button class="primary" id="to-check">Continuar</button></div>
  </div>${sessionControls()}`, {
    label: stepLabel(2), title: 'Como jogar',
    lead: 'O objetivo é o mesmo nas duas rodadas.',
  });
  action('to-check', () => {
    if (changeSession(active => { active.step = 'verificacao'; })) render();
  });
  action('demo-reveal', () => {
    screen.querySelector('#demo-reveal').textContent = '2';
    screen.querySelector('#demo-feedback').textContent = 'A pista 2 indica duas minas nas células vizinhas. Ela não diz quais são as duas células.';
  });
  let flagged = false;
  action('demo-flag', () => {
    flagged = !flagged;
    screen.querySelector('#demo-flag').textContent = flagged ? 'Retirar bandeira de exemplo' : 'Colocar bandeira de exemplo';
    screen.querySelector('#demo-feedback').textContent = flagged
      ? 'A bandeira registra uma suspeita. Você pode retirá-la se mudar de ideia.'
      : 'Bandeira retirada. A célula pode voltar a ser considerada nas suas próximas decisões.';
  });
  wireSessionControls(session);
}

// A compreensão é conferida antes de liberar a primeira rodada.
function comprehension(session) {
  const [squareItem, hexItem, clueItem] = COMPREHENSION;
  const question = item => `<fieldset>
      <legend>${item.question}</legend>
      <div class="choice-row">${choices(item.id, item.options)}</div>
    </fieldset>`;
  show(`<form class="panel stack" id="step-form">
    <div class="mini-figures">${miniBoard('quadrada', false)}${miniBoard('hexagonal', false)}</div>
    ${question(squareItem)}${question(hexItem)}${question(clueItem)}
    <div class="actions"><button class="primary" type="submit">Conferir respostas</button></div>
  </form>${sessionControls()}`, {
    label: stepLabel(3), title: 'Verificação das regras',
    lead: 'Responda com base nas instruções. As respostas não contam como desempenho.',
  });
  submit(data => {
    const answers = Object.fromEntries(COMPREHENSION.map(item => [item.id, data.get(item.id)]));
    if (changeSession(active => saveComprehension(active, answers, now()))) render();
  });
  wireSessionControls(session);
}

// Em caso de erro, explica as respostas e permite rever o tutorial e tentar novamente.
function ready(session) {
  const { score } = session.comprehension;
  const correct = COMPREHENSION.map(item => `<li>${item.question} <strong>${item.options.find(([value]) => value === item.correct)[1]}</strong></li>`).join('');
  show(`<div class="panel stack">
    ${score === COMPREHENSION.length
      ? '<p>Todas as respostas estão corretas.</p>'
      : `<p><strong>${score} de ${COMPREHENSION.length} respostas corretas.</strong> Revise as explicações abaixo e tente novamente.</p>
         <ul class="rules">${correct}</ul>`}
    <div class="actions">${score === COMPREHENSION.length
      ? '<button class="primary" id="start-game">Iniciar primeira partida</button>'
      : '<button class="primary" id="retry-check">Tentar novamente</button><button id="review-tutorial">Rever o tutorial</button>'}</div>
  </div>${sessionControls()}`, {
    label: stepLabel(3), title: 'Pronto para jogar',
    lead: 'A primeira partida será na ' + GRIDS[session.order[0]].toLowerCase() + '.',
  });
  if (score === COMPREHENSION.length) action('start-game', enterGame);
  else {
    action('retry-check', () => {
      if (changeSession(active => { active.step = 'verificacao'; })) render();
    });
    action('review-tutorial', () => {
      if (changeSession(active => { active.step = 'instrucoes'; })) render();
    });
  }
  wireSessionControls(session);
}

// Cria a próxima partida da sessão. O cronômetro só começa na primeira revelação (ver makeMove, em play).
function enterGame() {
  if (changeSession(session => startGame(session, now()))) {
    timerOrigin = null;
    render();
  }
}

// Ajuda e encerramento, exibidos em todas as etapas; o registro de falha técnica só aparece durante a partida.
function sessionControls(duringGame = false) {
  return `<details class="operator panel"><summary>Ajuda e encerramento</summary>
    <div class="actions">${duringGame ? '<button id="technical" type="button">O jogo apresentou um problema</button>' : ''}
      <button id="interrupt" type="button">Encerrar minha participação</button>
    </div>
  </details>`;
}

// Pede confirmação (caixa <dialog>) antes de ações que encerram a partida ou a sessão.
function confirmAction(title, detail, handler) {
  confirmation.querySelector('h2').textContent = title;
  confirmation.querySelector('p').textContent = detail;
  confirmation.returnValue = 'cancelar';
  confirmation.addEventListener('close', () => {
    if (confirmation.returnValue === 'confirmar') handler();
  }, { once: true });
  confirmation.showModal();
}

// Permite encerrar a participação ou informar um problema técnico.
function wireSessionControls(session, duringGame = false) {
  const interrupt = reason => {
    if (changeSession(next => interruptSession(next, reason, now(), elapsed()))) render(session.code, session.mode);
  };
  action('interrupt', () => confirmAction(
    'Encerrar a sessão?', 'A sessão será registrada como incompleta.', () => interrupt('interrupcao'),
  ));
  if (duringGame) action('technical', () => confirmAction(
    'O jogo apresentou um problema?', 'A partida e a sessão serão encerradas com registro da ocorrência.',
    () => interrupt('falha_tecnica'),
  ));
}

// Relógio da partida no formato m:ss.
function formatTime(ms) {
  const seconds = Math.floor((ms ?? 0) / 1000);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

// Cria as 81 células, linha a linha: botões durante a partida e elementos inertes no tabuleiro final.
function createTiles(board, interactive) {
  const tiles = [];
  for (let row = 0; row < BOARD.rows; row++) {
    const rowElement = document.createElement('div');
    rowElement.className = 'tile-row';
    for (let column = 0; column < BOARD.columns; column++) {
      const cell = row * BOARD.columns + column;
      const tile = document.createElement(interactive ? 'button' : 'span');
      if (interactive) {
        tile.type = 'button';
        tile.dataset.cell = cell;
        tile.tabIndex = cell === 0 ? 0 : -1;
      }
      tile.className = 'tile';
      rowElement.append(tile);
      tiles.push(tile);
    }
    board.append(rowElement);
  }
  return tiles;
}

// Atualiza cada célula (número, bandeira ou mina) e a descrição lida por leitores de tela.
function paintTiles(tiles, match, showMines = false) {
  for (const [cell, tile] of tiles.entries()) {
    const opened = match.revealed.includes(cell);
    const flagged = match.flags.includes(cell);
    const mine = showMines && match.mines.includes(cell);
    const number = opened ? clue(match, cell) : 0;
    tile.classList.toggle('open', opened);
    tile.classList.toggle('mine', mine);
    tile.classList.toggle('detonated', cell === match.detonated);
    tile.innerHTML = mine ? '<span class="mine-icon" aria-hidden="true">✹</span>' : flagged ? flagIcon : number || '';
    if (tile.tagName === 'BUTTON') {
      const row = Math.floor(cell / BOARD.columns) + 1;
      const column = cell % BOARD.columns + 1;
      const description = opened ? (number ? number + ' minas vizinhas' : 'revelada, sem minas vizinhas')
        : flagged ? 'bandeira' : 'oculta';
      tile.setAttribute('aria-label', `Linha ${row}, coluna ${column}, ${description}`);
    }
  }
}

// Etapas 4 e 6: a partida. Trata clique, botão direito e teclado, controla o tempo-limite e grava cada jogada.
function play(session) {
  const match = session.games.at(-1);
  const second = session.games.length === 2;
  const limit = session.timeLimitMs;
  show(`<div class="panel game-panel stack">
    <div class="game-stats">
      <span><strong id="flag-count">0</strong> bandeiras</span>
      <span><strong id="time">0:00</strong> de ${formatTime(limit)}</span>
    </div>
    <div class="board ${match.grid}" id="board" role="group" aria-label="${GRIDS[match.grid]} de nove por nove"></div>
    <p class="game-help">Clique para revelar · Botão direito ou F para marcar · Setas para navegar</p>
    <div class="actions game-actions"><button id="quit" type="button">Desistir desta partida</button></div>
  </div>${sessionControls(true)}`, {
    label: second ? stepLabel(6) + ' · Segunda partida' : stepLabel(4) + ' · Primeira partida',
    title: GRIDS[match.grid],
  });
  const board = screen.querySelector('#board');
  const tiles = createTiles(board, true);

  function updateBoard() {
    const latest = game();
    paintTiles(tiles, latest);
    screen.querySelector('#flag-count').textContent = latest.flags.length;
  }

  // Encerra a partida por tempo esgotado; a duração registrada é o próprio limite.
  function timeOut() {
    clearInterval(ticker);
    if (game()?.outcome) return;
    if (changeSession(active => {
      finish(active.games.at(-1), 'tempo_esgotado', now(), limit);
      active.step = 'resultado';
    })) render();
  }

  // Executa uma jogada sobre uma cópia do estado e a grava. A primeira revelação define a origem do
  // cronômetro, e uma jogada feita depois do limite apenas encerra a partida.
  function makeMove(actionName, cell) {
    if (timerOrigin !== null && elapsed() >= limit) {
      timeOut();
      return;
    }
    const instant = performance.now();
    const time = now();
    const next = structuredClone(sessions);
    const active = next.find(item => item.status === 'em_andamento');
    const target = active.games.at(-1);
    const firstReveal = target.startedAt === null && actionName === 'reveal';
    try {
      if (!act(target, actionName, cell, time, firstReveal ? 0 : elapsed())) return;
    } catch (error) {
      showError(error.message);
      return;
    }
    if (target.outcome) active.step = 'resultado';
    if (!commit(next)) return;
    if (firstReveal) timerOrigin = instant;
    if (target.outcome) render();
    else updateBoard();
  }

  // Só a célula com foco fica na ordem de tabulação; as setas movem o foco entre as células.
  board.addEventListener('focusin', event => {
    const tile = event.target.closest('[data-cell]');
    if (!tile) return;
    board.querySelector('[tabindex="0"]').tabIndex = -1;
    tile.tabIndex = 0;
  });
  board.addEventListener('click', event => {
    const tile = event.target.closest('[data-cell]');
    if (tile) makeMove('reveal', Number(tile.dataset.cell));
  });
  board.addEventListener('contextmenu', event => {
    const tile = event.target.closest('[data-cell]');
    if (!tile) return;
    event.preventDefault();
    tile.focus();
    makeMove('flag', Number(tile.dataset.cell));
  });
  // Teclado: F coloca ou retira a bandeira; as setas navegam pelo tabuleiro.
  board.addEventListener('keydown', event => {
    const tile = event.target.closest('[data-cell]');
    if (!tile) return;
    const cell = Number(tile.dataset.cell);
    const row = Math.floor(cell / BOARD.columns);
    const column = cell % BOARD.columns;
    const directions = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };
    if (event.key.toLowerCase() === 'f' && !event.repeat) {
      event.preventDefault();
      makeMove('flag', cell);
    } else if (directions[event.key]) {
      event.preventDefault();
      const [dr, dc] = directions[event.key];
      const r = row + dr;
      const c = column + dc;
      if (r >= 0 && r < BOARD.rows && c >= 0 && c < BOARD.columns) tiles[r * BOARD.columns + c].focus();
    }
  });

  action('quit', () => confirmAction(
    'Desistir desta partida?', 'Seu progresso até aqui ficará registrado.',
    () => {
      if (changeSession(active => {
        finish(active.games.at(-1), 'desistencia', now(), elapsed());
        active.step = 'resultado';
      })) render();
    },
  ));
  wireSessionControls(session, true);
  updateBoard();
  // Atualiza o relógio quatro vezes por segundo e encerra a partida ao atingir o tempo-limite.
  const timeDisplay = screen.querySelector('#time');
  ticker = setInterval(() => {
    const ms = elapsed();
    timeDisplay.textContent = formatTime(ms);
    if (ms !== null && ms >= limit) timeOut();
  }, 250);
}

// Resultado da partida: desfecho, tempo, células reveladas e tabuleiro final (com as minas, em caso de derrota).
function result(session) {
  const match = session.games.at(-1);
  const titles = {
    vitoria: 'Tabuleiro limpo!', derrota: 'Game over', desistencia: 'Rodada encerrada', tempo_esgotado: 'Tempo esgotado',
  };
  const messages = {
    vitoria: 'Você revelou todas as células seguras.',
    derrota: 'Você encontrou uma mina. Ela está destacada no tabuleiro.',
    desistencia: 'Aqui está o progresso que você alcançou nesta rodada.',
    tempo_esgotado: 'A partida atingiu o tempo-limite. Aqui está o progresso que você alcançou.',
  };
  show(`<div class="panel stack round-result ${match.outcome}">
    <dl class="result-stats">
      <div><dt>Desfecho</dt><dd>${OUTCOMES[match.outcome]}</dd></div>
      <div><dt>Tempo</dt><dd>${formatDuration(match.durationMs)}</dd></div>
      <div><dt>Células seguras</dt><dd>${match.revealed.length} de ${SAFE_CELLS} · ${formatPercent(percentRevealed(match))}</dd></div>
    </dl>
    <div class="actions"><button class="primary" id="continue-round">Avaliar a rodada</button></div>
    <div class="board finished-board ${match.grid}" id="final-board" aria-hidden="true"></div>
  </div>${sessionControls()}`, {
    label: 'Resultado da rodada ' + session.games.length + ' · ' + GRIDS[match.grid],
    title: titles[match.outcome], lead: messages[match.outcome],
  });
  const board = screen.querySelector('#final-board');
  paintTiles(createTiles(board, false), match, match.outcome === 'derrota');
  action('continue-round', () => {
    if (changeSession(active => { active.step = 'avaliacao'; })) render();
  });
  wireSessionControls(session);
}

// Etapas 5 e 7: avaliação da partida (C.3): SEQ, esforço mental, chutes e observação opcional.
function evaluation(session) {
  const match = session.games.at(-1);
  const seq = [1, 2, 3, 4, 5, 6, 7].map(value => [value, value + (SEQ_LABELS[value] ? ' · ' + SEQ_LABELS[value] : '')]);
  const effort = EFFORT_LABELS.map((label, index) => [index + 1, (index + 1) + ' · ' + label]);
  show(`<form class="panel stack" id="step-form">
    <fieldset>
      <legend>De modo geral, quão difícil ou fácil foi esta partida?</legend>
      <div class="choice-row scale-row">${choices('seq', seq)}</div>
    </fieldset>
    <fieldset>
      <legend>Quanto esforço mental você investiu nesta partida?</legend>
      <div class="rating-choices">${choices('effort', effort)}</div>
    </fieldset>
    <fieldset>
      <legend>Durante esta partida, quantas vezes você revelou uma célula sem ter certeza de que ela era segura?</legend>
      <div class="choice-row">${choices('guesses', GUESSES)}</div>
    </fieldset>
    <label>Algo dificultou a leitura dos números ou das vizinhanças nesta grade? <span class="hint">(opcional)</span>
      <textarea name="note" rows="2" maxlength="1000"></textarea>
    </label>
    <div class="actions"><button class="primary" type="submit">Salvar avaliação</button></div>
  </form>${sessionControls()}`, {
    label: stepLabel(session.games.length === 1 ? 5 : 7),
    title: 'Avalie a partida', lead: GRIDS[match.grid] + ' · ' + OUTCOMES[match.outcome],
  });
  submit(data => {
    const answer = {
      seq: Number(data.get('seq')), effort: Number(data.get('effort')), guesses: data.get('guesses'),
      note: data.get('note').trim() || null,
    };
    if (changeSession(active => saveEvaluation(active, answer))) render();
  });
  wireSessionControls(session);
}

// Transição para a segunda partida, na outra grade.
function nextGame(session) {
  show(`<div class="panel stack">
    <p>Agora você vai jogar na ${GRIDS[session.order[1]].toLowerCase()}.</p>
    <div class="actions"><button class="primary" id="start-game">Iniciar segunda partida</button></div>
  </div>${sessionControls()}`, {
    label: stepLabel(6), title: 'Segunda partida',
    lead: 'A avaliação da primeira partida foi registrada.',
  });
  action('start-game', enterGame);
  wireSessionControls(session);
}

// Etapa 8: comparação final entre as grades (C.4), com justificativa obrigatória. Conclui a sessão.
function comparison(session) {
  const grids = Object.entries(GRIDS);
  const question = (name, legend, extra) => `<fieldset>
      <legend>${legend}</legend>
      <div class="choice-row">${choices(name, [...grids, extra])}</div>
    </fieldset>`;
  show(`<form class="panel stack" id="step-form">
    ${question('easier', 'Qual versão você considerou mais fácil?', ['equivalente', 'Dificuldade equivalente'])}
    ${question('safer', 'Em qual versão você se sentiu mais seguro para tomar decisões?', ['igual', 'Igualmente seguro nas duas'])}
    ${question('preferred', 'Se fosse jogar novamente, qual versão escolheria?', ['indiferente', 'Indiferente'])}
    <label>Quais aspectos influenciaram suas respostas?
      <textarea name="reason" rows="4" required maxlength="2000"></textarea>
    </label>
    <div class="actions"><button class="primary" type="submit">Concluir sessão</button></div>
  </form>${sessionControls()}`, {
    label: stepLabel(8), title: 'Compare as versões',
  });
  submit(data => {
    const explanation = data.get('reason').trim();
    if (!explanation) {
      showError('Escreva uma breve justificativa.');
      return;
    }
    const answer = {
      easier: data.get('easier'), safer: data.get('safer'), preferred: data.get('preferred'), explanation,
    };
    if (changeSession(active => completeSession(active, answer, now()))) {
      render(session.code, session.mode);
    }
  });
  wireSessionControls(session);
}

// A pessoa baixa um PDF exclusivo da sua sessão.
function summary(session) {
  const complete = session.status === 'concluida';
  show(`<div class="panel stack">
    <p>Seu relatório reúne as duas rodadas, o tempo, o progresso, as métricas e suas respostas. O nome do arquivo usa seu apelido e o horário do download em Brasília.</p>
    <div class="actions"><button class="primary" id="download-session">Baixar meu relatório em PDF</button>
      <button id="new-session">Voltar ao início</button></div>
  </div>`, {
    label: 'Participação registrada', title: complete ? 'Obrigado por jogar!' : 'Participação encerrada',
    lead: 'Seus registros foram salvos neste navegador.',
  });
  action('download-session', () => downloadSession(session));
  action('new-session', () => render());
}

// Escolhe a tela pela etapa da sessão em andamento. Sem sessão ativa, mostra o resumo da sessão que
// acabou de ser encerrada (quando informada) ou o formulário inicial.
function render(closedCode, closedMode) {
  const session = current();
  if (!session) {
    const closed = sessions.find(item => item.code === closedCode && item.mode === closedMode);
    if (closed) summary(closed);
    else intake();
    return;
  }
  const pages = {
    instrucoes: instructions, verificacao: comprehension, pronto: ready, partida: play, resultado: result,
    avaliacao: evaluation, proxima: nextGame, comparacao: comparison,
  };
  pages[session.step](session);
}

// Carrega as sessões salvas e retoma a etapa em que a sessão em andamento parou. Se a página foi
// recarregada durante uma partida que já tinha jogadas, a sessão é encerrada como falha técnica.
function load() {
  try {
    // Confirma que o armazenamento local aceita gravação antes de ler os dados.
    const probe = storageKey + '-teste';
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
    sessions = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    if (!Array.isArray(sessions)) throw new Error('Formato de armazenamento desconhecido');
    const session = current();
    const match = session?.step === 'partida' ? session.games.at(-1) : null;
    if (match?.events.length) {
      const next = structuredClone(sessions);
      const active = next.find(item => item.status === 'em_andamento');
      // Depois de recarregar a página, a duração exata da partida interrompida não está disponível.
      interruptSession(active, 'falha_tecnica', now(), null);
      persist(next);
      render(session.code, session.mode);
      return;
    }
    render();
  } catch {
    show('<p>Verifique se o armazenamento local está disponível e recarregue a página.</p>', {
      label: 'Campo Minado · v' + VERSION, title: 'Armazenamento indisponível',
    });
  }
}

// Impede que o aplicativo fique aberto em duas abas ao mesmo tempo, o que poderia sobrescrever registros.
// A trava pertence a esta aba enquanto ela estiver aberta (a promessa devolvida nunca termina).
if (navigator.locks) {
  navigator.locks.request(storageKey, { ifAvailable: true }, lock => {
    if (!lock) {
      show('<p>Feche a outra aba do Campo Minado e recarregue esta página.</p>', {
        label: 'Campo Minado', title: 'O aplicativo já está aberto',
      });
      return;
    }
    load();
    return new Promise(() => {});
  });
} else {
  show('<p>Abra o endereço local em um navegador atualizado, como Microsoft Edge ou Google Chrome.</p>', {
    label: 'Campo Minado', title: 'Navegador incompatível',
  });
}
