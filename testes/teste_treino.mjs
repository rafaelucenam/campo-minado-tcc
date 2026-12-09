import test from 'node:test';
import assert from 'node:assert/strict';
import { practiceModel } from '../practice.mjs';
import { neighbors } from '../game.mjs';

test('treino nas duas grades: primeira abertura segura, pistas, bandeira e desfechos',()=>{
  for(const grid of ['quadrada','hexagonal'])for(let first=0;first<25;first++) {
    const model=practiceModel(grid);
    assert.equal(model.move(first,'flag'),true);
    assert.equal(model.mines,null);
    assert.equal(model.move(first),false);
    model.move(first,'flag');model.move(first);
    assert.equal(model.mines.length,3);
    assert.equal(new Set(model.mines).size,3);
    assert.equal(model.mines.includes(first),false);
    assert.equal(model.revealed.has(first),true);
    for(const cell of model.revealed)assert.equal(model.clue(cell),neighbors(cell,grid,5,5).filter(next=>model.mines.includes(next)).length);
    for(let cell=0;cell<25;cell++)if(!model.mines.includes(cell))model.move(cell);
    assert.equal(model.outcome,'vitoria');
    assert.equal(model.revealed.size,22);
  }
  for(const grid of ['quadrada','hexagonal']) {
    const model=practiceModel(grid);model.move(12);model.move(model.mines[0]);
    assert.equal(model.outcome,'derrota');
    assert.equal(model.move(0),false);
    assert.equal(practiceModel(grid).revealed.size,0);
  }
});
