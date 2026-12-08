// Verificação do motor do jogo (versão 0.5.0), citada na seção 4.5 do TCC (8.100 casos).
// Para cada grade, confere a simetria e os limites da vizinhança nas 81 células. Para 50 sementes e as 81
// células iniciais, confere: dez minas distintas; a primeira célula e as suas vizinhas livres de minas (o que
// garante uma abertura no primeiro clique); a reprodução do sorteio; a resolubilidade do tabuleiro só com
// deduções locais; e a abertura automática (região de zeros mais as células numeradas da fronteira),
// calculada aqui de forma independente da função act().
// Uso (na pasta do aplicativo):  node testes/teste_motor.mjs
import { act, BOARD, clue, MAX_ATTEMPTS, neighbors, newGame, solvableByDeduction } from '../game.mjs';

let casos = 0;
const falhas = [];
const sorteios = [];
for (const grade of ['quadrada', 'hexagonal']) {
  for (let c = 0; c < BOARD.cells; c++) {
    for (const v of neighbors(c, grade)) {
      if (v < 0 || v >= BOARD.cells || !neighbors(v, grade).includes(c)) falhas.push(`${grade}: vizinhança ${c}-${v}`);
    }
  }
  for (let s = 1; s <= 50; s++) {
    const semente = s * 7919;
    for (let c = 0; c < BOARD.cells; c++) {
      casos += 1;
      const a = newGame(grade, semente, 't0');
      act(a, 'reveal', c, 't1', 0);
      const b = newGame(grade, semente, 't0');
      act(b, 'reveal', c, 't1', 0);
      const caso = `${grade}/${semente}/${c}`;
      sorteios.push(a.attempts);
      if (new Set(a.mines).size !== BOARD.mines) falhas.push(`${caso}: minas repetidas`);
      if ([c, ...neighbors(c, grade)].some(x => a.mines.includes(x))) falhas.push(`${caso}: mina na zona protegida`);
      if (a.mines.join() !== b.mines.join()) falhas.push(`${caso}: sorteio não reproduzido`);
      if (a.attempts >= MAX_ATTEMPTS || !solvableByDeduction(a.mines, grade, c)) falhas.push(`${caso}: não resolúvel`);
      const esperada = new Set();
      const pilha = [c];
      while (pilha.length) {
        const u = pilha.pop();
        if (esperada.has(u)) continue;
        esperada.add(u);
        if (clue(a, u) === 0) pilha.push(...neighbors(u, grade).filter(v => !a.mines.includes(v)));
      }
      if (esperada.size !== a.revealed.length || a.revealed.some(x => !esperada.has(x))) {
        falhas.push(`${caso}: abertura divergente`);
      }
    }
  }
}
const media = sorteios.reduce((x, y) => x + y, 0) / sorteios.length;
console.log(`Casos de sorteio e abertura: ${casos} | sorteios por tabuleiro: média ${media.toFixed(2).replace('.', ',')}, `
  + `máximo ${Math.max(...sorteios)} | falhas: ${falhas.length}`);
falhas.slice(0, 10).forEach(f => console.log('  ', f));
process.exitCode = falhas.length ? 1 : 0;
