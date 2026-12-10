import { BOARD, finish, gameMetrics, newGame, percentRevealed, SAFE_CELLS } from './game.mjs';

export const VERSION = '0.13.0';
export const MODES = { simulacao: 'Simulação', piloto: 'Piloto', coleta: 'Coleta principal' };
export const DEFAULT_TIME_LIMIT_MIN = 10;

// Itens do Apêndice C (seções C.1 a C.4). Os valores gravados são os rótulos curtos à esquerda.
export const AGE_RANGES = [
  ['18_20', '18 a 20 anos'], ['21_23', '21 a 23 anos'], ['24_26', '24 a 26 anos'],
  ['27_29', '27 a 29 anos'], ['30_mais', '30 anos ou mais'], ['nao_informada', 'Prefiro não informar'],
];
export const GAMING_FREQUENCY = [
  ['nao_joga', 'Não jogo'], ['raramente', 'Raramente, menos de uma vez por mês'],
  ['mensal', 'Uma ou algumas vezes por mês'], ['semanal', 'Uma ou algumas vezes por semana'],
  ['diaria', 'Diariamente ou quase diariamente'],
];
export const MINESWEEPER_FREQUENCY = [
  ['uma_vez', 'Joguei uma vez e nunca mais'],
  ['mais_de_uma_vez_parou', 'Joguei mais de uma vez, mas já faz tempo que não jogo'],
  ['ocasional', 'Jogo de vez em quando, menos de uma vez por mês'],
  ['mensal', 'Jogo uma ou algumas vezes por mês'],
  ['semanal_ou_mais', 'Jogo toda semana ou com mais frequência'],
];
export const WON_BEFORE = [
  ['varias', 'Sim, várias vezes'], ['poucas', 'Sim, poucas vezes'], ['nunca', 'Nunca'], ['nao_lembra', 'Não me lembro'],
];
export const GRID_GAME_TYPES = [
  ['logica_quadrada', 'Quebra-cabeças lógicos em grade quadrada (por exemplo, Sudoku, nonogramas, 2048)'],
  ['estrategia_hexagonal', 'Jogos de estratégia ou de tabuleiro com grade hexagonal (por exemplo, Civilization V ou VI, Catan, Battle for Wesnoth)'],
  ['estrategia_quadrada', 'Jogos de estratégia ou táticos em grade quadrada (por exemplo, xadrez, Into the Breach, XCOM)'],
  ['outros', 'Outros jogos baseados em grade'],
  ['nenhum', 'Nenhum desses'],
];
// C.2: respostas corretas
export const COMPREHENSION = [
  { id: 'q1', question: 'Quantas células vizinhas tem a célula destacada na grade quadrada?', options: [['4', '4'], ['6', '6'], ['8', '8']], correct: '8' },
  { id: 'q2', question: 'Quantas células vizinhas tem a célula destacada na grade hexagonal?', options: [['4', '4'], ['6', '6'], ['8', '8']], correct: '6' },
  {
    id: 'q3', question: 'Se uma célula revelada mostra o número 2, isso significa que:',
    options: [
      ['duas_minas_vizinhas', 'há duas minas entre as células vizinhas dela'],
      ['mina_a_duas_celulas', 'há uma mina a duas células de distância'],
      ['duas_seguras', 'há duas células seguras ao redor dela'],
    ],
    correct: 'duas_minas_vizinhas',
  },
];
// C.3: SEQ (Sauro; Dumas, 2009) e esforço mental (Paas, 1992), em tradução livre
export const SEQ_LABELS = { 1: 'Muito difícil', 7: 'Muito fácil' };
export const EFFORT_LABELS = [
  'Muito, muito baixo', 'Muito baixo', 'Baixo', 'Relativamente baixo', 'Nem baixo nem alto',
  'Relativamente alto', 'Alto', 'Muito alto', 'Muito, muito alto',
];
export const GUESSES = [
  ['0', 'Nenhuma'], ['1', '1 vez'], ['2_3', '2 ou 3 vezes'], ['4_mais', '4 vezes ou mais'], ['nao_sabe', 'Não sei dizer'],
];

export const ORDERS = { QH: ['quadrada', 'hexagonal'], HQ: ['hexagonal', 'quadrada'] };
export const CONFIGURATIONS = [
  { id: 'C01', quadrada: 152763893, hexagonal: 963624105 },
  { id: 'C02', quadrada: 581943762, hexagonal: 1687324963 },
  { id: 'C03', quadrada: 2965081479, hexagonal: 847360251 },
  { id: 'C04', quadrada: 3179480652, hexagonal: 2604957138 },
];
export const CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-]{1,23}$/;

function chooseLeastUsed(options, previous) {
  const counts = options.map(option => previous.filter(value => value === option).length);
  const leastUsed = options.filter((_, index) => counts[index] === Math.min(...counts));
  return leastUsed[Math.floor(Math.random() * leastUsed.length)];
}

// Alocação automática: usada apenas no modo de simulação ou quando o aplicador não informa a lista externa.
function automaticAllocation(mode, profile, sessions) {
  const sameMode = sessions.filter(session => session.mode === mode);
  const sameExperience = sameMode.filter(session => session.profile.played === profile.played);
  const first = chooseLeastUsed(['quadrada', 'hexagonal'], sameExperience.map(session => session.order[0]));
  const sameOrder = sameMode.filter(session => session.order[0] === first);
  const configuration = chooseLeastUsed(CONFIGURATIONS.map(config => config.id), sameOrder.map(session => session.configuration));
  return { order: first === 'quadrada' ? ORDERS.QH : ORDERS.HQ, configuration };
}

export function createSession({ code, mode, profile, allocation, timeLimitMin }, sessions, now) {
  const manual = Boolean(allocation);
  const { order, configuration } = manual
    ? { order: ORDERS[allocation.order], configuration: allocation.configuration }
    : automaticAllocation(mode, profile, sessions);
  return {
    code, mode, profile, version: VERSION, createdAt: now, endedAt: null,
    allocation: manual ? 'manual' : 'automatica',
    order: [...order], configuration,
    timeLimitMs: Math.round((timeLimitMin ?? DEFAULT_TIME_LIMIT_MIN) * 60000),
    step: 'instrucoes', status: 'em_andamento', comprehension: null, games: [], evaluations: [],
    comparison: null, reason: null,
  };
}

export function saveComprehension(session, answers, now) {
  const score = COMPREHENSION.filter(item => answers[item.id] === item.correct).length;
  session.comprehension = { answers, score, at: now };
  session.comprehensionAttempts ??= [];
  session.comprehensionAttempts.push(structuredClone(session.comprehension));
  session.step = 'pronto';
}

export function startGame(session, now) {
  const grid = session.order[session.games.length];
  const config = CONFIGURATIONS.find(item => item.id === session.configuration);
  session.games.push(newGame(grid, config[grid], now));
  session.step = 'partida';
}

export function saveEvaluation(session, evaluation) {
  session.evaluations.push(evaluation);
  session.step = session.evaluations.length === 1 ? 'proxima' : 'comparacao';
}

export function completeSession(session, comparison, now) {
  session.comparison = comparison;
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
  if (typeof value === 'number') return Number.isFinite(value) ? String(value).replace('.', ',') : '';
  let content = String(value);
  // O texto digitado nos formulários deve continuar sendo texto quando o CSV for aberto numa planilha.
  if (/^\s*[=+@-]/.test(content) || /^[\t\r\n]/.test(content)) content = "'" + content;
  return '"' + content.replaceAll('"', '""') + '"';
}

function csv(header, rows) {
  return '﻿' + [header, ...rows].map(row => row.map(csvCell).join(';')).join('\r\n') + '\r\n';
}

const round = (value, digits) => (value == null ? null : Number(value.toFixed(digits)));

export function exportData(sessions) {
  const profiles = [];
  const games = [];
  const events = [];
  for (const session of sessions) {
    const key = [session.code, session.mode];
    const { profile, comparison, comprehension } = session;
    profiles.push([
      ...key, session.version, session.status, session.reason, session.createdAt, session.endedAt,
      session.allocation, ...session.order, session.configuration, session.timeLimitMs / 60000,
      profile.adult, profile.authorized, profile.consentedAt, profile.nickname,
      profile.ageRange, profile.gamingFrequency, profile.played, profile.frequency, profile.wonBefore,
      profile.playedHex, (profile.gridTypes ?? []).join('|'), profile.otherGridGames,
      comprehension?.score, comprehension?.answers.q1, comprehension?.answers.q2, comprehension?.answers.q3,
      comparison?.easier, comparison?.safer, comparison?.preferred, comparison?.explanation,
      JSON.stringify(session.comprehensionAttempts ?? []),
    ]);
    session.games.forEach((game, index) => {
      const matchKey = [...key, index + 1];
      const metrics = gameMetrics(game);
      const evaluation = session.evaluations[index];
      games.push([
        ...matchKey, game.grid, session.configuration, game.seed,
        BOARD.rows, BOARD.columns, BOARD.cells, BOARD.mines, BOARD.mines / BOARD.cells, session.timeLimitMs,
        game.enteredAt, game.startedAt, game.endedAt, game.firstCell, game.mines.join('|'), game.attempts,
        game.outcome, game.durationMs, SAFE_CELLS, game.revealed.length, round(percentRevealed(game), 2),
        metrics.firstRevealOpened, metrics.actions.revelar, metrics.actions.marcar, metrics.actions.desmarcar,
        metrics.actions.total, metrics.bbbv, metrics.openings, metrics.bbbvSolved,
        round(metrics.bbbvSolvedPercent, 2), round(metrics.bbbvPerSecond, 4), round(metrics.ioe, 4),
        evaluation?.seq, evaluation?.effort, evaluation?.guesses, evaluation?.note,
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
      'alocacao', 'grade_1', 'grade_2', 'configuracao', 'tempo_limite_min',
      'maioridade_confirmada', 'participacao_confirmada', 'consentimento_participante_utc', 'apelido',
      'faixa_etaria', 'frequencia_jogos_digitais', 'ja_jogou', 'frequencia_campo_minado', 'ja_venceu',
      'ja_jogou_hexagonal', 'tipos_jogos_grade', 'outros_jogos_grade',
      'verificacao_acertos', 'verificacao_q1', 'verificacao_q2', 'verificacao_q3',
      'grade_mais_facil', 'grade_mais_segura', 'grade_preferida', 'justificativa', 'tentativas_compreensao_json',
    ], profiles),
    partidas: csv([
      'codigo', 'modo', 'posicao', 'grade', 'configuracao', 'semente', 'linhas', 'colunas', 'celulas',
      'minas', 'densidade_minas', 'tempo_limite_ms', 'entrada_utc', 'primeira_revelacao_utc', 'fim_utc',
      'primeira_celula', 'posicoes_minas', 'tentativas_sorteio', 'desfecho', 'duracao_ms', 'celulas_seguras', 'seguras_reveladas',
      'percentual_seguras_reveladas', 'abertas_primeira_revelacao', 'acoes_revelar', 'acoes_marcar',
      'acoes_desmarcar', 'acoes_total', 'bbbv', 'aberturas', 'bbbv_resolvido', 'percentual_bbbv_resolvido',
      'bbbv_por_segundo', 'ioe', 'seq_1_a_7', 'esforco_1_a_9', 'chutes', 'observacao_leitura',
    ], games),
    eventos: csv([
      'codigo', 'modo', 'posicao', 'grade', 'sequencia', 'evento', 'instante_utc', 'tempo_desde_primeira_revelacao_ms',
      'celula_acionada', 'celulas_reveladas', 'quantidade_revelada',
    ], events),
  };
}
