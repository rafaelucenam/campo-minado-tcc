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

// Partial Fisher–Yates shuffle. The selected cell is excluded in both grids.
function placeMines(seed, safeCell) {
  let state = seed >>> 0;
  const pool = Array.from({ length: BOARD.cells }, (_, cell) => cell)
    .filter(cell => cell !== safeCell);
  for (let i = 0; i < BOARD.mines; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const next = i + Math.floor((state / 2 ** 32) * (pool.length - i));
    [pool[i], pool[next]] = [pool[next], pool[i]];
  }
  return pool.slice(0, BOARD.mines).sort((a, b) => a - b);
}

export function newGame(grid, seed, now) {
  return {
    grid, seed, enteredAt: now, startedAt: null, endedAt: null, firstCell: null,
    mines: [], flags: [], revealed: [], events: [], outcome: null, detonated: null,
    durationMs: null,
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
    game.startedAt = now;
    game.firstCell = cell;
    game.mines = placeMines(game.seed, cell);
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
