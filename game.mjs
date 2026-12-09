export const BOARD = Object.freeze({ rows: 9, columns: 9, cells: 81, mines: 10 });
export const SAFE_CELLS = BOARD.cells - BOARD.mines;
export const GRIDS = Object.freeze({
  quadrada: 'Grade quadrada',
  hexagonal: 'Grade hexagonal',
});

const squareOffsets = [
  [-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1],
];

export function neighbors(cell, grid, rows = BOARD.rows, columns = BOARD.columns) {
  const row = Math.floor(cell / columns);
  const column = cell % columns;
  const shift = row % 2;
  const offsets = grid === 'hexagonal'
    ? [[0, -1], [0, 1], [-1, shift - 1], [-1, shift], [1, shift - 1], [1, shift]]
    : squareOffsets;
  return offsets.map(([dr, dc]) => [row + dr, column + dc])
    .filter(([r, c]) => r >= 0 && r < rows && c >= 0 && c < columns)
    .map(([r, c]) => r * columns + c);
}

// Jogador que aplica apenas deduções locais, sem chutar e sem usar a contagem total de minas: (a) regra da
// pista única (uma pista já satisfeita libera as vizinhas ocultas; uma pista que exige todas as ocultas marca-as
// como minas) e (b) regra do subconjunto entre duas pistas. Devolve true quando essas deduções, a partir da
// primeira revelação, bastam para revelar todas as células seguras. É o mesmo procedimento da função jogar()
// de testes/simulacao_3bv.py, que confere esta implementação de forma independente.
export function solvableByDeduction(mines, grid, firstCell) {
  const cells = BOARD.cells;
  const isMine = new Array(cells).fill(false);
  for (const mine of mines) isMine[mine] = true;
  if (isMine[firstCell]) return false;
  const nb = Array.from({ length: cells }, (_, cell) => neighbors(cell, grid));
  const value = nb.map(list => list.filter(next => isMine[next]).length);
  const state = new Array(cells).fill(0); // 0 oculta, 1 revelada, 2 mina deduzida
  let revealed = 0;
  const reveal = cell => {
    const pending = [cell];
    while (pending.length) {
      const current = pending.pop();
      if (state[current]) continue;
      state[current] = 1;
      revealed += 1;
      if (value[current] === 0) pending.push(...nb[current].filter(next => state[next] === 0));
    }
  };
  reveal(firstCell);
  while (revealed < SAFE_CELLS) {
    let progress = false;
    const constraints = [];
    for (let cell = 0; cell < cells; cell++) {
      if (state[cell] !== 1 || value[cell] === 0) continue;
      const hidden = nb[cell].filter(next => state[next] === 0);
      if (!hidden.length) continue;
      const left = value[cell] - nb[cell].filter(next => state[next] === 2).length;
      constraints.push({ hidden, left });
    }
    for (const { hidden, left } of constraints) {
      if (left === 0) {
        for (const next of hidden) if (state[next] === 0) { reveal(next); progress = true; }
      } else if (left === hidden.length) {
        for (const next of hidden) if (state[next] === 0) { state[next] = 2; progress = true; }
      }
    }
    if (!progress) {
      const unique = [...new Map(constraints.map(c => [c.hidden.join(',') + '/' + c.left, c])).values()];
      for (const a of unique) {
        for (const b of unique) {
          if (a === b || a.hidden.length >= b.hidden.length || !a.hidden.every(next => b.hidden.includes(next))) continue;
          const diff = b.hidden.filter(next => !a.hidden.includes(next));
          const extra = b.left - a.left;
          if (extra === 0) {
            for (const next of diff) if (state[next] === 0) { reveal(next); progress = true; }
          } else if (extra === diff.length) {
            for (const next of diff) if (state[next] === 0) { state[next] = 2; progress = true; }
          }
        }
        if (progress) break;
      }
    }
    if (!progress) return false;
  }
  return true;
}

// Limite de segurança para o número de sorteios; nas simulações (cerca de 140.000 tabuleiros), nenhum tabuleiro
// exigiu mais de 8 sorteios.
export const MAX_ATTEMPTS = 1000;

// Sorteio das minas (versão 0.5.0). A célula da primeira revelação e as suas vizinhas ficam livres de minas, o que
// garante uma abertura automática no primeiro clique. As dez minas são escolhidas entre as demais células por
// embaralhamento parcial de Fisher–Yates, com um gerador congruencial linear inicializado pela semente. Se o
// tabuleiro não puder ser vencido só com deduções locais (solvableByDeduction), o sorteio é refeito continuando
// a mesma sequência do gerador; assim, a semente e a primeira célula continuam determinando o tabuleiro.
export function placeMines(seed, safeCell, grid, maxAttempts = MAX_ATTEMPTS) {
  let state = seed >>> 0;
  const protectedCells = new Set([safeCell, ...neighbors(safeCell, grid)]);
  const free = Array.from({ length: BOARD.cells }, (_, cell) => cell).filter(cell => !protectedCells.has(cell));
  let mines = [];
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const pool = free.slice();
    for (let i = 0; i < BOARD.mines; i++) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const next = i + Math.floor((state / 2 ** 32) * (pool.length - i));
      [pool[i], pool[next]] = [pool[next], pool[i]];
    }
    mines = pool.slice(0, BOARD.mines).sort((a, b) => a - b);
    if (solvableByDeduction(mines, grid, safeCell)) return { mines, attempts: attempt };
  }
  throw new Error('Não foi possível gerar um tabuleiro resolúvel. Tente revelar outra célula.');
}

export function newGame(grid, seed, now) {
  return {
    grid, seed, enteredAt: now, startedAt: null, endedAt: null, firstCell: null,
    mines: [], flags: [], revealed: [], events: [], outcome: null, detonated: null,
    durationMs: null, attempts: null,
  };
}

export function clue(game, cell) {
  return neighbors(cell, game.grid).filter(next => game.mines.includes(next)).length;
}

export function percentRevealed(game) {
  return 100 * game.revealed.length / SAFE_CELLS;
}

export function act(game, action, cell, now, elapsedMs) {
  if (game.outcome || !Number.isInteger(cell) || cell < 0 || cell >= BOARD.cells
      || game.revealed.includes(cell)) return false;
  const flagged = game.flags.includes(cell);
  if (action === 'flag') {
    game.flags = flagged ? game.flags.filter(next => next !== cell) : [...game.flags, cell];
    record(game, flagged ? 'desmarcar' : 'marcar', cell, [], now, elapsedMs);
    return true;
  }
  if (action !== 'reveal' || flagged) return false;

  if (game.startedAt === null) {
    const placed = placeMines(game.seed, cell, game.grid);
    game.startedAt = now;
    game.firstCell = cell;
    game.mines = placed.mines;
    game.attempts = placed.attempts;
  }
  if (game.mines.includes(cell)) {
    game.detonated = cell;
    record(game, 'revelar', cell, [], now, elapsedMs);
    finish(game, 'derrota', now, elapsedMs);
    return true;
  }

  const seen = new Set(game.revealed);
  const opened = [];
  const pending = [cell];
  while (pending.length) {
    const next = pending.pop();
    if (seen.has(next) || game.flags.includes(next) || game.mines.includes(next)) continue;
    seen.add(next);
    opened.push(next);
    if (clue(game, next) === 0) pending.push(...neighbors(next, game.grid));
  }
  game.revealed.push(...opened);
  record(game, 'revelar', cell, opened, now, elapsedMs);
  if (seen.size === SAFE_CELLS) finish(game, 'vitoria', now, elapsedMs);
  return true;
}

function record(game, type, cell, opened, now, elapsedMs) {
  game.events.push({
    type, cell, opened, at: now, elapsedMs: game.startedAt === null ? null : elapsedMs,
  });
}

export function finish(game, outcome, now, elapsedMs) {
  if (game.outcome) return;
  game.outcome = outcome;
  game.endedAt = now;
  game.durationMs = game.startedAt === null ? null : elapsedMs;
  record(game, outcome, null, [], now, elapsedMs);
}

// 3BV (Bechtel's Board Benchmark Value): número mínimo de cliques de revelação para vencer sem bandeiras.
// Cada região conexa de células seguras com zero minas vizinhas (abertura) vale 1; cada célula numerada
// que não faz fronteira com uma abertura também vale 1 (Cicvárek, 2017; minesweepergame.com).
export function boardStructure(mines, grid, rows = BOARD.rows, columns = BOARD.columns) {
  const cells = rows * columns;
  const isMine = new Set(mines);
  const value = Array.from({ length: cells }, (_, cell) => (
    isMine.has(cell) ? null : neighbors(cell, grid, rows, columns).filter(next => isMine.has(next)).length
  ));
  const opening = new Array(cells).fill(-1);
  let openings = 0;
  for (let cell = 0; cell < cells; cell++) {
    if (value[cell] !== 0 || opening[cell] >= 0) continue;
    const pending = [cell];
    opening[cell] = openings;
    while (pending.length) {
      const current = pending.pop();
      for (const next of neighbors(current, grid, rows, columns)) {
        if (value[next] === 0 && opening[next] < 0) {
          opening[next] = openings;
          pending.push(next);
        }
      }
    }
    openings += 1;
  }
  const isolated = [];
  for (let cell = 0; cell < cells; cell++) {
    if (value[cell] === null || value[cell] === 0) continue;
    if (!neighbors(cell, grid, rows, columns).some(next => value[next] === 0)) isolated.push(cell);
  }
  return { value, opening, openings, isolated, bbbv: openings + isolated.length };
}

// Medidas derivadas de uma partida. Retorna null nos campos que dependem da posição das minas
// quando a partida terminou antes da primeira revelação.
export function gameMetrics(game) {
  const count = type => game.events.filter(event => event.type === type).length;
  const actions = { revelar: count('revelar'), marcar: count('marcar'), desmarcar: count('desmarcar') };
  actions.total = actions.revelar + actions.marcar + actions.desmarcar;
  const firstReveal = game.events.find(event => event.type === 'revelar');
  const metrics = {
    actions,
    firstRevealOpened: firstReveal ? firstReveal.opened.length : null,
    bbbv: null, openings: null, bbbvSolved: null, bbbvSolvedPercent: null, bbbvPerSecond: null, ioe: null,
  };
  if (!game.mines.length) return metrics;
  const structure = boardStructure(game.mines, game.grid);
  const revealed = new Set(game.revealed);
  const openedRegions = new Set();
  for (const cell of revealed) {
    if (structure.opening[cell] >= 0) openedRegions.add(structure.opening[cell]);
  }
  const solved = openedRegions.size + structure.isolated.filter(cell => revealed.has(cell)).length;
  metrics.bbbv = structure.bbbv;
  metrics.openings = structure.openings;
  metrics.bbbvSolved = solved;
  metrics.bbbvSolvedPercent = 100 * solved / structure.bbbv;
  metrics.bbbvPerSecond = game.durationMs > 0 ? solved / (game.durationMs / 1000) : null;
  metrics.ioe = actions.total > 0 ? solved / actions.total : null;
  return metrics;
}
