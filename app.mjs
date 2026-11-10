import { act, BOARD, clue, finish, GRIDS, percentRevealed, SAFE_CELLS } from './game.mjs';
import { formatDuration, formatPercent, OUTCOMES, reportContent, reportDocument } from './report.mjs';
import {
  completeSession, createSession, exportData, interruptSession, MODES, RATINGS, saveRating, startGame, VERSION,
} from './study.mjs';

const screen = document.querySelector('#screen');
const confirmation = document.querySelector('#confirmation');
const storageKey = 'campo-minado-tcc-v1';
let sessions = [];
let timerOrigin = null;
let ticker;

const current = () => sessions.find(session => session.status === 'em_andamento');
const game = () => current()?.games.at(-1);
const now = () => new Date().toISOString();
const elapsed = () => timerOrigin === null ? null : Math.max(0, Math.round(performance.now() - timerOrigin));
const flagIcon = '<span class="flag-icon" aria-hidden="true"></span>';

function persist(next) {
  localStorage.setItem(storageKey, JSON.stringify(next));
  sessions = next;
}

function showError(message) {
  const error = document.querySelector('#error');
  error.textContent = message;
  error.hidden = false;
}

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

function changeSession(change) {
  const next = structuredClone(sessions);
  change(next.find(session => session.status === 'em_andamento'));
  return commit(next);
}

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

function action(id, listener) {
  screen.querySelector('#' + id).addEventListener('click', listener);
}

function submit(listener) {
  screen.querySelector('#step-form').addEventListener('submit', event => {
    event.preventDefault();
    listener(new FormData(event.currentTarget));
  });
}

function choices(name, entries) {
  return entries.map(([value, label]) => `
    <label class="choice"><input type="radio" name="${name}" value="${value}" required> <span>${label}</span></label>
  `).join('');
}

function options(entries) {
  return entries.map(([value, label]) => '<option value="' + value + '">' + label + '</option>').join('');
}

function exportButtons(mode) {
  return `<div class="actions export-actions">
    <button type="button" data-export="sessoes" data-mode="${mode}">Sessões</button>
    <button type="button" data-export="partidas" data-mode="${mode}">Partidas</button>
    <button type="button" data-export="eventos" data-mode="${mode}">Eventos</button>
  </div>`;
}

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

function wireReports() {
  for (const button of screen.querySelectorAll('[data-report]')) {
    button.addEventListener('click', () => showReport(button.dataset.report));
  }
}

function showReport(mode) {
  const selected = sessions.filter(session => session.mode === mode);
  show(`<div class="actions report-actions">
    <button type="button" class="primary" id="download-report">Baixar relatório</button>
    <button type="button" id="close-report">Voltar ao início</button>
  </div>
  <div class="panel">${reportContent(selected)}</div>
  <details class="operator panel"><summary>Arquivos CSV para análise</summary>${exportButtons(mode)}</details>`, {
    label: MODES[mode], title: 'Relatório de desempenho',
    lead: 'Resultados salvos neste navegador.',
  });
  action('download-report', () => download(reportDocument(selected, mode), 'text/html;charset=utf-8', `campo-minado-${mode}-relatorio.html`));
  action('close-report', () => render());
  for (const button of screen.querySelectorAll('[data-export]')) {
    button.addEventListener('click', () => {
      const type = button.dataset.export;
      download(exportData(selected)[type], 'text/csv;charset=utf-8', `campo-minado-${mode}-${type}.csv`);
    });
  }
}

function intake() {
  const modesWithData = Object.entries(MODES).filter(([mode]) => sessions.some(session => session.mode === mode));
  show(`
    <form class="panel stack" id="step-form">
      <div class="fields">
        <label>Apelido (opcional)
          <input name="nickname" maxlength="32" placeholder="Ex.: Pixel" autocomplete="off">
        </label>
        <label>Modo da sessão
          <select name="mode">${options(Object.entries(MODES))}</select>
        </label>
      </div>
      <div class="stack eligibility">
        <label class="check"><input type="checkbox" name="adult" required> Tenho 18 anos ou mais.</label>
        <div class="consent" id="authorization" hidden>
          <p class="hint">A pesquisa compara duas versões do Campo Minado e registra as respostas e as ações no jogo. Você pode interromper a sessão a qualquer momento. Leia também as informações entregues pelo aplicador.</p>
          <label class="check"><input type="checkbox" name="authorized"> Li as informações da pesquisa e concordo em participar voluntariamente.</label>
        </div>
      </div>
      <fieldset>
        <legend>Você já jogou Campo Minado?</legend>
        <div class="choice-row">${choices('played', [['sim', 'Sim'], ['nao', 'Não']])}</div>
      </fieldset>
      <label id="frequency" hidden>Qual opção descreve melhor seu contato com o Campo Minado?
        <select name="frequency">
          <option value="">Selecione</option>
          ${options([
            ['uma_vez', 'Joguei uma vez e nunca mais'],
            ['mais_de_uma_vez_parou', 'Joguei mais de uma vez, mas já faz tempo que não jogo'],
            ['ocasional', 'Jogo de vez em quando, menos de uma vez por mês'],
            ['mensal', 'Jogo uma ou algumas vezes por mês'],
            ['semanal_ou_mais', 'Jogo toda semana ou com mais frequência'],
          ])}
        </select>
      </label>
      <fieldset>
        <legend>Já jogou uma versão hexagonal?</legend>
        <div class="choice-row">${choices('playedHex', [['sim', 'Sim'], ['nao', 'Não'], ['nao_sei', 'Não tenho certeza']])}</div>
      </fieldset>
      <fieldset>
        <legend>Você costuma jogar outros jogos baseados em grade?</legend>
        <div class="choice-row">${choices('playsOtherGrids', [['sim', 'Sim'], ['nao', 'Não']])}</div>
        <label id="other-games" class="conditional-field" hidden>Quais jogos? <span class="hint">(opcional)</span>
          <textarea name="otherGames" maxlength="500" rows="2" disabled></textarea>
        </label>
      </fieldset>
      <div class="actions"><button class="primary" type="submit">Ver instruções</button></div>
    </form>
    ${modesWithData.length ? `<details class="operator panel">
      <summary>Relatórios do aplicador</summary>
      <div class="actions">${modesWithData.map(([mode, name]) => `<button type="button" data-report="${mode}">${name}</button>`).join('')}</div>
    </details>` : ''}`, {
    label: 'Etapa 1 de 7', title: 'Antes de jogar',
    lead: 'Responda sobre sua experiência. Você vai jogar duas partidas, uma em cada grade.',
  });
  const form = screen.querySelector('form');
  function updateIntake() {
    const played = form.elements.played.value === 'sim';
    const research = form.elements.mode.value !== 'simulacao';
    const playsOtherGrids = form.elements.playsOtherGrids.value === 'sim';
    screen.querySelector('#frequency').hidden = !played;
    form.elements.frequency.required = played;
    screen.querySelector('#authorization').hidden = !research;
    form.elements.authorized.required = research;
    screen.querySelector('#other-games').hidden = !playsOtherGrids;
    form.elements.otherGames.disabled = !playsOtherGrids;
  }
  form.addEventListener('change', updateIntake);
  updateIntake();
  submit(data => {
    const mode = data.get('mode');
    const code = crypto.randomUUID();
    const startedAt = now();
    const played = data.get('played');
    const profile = {
      adult: data.has('adult'), authorized: mode === 'simulacao' ? null : data.has('authorized'),
      nickname: data.get('nickname').trim() || null,
      consentedAt: mode !== 'simulacao' && data.has('authorized') ? startedAt : null,
      played, frequency: played === 'sim' ? data.get('frequency') : null,
      playedHex: data.get('playedHex'), playsOtherGrids: data.get('playsOtherGrids'),
      otherGames: data.get('otherGames')?.trim() ?? null,
    };
    const session = createSession({ code, mode, profile }, sessions, startedAt);
    if (commit([...sessions, session])) render();
  });
  wireReports();
}

function instructions(session) {
  show(`<div class="panel stack">
    <ul class="rules">
      <li>Revele as células seguras para ganhar. Revelar uma mina encerra a partida.</li>
      <li>Clique com o botão esquerdo para revelar e com o direito para colocar ou retirar uma bandeira.</li>
      <li>O número informa quantas minas estão nas células vizinhas. Células sem minas vizinhas abrem uma área automaticamente.</li>
    </ul>
    <div class="actions"><button class="primary" id="start-game">Iniciar primeira partida</button></div>
  </div>${operator()}`, {
    label: 'Etapa 2 de 7', title: 'Como jogar',
    lead: 'O objetivo é o mesmo nas duas rodadas.',
  });
  action('start-game', enterGame);
  wireOperator(session);
}

function enterGame() {
  if (changeSession(session => startGame(session, now()))) {
    timerOrigin = null;
    render();
  }
}

function operator(duringGame = false) {
  return `<details class="operator panel"><summary>Controles do aplicador</summary>
    <div class="actions">${duringGame ? '<button id="technical" type="button">Registrar falha técnica</button>' : ''}
      <button id="interrupt" type="button">Encerrar sessão incompleta</button>
    </div>
  </details>`;
}

function confirmAction(title, detail, handler) {
  confirmation.querySelector('h2').textContent = title;
  confirmation.querySelector('p').textContent = detail;
  confirmation.returnValue = 'cancelar';
  confirmation.addEventListener('close', () => {
    if (confirmation.returnValue === 'confirmar') handler();
  }, { once: true });
  confirmation.showModal();
}

function wireOperator(session, duringGame = false) {
  const interrupt = reason => {
    if (changeSession(next => interruptSession(next, reason, now(), elapsed()))) render(session.code, session.mode);
  };
  action('interrupt', () => confirmAction(
    'Encerrar a sessão?', 'A sessão será registrada como incompleta.', () => interrupt('interrupcao'),
  ));
  if (duringGame) action('technical', () => confirmAction(
    'Registrar falha técnica?', 'A partida e a sessão serão encerradas com registro da ocorrência.',
    () => interrupt('falha_tecnica'),
  ));
}

function formatTime(ms) {
  const seconds = Math.floor((ms ?? 0) / 1000);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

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

function play(session) {
  const match = session.games.at(-1);
  const second = session.games.length === 2;
  show(`<div class="panel game-panel stack">
    <div class="game-stats">
      <span><strong id="flag-count">0</strong> bandeiras</span>
      <span><strong id="time">0:00</strong> de partida</span>
    </div>
    <div class="board ${match.grid}" id="board" role="group" aria-label="${GRIDS[match.grid]} de nove por nove"></div>
    <p class="game-help">Clique para revelar · Botão direito ou F para marcar · Setas para navegar</p>
    <div class="actions game-actions"><button id="quit" type="button">Desistir desta partida</button></div>
  </div>${operator(true)}`, {
    label: second ? 'Etapa 5 de 7 · Segunda partida' : 'Etapa 3 de 7 · Primeira partida',
    title: GRIDS[match.grid],
  });
  const board = screen.querySelector('#board');
  const tiles = createTiles(board, true);

  function updateBoard() {
    const latest = game();
    paintTiles(tiles, latest);
    screen.querySelector('#flag-count').textContent = latest.flags.length;
  }

  function makeMove(actionName, cell) {
    const instant = performance.now();
    const time = now();
    const next = structuredClone(sessions);
    const active = next.find(item => item.status === 'em_andamento');
    const target = active.games.at(-1);
    const firstReveal = target.startedAt === null && actionName === 'reveal';
    if (!act(target, actionName, cell, time, firstReveal ? 0 : elapsed())) return;
    if (target.outcome) active.step = 'resultado';
    if (!commit(next)) return;
    if (firstReveal) timerOrigin = instant;
    if (target.outcome) render();
    else updateBoard();
  }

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
  wireOperator(session, true);
  updateBoard();
  const timeDisplay = screen.querySelector('#time');
  ticker = setInterval(() => { timeDisplay.textContent = formatTime(elapsed()); }, 250);
}

function result(session) {
  const match = session.games.at(-1);
  const titles = { vitoria: 'Tabuleiro limpo!', derrota: 'Game over', desistencia: 'Rodada encerrada' };
  const messages = {
    vitoria: 'Você revelou todas as células seguras.',
    derrota: 'Você encontrou uma mina. Ela está destacada no tabuleiro.',
    desistencia: 'Aqui está o progresso que você alcançou nesta rodada.',
  };
  show(`<div class="panel stack round-result ${match.outcome}">
    <dl class="result-stats">
      <div><dt>Desfecho</dt><dd>${OUTCOMES[match.outcome]}</dd></div>
      <div><dt>Tempo</dt><dd>${formatDuration(match.durationMs)}</dd></div>
      <div><dt>Células seguras</dt><dd>${match.revealed.length} de ${SAFE_CELLS} · ${formatPercent(percentRevealed(match))}</dd></div>
    </dl>
    <div class="actions"><button class="primary" id="continue-round">Avaliar a rodada</button></div>
    <div class="board finished-board ${match.grid}" id="final-board" aria-hidden="true"></div>
  </div>${operator()}`, {
    label: 'Resultado da rodada ' + session.games.length + ' · ' + GRIDS[match.grid],
    title: titles[match.outcome], lead: messages[match.outcome],
  });
  const board = screen.querySelector('#final-board');
  paintTiles(createTiles(board, false), match, match.outcome === 'derrota');
  action('continue-round', () => {
    if (changeSession(active => { active.step = 'avaliacao'; })) render();
  });
  wireOperator(session);
}

function rating(session) {
  const match = session.games.at(-1);
  show(`<form class="panel stack" id="step-form">
    <fieldset>
      <legend>Como você avalia a dificuldade desta versão?</legend>
      <div class="rating-choices">${choices('rating', RATINGS.map((label, index) => [index + 1, (index + 1) + ' · ' + label]))}</div>
    </fieldset>
    <div class="actions"><button class="primary" type="submit">Salvar avaliação</button></div>
  </form>${operator()}`, {
    label: session.games.length === 1 ? 'Etapa 4 de 7' : 'Etapa 6 de 7',
    title: 'Avalie a partida', lead: GRIDS[match.grid] + ' · ' + OUTCOMES[match.outcome],
  });
  submit(data => {
    if (changeSession(active => saveRating(active, Number(data.get('rating'))))) render();
  });
  wireOperator(session);
}

function nextGame(session) {
  show(`<div class="panel stack">
    <p>Agora você vai jogar na ${GRIDS[session.order[1]].toLowerCase()}.</p>
    <div class="actions"><button class="primary" id="start-game">Iniciar segunda partida</button></div>
  </div>${operator()}`, {
    label: 'Etapa 5 de 7', title: 'Segunda partida',
    lead: 'A avaliação da primeira partida foi registrada.',
  });
  action('start-game', enterGame);
  wireOperator(session);
}

function comparison(session) {
  show(`<form class="panel stack" id="step-form">
    <fieldset>
      <legend>Qual versão você considerou mais fácil?</legend>
      <div class="choice-row">${choices('easier', [...Object.entries(GRIDS), ['equivalente', 'Dificuldade equivalente']])}</div>
    </fieldset>
    <label>Quais aspectos influenciaram sua resposta?
      <textarea name="reason" rows="4" required maxlength="2000"></textarea>
    </label>
    <div class="actions"><button class="primary" type="submit">Concluir sessão</button></div>
  </form>${operator()}`, {
    label: 'Etapa 7 de 7', title: 'Compare as versões',
  });
  submit(data => {
    const explanation = data.get('reason').trim();
    if (!explanation) {
      showError('Escreva uma breve justificativa.');
      return;
    }
    if (changeSession(active => completeSession(active, data.get('easier'), explanation, now()))) {
      render(session.code, session.mode);
    }
  });
  wireOperator(session);
}

function summary(session) {
  const complete = session.status === 'concluida';
  show(`<div class="panel stack">
    <p>${complete ? 'Obrigado pela participação.' : 'O aplicador pode conferir o registro da ocorrência na exportação.'}</p>
    <div class="actions"><button class="primary" id="new-session">Voltar ao início</button></div>
  </div>
  <details class="operator panel"><summary>Relatório do aplicador</summary>
    <div class="actions"><button type="button" data-report="${session.mode}">Ver relatório</button></div>
  </details>`, {
    label: MODES[session.mode],
    title: complete ? 'Sessão concluída' : 'Sessão incompleta',
    lead: 'Os registros desta sessão foram salvos neste navegador.',
  });
  action('new-session', () => render());
  wireReports();
}

function render(closedCode, closedMode) {
  const session = current();
  if (!session) {
    const closed = sessions.find(item => item.code === closedCode && item.mode === closedMode);
    if (closed) summary(closed);
    else intake();
    return;
  }
  const pages = { instrucoes: instructions, partida: play, resultado: result, avaliacao: rating, proxima: nextGame, comparacao: comparison };
  pages[session.step](session);
}

function load() {
  try {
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
      // After a reload the exact duration of the interrupted game is unavailable.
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
