import { BOARD, finish, newGame, percentRevealed, SAFE_CELLS } from './game.mjs';

export const VERSION = '0.3.0';
export const MODES = { simulacao: 'Simulação', piloto: 'Piloto', coleta: 'Coleta principal' };
export const RATINGS = [
  'Muito fácil', 'Fácil', 'Nem fácil nem difícil', 'Difícil', 'Muito difícil',
];
const orders = [['quadrada', 'hexagonal'], ['hexagonal', 'quadrada']];
const configurations = [
  { id: 'C01', quadrada: 152763893, hexagonal: 963624105 },
  { id: 'C02', quadrada: 581943762, hexagonal: 1687324963 },
  { id: 'C03', quadrada: 2965081479, hexagonal: 847360251 },
  { id: 'C04', quadrada: 3179480652, hexagonal: 2604957138 },
];

function chooseLeastUsed(options, previous) {
  const counts = options.map(option => previous.filter(value => value === option).length);
  const leastUsed = options.filter((_, index) => counts[index] === Math.min(...counts));
  return leastUsed[Math.floor(Math.random() * leastUsed.length)];
}

export function createSession({ code, mode, profile }, sessions, now) {
  const sameMode = sessions.filter(session => session.mode === mode);
  const sameExperience = sameMode.filter(session => session.profile.played === profile.played);
  const first = chooseLeastUsed(orders.map(order => order[0]), sameExperience.map(session => session.order[0]));
  const sameOrder = sameMode.filter(session => session.order[0] === first);
  const configuration = chooseLeastUsed(configurations.map(config => config.id), sameOrder.map(session => session.configuration));
  return {
    code, mode, profile, version: VERSION, createdAt: now, endedAt: null,
    order: orders.find(order => order[0] === first), configuration,
    step: 'instrucoes', status: 'em_andamento', games: [], ratings: [],
    comparison: null, reason: null,
  };
}

export function startGame(session, now) {
  const grid = session.order[session.games.length];
  const config = configurations.find(config => config.id === session.configuration);
  session.games.push(newGame(grid, config[grid], now));
  session.step = 'partida';
}

export function saveRating(session, rating) {
  session.ratings.push(rating);
  session.step = session.ratings.length === 1 ? 'proxima' : 'comparacao';
}

export function completeSession(session, easier, explanation, now) {
  session.comparison = { easier, explanation };
  close(session, 'concluida', now);
}

export function interruptSession(session, reason, now, elapsedMs) {
  const game = session.games.at(-1);
  if (session.step === 'partida') {
    finish(game, reason === 'falha_tecnica' ? 'falha_tecnica' : 'sessao_interrompida', now, elapsedMs);
  }
  session.reason = reason;
  close(session, 'incompleta', now);
}

function close(session, status, now) {
  session.step = 'encerrada';
  session.status = status;
  session.endedAt = now;
}

function csvCell(value) {
  if (value == null) return '';
  if (typeof value === 'number') return String(value).replace('.', ',');
  let content = String(value);
  // Text entered in forms must remain text when the CSV is opened in a spreadsheet.
  if (/^\s*[=+@-]/.test(content) || /^[\t\r\n]/.test(content)) content = "'" + content;
  return '"' + content.replaceAll('"', '""') + '"';
}

function csv(header, rows) {
  return '\uFEFF' + [header, ...rows].map(row => row.map(csvCell).join(';')).join('\r\n') + '\r\n';
}

export function exportData(sessions) {
  const profiles = [];
  const games = [];
  const events = [];
  for (const session of sessions) {
    const key = [session.code, session.mode];
    const { profile, comparison } = session;
    profiles.push([
      ...key, session.version, session.status, session.reason, session.createdAt, session.endedAt,
      profile.adult, profile.authorized, profile.played, profile.frequency, profile.playedHex, profile.otherGames,
      ...session.order, session.configuration, comparison?.easier, comparison?.explanation, profile.playsOtherGrids,
      profile.nickname, profile.consentedAt,
    ]);
    session.games.forEach((game, index) => {
      const matchKey = [...key, index + 1];
      games.push([
        ...matchKey, game.grid, session.configuration, game.seed,
        BOARD.rows, BOARD.columns, BOARD.cells, BOARD.mines, BOARD.mines / BOARD.cells,
        game.enteredAt, game.startedAt, game.endedAt, game.firstCell, game.mines.join('|'),
        game.outcome, game.durationMs, SAFE_CELLS, game.revealed.length,
        percentRevealed(game), session.ratings[index],
      ]);
      game.events.forEach((event, eventIndex) => {
        events.push([
          ...matchKey, game.grid, eventIndex + 1, event.type, event.at,
          event.elapsedMs, event.cell, event.opened.join('|'), event.opened.length,
        ]);
      });
    });
  }
  return {
    sessoes: csv([
      'codigo', 'modo', 'versao', 'estado', 'motivo_incompleta', 'inicio_utc', 'fim_utc',
      'maioridade_confirmada', 'participacao_confirmada', 'ja_jogou', 'frequencia', 'ja_jogou_hexagonal', 'outros_jogos',
      'grade_1', 'grade_2', 'configuracao', 'grade_mais_facil', 'justificativa', 'joga_outros_jogos_grade',
      'apelido', 'consentimento_participante_utc',
    ], profiles),
    partidas: csv([
      'codigo', 'modo', 'posicao', 'grade', 'configuracao', 'semente', 'linhas', 'colunas', 'celulas',
      'minas', 'densidade_minas', 'entrada_utc', 'primeira_revelacao_utc', 'fim_utc', 'primeira_celula',
      'posicoes_minas', 'desfecho', 'duracao_ms', 'celulas_seguras', 'seguras_reveladas',
      'percentual_seguras_reveladas', 'dificuldade_1_a_5',
    ], games),
    eventos: csv([
      'codigo', 'modo', 'posicao', 'grade', 'sequencia', 'evento', 'instante_utc', 'tempo_desde_primeira_revelacao_ms',
      'celula_acionada', 'celulas_reveladas', 'quantidade_revelada',
    ], events),
  };
}
