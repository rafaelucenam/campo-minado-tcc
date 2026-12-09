// Testes automáticos do cálculo do 3BV e das exportações do aplicativo (versão 0.5.0).
// Uso (na pasta do aplicativo):  node testes/teste_3bv.mjs
// Depois:                         python3 testes/conferir_3bv.py e python3 testes/conferir_solucionador.py
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { act, boardStructure, gameMetrics, newGame, placeMines, SAFE_CELLS, solvableByDeduction } from '../game.mjs';
import {
  completeSession, createSession, exportData, saveComprehension, saveEvaluation, startGame,
} from '../study.mjs';

let falhas = 0;
function teste(nome, corpo) {
  try { corpo(); console.log('ok    ', nome); } catch (erro) { falhas += 1; console.log('FALHOU', nome, '\n      ', erro.message); }
}

// Gerador pseudoaleatório simples e reprodutível (independente do usado no jogo).
let estado = 12345;
const aleatorio = () => { estado = (Math.imul(estado, 1103515245) + 12345) >>> 0; return estado / 2 ** 32; };
function sortearMinas() {
  const celulas = Array.from({ length: 81 }, (_, i) => i);
  for (let i = 0; i < 10; i++) {
    const j = i + Math.floor(aleatorio() * (81 - i));
    [celulas[i], celulas[j]] = [celulas[j], celulas[i]];
  }
  return celulas.slice(0, 10).sort((a, b) => a - b);
}

// 1) Casos conhecidos, conferidos à mão.
teste('tabuleiro 3 x 3 sem minas tem uma abertura e 3BV = 1', () => {
  const s = boardStructure([], 'quadrada', 3, 3);
  assert.equal(s.openings, 1);
  assert.equal(s.bbbv, 1);
});
teste('mina no centro de um 3 x 3 quadrado: oito números isolados, 3BV = 8', () => {
  const s = boardStructure([4], 'quadrada', 3, 3);
  assert.equal(s.openings, 0);
  assert.equal(s.isolated.length, 8);
  assert.equal(s.bbbv, 8);
});
teste('mina num canto de um 3 x 3 quadrado: abertura única cobre o resto, 3BV = 1', () => {
  // células 1, 3 e 4 são números vizinhos da mina; 2, 5, 6, 7 e 8 têm zero e formam uma abertura
  // que toca todos os números, de modo que nenhum número fica isolado
  const s = boardStructure([0], 'quadrada', 3, 3);
  assert.equal(s.openings, 1);
  assert.equal(s.isolated.length, 0);
  assert.equal(s.bbbv, 1);
});

// 2) Tabuleiros aleatórios: grava o 3BV calculado pelo aplicativo para conferência independente em Python.
const tabuleiros = [];
for (let t = 0; t < 3000; t++) {
  const grid = t % 2 ? 'hexagonal' : 'quadrada';
  const mines = sortearMinas();
  const s = boardStructure(mines, grid);
  // Primeira célula: a primeira célula sem minas vizinhas, se houver; senão, a primeira célula segura.
  // Assim, há tabuleiros resolúveis e não resolúveis para conferir o solucionador em Python.
  const first = s.value.findIndex(v => v === 0) >= 0 ? s.value.findIndex(v => v === 0) : s.value.findIndex(v => v !== null);
  tabuleiros.push({ grid, mines, bbbv: s.bbbv, openings: s.openings, first, solvable: solvableByDeduction(mines, grid, first) });
}
const arquivo = new URL('./tabuleiros_js.json', import.meta.url);
writeFileSync(arquivo, JSON.stringify(tabuleiros));
console.log('info   ', tabuleiros.length, 'tabuleiros gravados em', arquivo.pathname);

// 3) Partida vencida clicando uma célula por unidade de 3BV: o 3BV resolvido deve igualar o 3BV.
teste('vitória pelo caminho mínimo: 3BV resolvido = 3BV, nas duas grades', () => {
  let partidas = 0;
  for (const grid of ['quadrada', 'hexagonal']) {
    for (const seed of [11, 22, 33, 44, 55, 66, 77, 88]) {
      const game = newGame(grid, seed, 't0');
      act(game, 'reveal', 40, 't1', 0);
      const s = boardStructure(game.mines, grid);
      const alvos = [];
      const aberturasVistas = new Set();
      for (let c = 0; c < 81; c++) {
        if (s.opening[c] >= 0 && !aberturasVistas.has(s.opening[c])) { aberturasVistas.add(s.opening[c]); alvos.push(c); }
      }
      alvos.push(...s.isolated);
      let tempo = 0;
      for (const c of alvos) if (!game.revealed.includes(c)) act(game, 'reveal', c, 't', tempo += 1000);
      const m = gameMetrics(game);
      assert.equal(game.outcome, 'vitoria', `${grid}/${seed}`);
      assert.equal(game.revealed.length, SAFE_CELLS);
      assert.equal(m.bbbvSolved, m.bbbv);
      assert.equal(m.bbbvSolvedPercent, 100);
      partidas += 1;
    }
  }
  assert.equal(partidas, 16);
});

// 4) Partida perdida: o 3BV resolvido não pode exceder o 3BV e a mina não conta como revelada.
teste('derrota: 3BV resolvido entre 0 e 3BV', () => {
  const game = newGame('hexagonal', 2024, 't0');
  act(game, 'reveal', 0, 't1', 0);
  const mina = game.mines[0];
  act(game, 'reveal', mina, 't2', 1500);
  const m = gameMetrics(game);
  assert.equal(game.outcome, 'derrota');
  assert.ok(m.bbbvSolved >= 0 && m.bbbvSolved <= m.bbbv);
  assert.ok(!game.revealed.includes(mina));
});

// 5) Exportação: alocação manual, verificação e número de colunas coerente com o cabeçalho.
teste('exportação CSV com colunas consistentes', () => {
  const s = createSession({
    code: 'L01-01', mode: 'coleta', profile: { adult: true, authorized: true, played: 'sim', gridTypes: ['nenhum'] },
    allocation: { order: 'HQ', configuration: 'C03' }, timeLimitMin: 10,
  }, [], 't0');
  saveComprehension(s, { q1: '8', q2: '6', q3: 'duas_minas_vizinhas' }, 't1');
  assert.equal(s.comprehension.score, 3);
  assert.deepEqual(s.order, ['hexagonal', 'quadrada']);
  assert.equal(s.allocation, 'manual');
  startGame(s, 't2');
  act(s.games[0], 'reveal', 0, 't3', 0);
  act(s.games[0], 'flag', 80, 't4', 500);
  s.games[0].outcome = 'desistencia'; s.games[0].durationMs = 2000;
  saveEvaluation(s, { seq: 5, effort: 4, guesses: '1', note: null });
  startGame(s, 't5');
  saveEvaluation(s, { seq: 3, effort: 6, guesses: '0', note: 'ok' });
  completeSession(s, { easier: 'quadrada', safer: 'igual', preferred: 'hexagonal', explanation: 'texto' }, 't9');
  for (const [nome, texto] of Object.entries(exportData([s]))) {
    const linhas = texto.replace('﻿', '').trim().split('\r\n');
    const colunas = new Set(linhas.map(linha => linha.split(';').length));
    assert.equal(colunas.size, 1, nome);
  }
});

teste('limite de sorteios não devolve um tabuleiro sem aprovação', () => {
  assert.throws(() => placeMines(12345, 40, 'quadrada', 0), /tabuleiro resolúvel/);
});

console.log(falhas ? `\n${falhas} teste(s) falharam.` : '\nTodos os testes passaram.');
process.exitCode = falhas ? 1 : 0;
