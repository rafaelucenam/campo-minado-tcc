// Calcula o 3BV de todos os tabuleiros que podem ser jogados no estudo (versão 0.5.0). Em cada configuração
// (C01 a C04) e grade, a semente é fixa, mas as minas só são sorteadas depois da primeira revelação: a célula
// escolhida e as suas vizinhas ficam livres de minas, e o sorteio é refeito até o tabuleiro ser vencível só com
// deduções locais. Por isso há 81 tabuleiros possíveis, um para cada célula inicial (648 no total). Usa as funções do
// próprio aplicativo (game.mjs e study.mjs), as mesmas que calculam o 3BV nas exportações.
// Uso (na pasta do aplicativo):  node testes/gerar_tabuleiros_estudo.mjs
// Saída: testes/dados_3bv/tabuleiros_estudo.csv, no formato das exportações do aplicativo.
import { mkdirSync, writeFileSync } from 'node:fs';
import { act, BOARD, boardStructure, newGame } from '../game.mjs';
import { CONFIGURATIONS } from '../study.mjs';

const GRADES = ['quadrada', 'hexagonal'];
const media = valores => valores.reduce((a, b) => a + b, 0) / valores.length;
const fmt = (valor, casas = 2) => valor.toFixed(casas).replace('.', ',');

const linhas = [[
  'configuracao', 'grade', 'semente', 'primeira_celula', 'posicoes_minas', 'tentativas_sorteio', 'bbbv',
  'aberturas', 'numeros_isolados', 'primeira_revelacao_zero', 'abertas_primeira_revelacao',
]];
// 3BV e indicador de primeira revelação em zero de cada tabuleiro, por grade, para o resumo no terminal.
const porGrade = Object.fromEntries(GRADES.map(grade => [grade, { bbbv: [], zero: [], abertas: [], sorteios: [] }]));
const mediana = valores => { const v = [...valores].sort((a, b) => a - b); const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };

console.log('Config.  Grade      3BV médio  mín.  máx.  1ª revelação em zero  células da 1ª revelação (mediana)  disposições distintas  sorteios (média)');
for (const config of CONFIGURATIONS) {
  for (const grade of GRADES) {
    const bbbv = [];
    const zero = [];
    const abertas = [];
    const sorteios = [];
    const disposicoes = new Set();
    for (let celula = 0; celula < BOARD.cells; celula++) {
      // Partida com a mesma semente do estudo, iniciada pela célula escolhida.
      const partida = newGame(grade, config[grade], 't0');
      act(partida, 'reveal', celula, 't1', 0);
      const s = boardStructure(partida.mines, grade);
      const emZero = s.value[celula] === 0 ? 1 : 0;
      linhas.push([
        config.id, grade, config[grade], celula, partida.mines.join('|'), partida.attempts, s.bbbv, s.openings,
        s.isolated.length, emZero, partida.events[0].opened.length,
      ]);
      bbbv.push(s.bbbv);
      zero.push(emZero);
      abertas.push(partida.events[0].opened.length);
      sorteios.push(partida.attempts);
      disposicoes.add(partida.mines.join('|'));
    }
    porGrade[grade].bbbv.push(...bbbv);
    porGrade[grade].zero.push(...zero);
    porGrade[grade].abertas.push(...abertas);
    porGrade[grade].sorteios.push(...sorteios);
    console.log(`${config.id}      ${grade.padEnd(10)} ${fmt(media(bbbv)).padStart(9)}  ${String(Math.min(...bbbv)).padStart(4)}`
      + `  ${String(Math.max(...bbbv)).padStart(4)}  ${fmt(100 * media(zero), 1).padStart(6)}%`
      + `  ${fmt(mediana(abertas), 1).padStart(10)}  ${String(disposicoes.size).padStart(6)}  ${fmt(media(sorteios)).padStart(6)}`);
  }
}
for (const grade of GRADES) {
  const { bbbv, zero, abertas, sorteios } = porGrade[grade];
  console.log(`Todas    ${grade.padEnd(10)} ${fmt(media(bbbv)).padStart(9)}  ${String(Math.min(...bbbv)).padStart(4)}`
    + `  ${String(Math.max(...bbbv)).padStart(4)}  ${fmt(100 * media(zero), 1).padStart(6)}%`
    + `  ${fmt(mediana(abertas), 1).padStart(10)}  ${'-'.padStart(6)}  ${fmt(media(sorteios)).padStart(6)}`
    + ` (máx. ${Math.max(...sorteios)})`);
}

const pasta = new URL('./dados_3bv/', import.meta.url);
mkdirSync(pasta, { recursive: true });
const arquivo = new URL('tabuleiros_estudo.csv', pasta);
writeFileSync(arquivo, '﻿' + linhas.map(linha => linha.join(';')).join('\r\n') + '\r\n');
console.log(`\n${linhas.length - 1} tabuleiros gravados em ${arquivo.pathname}`);
