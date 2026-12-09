import { neighbors, GRIDS } from './game.mjs';

// Treino reduzido e independente: não usa sementes, eventos ou métricas das rodadas da pesquisa.
export function practiceModel(grid) {
  const model={grid,mines:null,revealed:new Set(),flags:new Set(),outcome:null};
  model.clue=cell=>neighbors(cell,grid,5,5).filter(next=>model.mines?.includes(next)).length;
  model.move=(cell,action='reveal')=>{
    if(model.outcome||!Number.isInteger(cell)||cell<0||cell>=25||model.revealed.has(cell))return false;
    if(action==='flag') {
      if(model.flags.has(cell))model.flags.delete(cell);else model.flags.add(cell);
      return true;
    }
    if(model.flags.has(cell))return false;
    if(!model.mines) {
      const protectedCells=new Set([cell,...neighbors(cell,grid,5,5)]);
      const candidates=Array.from({length:25},(_,i)=>i).filter(i=>!protectedCells.has(i));
      model.mines=[candidates[0],candidates[Math.floor(candidates.length/2)],candidates.at(-1)];
    }
    if(model.mines.includes(cell)){model.outcome='derrota';return true;}
    const pending=[cell];
    while(pending.length) {
      const next=pending.pop();
      if(model.revealed.has(next)||model.flags.has(next)||model.mines.includes(next))continue;
      model.revealed.add(next);
      if(!model.clue(next))pending.push(...neighbors(next,grid,5,5));
    }
    if(model.revealed.size===22)model.outcome='vitoria';
    return true;
  };
  return model;
}

export function mountPractice(container) {
  let grid='quadrada';let mode='reveal';let model=practiceModel(grid);
  container.innerHTML=`<div class="practice-toolbar" role="group" aria-label="Grade de treino">
    <button type="button" data-practice-grid="quadrada" aria-pressed="true">Quadrada</button>
    <button type="button" data-practice-grid="hexagonal" aria-pressed="false">Hexagonal</button>
  </div><p class="hint">Tabuleiro reduzido, com 3 minas. Pode errar e tentar de novo: este treino não entra nos resultados.</p>
  <div class="practice-command" role="group" aria-label="Comando de treino">
    <button type="button" data-practice-mode="reveal" aria-pressed="true">Abrir célula</button>
    <button type="button" data-practice-mode="flag" aria-pressed="false">Marcar bandeira</button>
  </div><div class="practice-board-wrap"><div id="practice-board" class="board practice-board quadrada" role="group" aria-label="Treino de grade quadrada, cinco por cinco"></div></div>
  <p id="practice-feedback" class="practice-feedback" role="status">Abra uma célula. A primeira abertura é segura.</p>
  <div class="actions"><button type="button" id="practice-reset">Recomeçar treino</button></div>`;
  const board=container.querySelector('#practice-board');
  const feedback=container.querySelector('#practice-feedback');
  function draw(focusCell) {
    board.className='board practice-board '+grid;
    board.setAttribute('aria-label','Treino de '+GRIDS[grid].toLowerCase()+', cinco por cinco');
    board.innerHTML=Array.from({length:5},(_,row)=>`<div class="tile-row">${Array.from({length:5},(_,col)=>{
      const cell=row*5+col;const opened=model.revealed.has(cell);const flag=model.flags.has(cell);
      const mine=model.outcome&&model.mines.includes(cell);const value=opened?model.clue(cell):0;
      const description=mine?'mina':opened?value?value+' minas vizinhas':'vazia':flag?'bandeira':'oculta';
      return `<button type="button" class="tile${opened?' open':''}${flag?' flagged':''}${mine?' practice-mine':''}" data-practice-cell="${cell}"
        aria-label="Linha ${row+1}, coluna ${col+1}, ${description}">${mine?'✹':flag?'<span class="flag-icon" aria-hidden="true"></span>':value||''}</button>`;
    }).join('')}</div>`).join('');
    if(focusCell!==undefined)board.querySelector(`[data-practice-cell="${focusCell}"]`).focus({preventScroll:true});
  }
  function move(cell,command) {
    if(!model.move(cell,command))return;
    feedback.textContent=model.outcome==='derrota'?'Era uma mina! No treino, basta recomeçar e tentar outra leitura.':
      model.outcome==='vitoria'?'Você abriu todas as células seguras! Experimente também a outra grade.':
      command==='flag'?(model.flags.has(cell)?'Bandeira colocada: ela marca uma suspeita. Clique de novo para retirá-la.':'Bandeira retirada.'):
      model.clue(cell)?`A pista ${model.clue(cell)} conta as minas nas células vizinhas. Use as outras pistas para decidir a próxima abertura.`:
      'Uma célula vazia abriu a região ao redor. Agora leia os números nas bordas da abertura.';
    draw(cell);
  }
  board.addEventListener('click',event=>{const button=event.target.closest('[data-practice-cell]');if(button)move(Number(button.dataset.practiceCell),mode);});
  board.addEventListener('contextmenu',event=>{const button=event.target.closest('[data-practice-cell]');if(button){event.preventDefault();move(Number(button.dataset.practiceCell),'flag');}});
  board.addEventListener('keydown',event=>{
    const button=event.target.closest('[data-practice-cell]');if(!button)return;
    const cell=Number(button.dataset.practiceCell);
    if(event.key.toLowerCase()==='f'){event.preventDefault();move(cell,'flag');}
    const offsets={ArrowLeft:-1,ArrowRight:1,ArrowUp:-5,ArrowDown:5};
    if(event.key in offsets){event.preventDefault();const next=cell+offsets[event.key];if(next>=0&&next<25)board.querySelector(`[data-practice-cell="${next}"]`).focus();}
  });
  function reset(){model=practiceModel(grid);feedback.textContent='Abra uma célula. A primeira abertura é segura.';draw();}
  for(const button of container.querySelectorAll('[data-practice-grid]'))button.addEventListener('click',()=>{
    grid=button.dataset.practiceGrid;
    for(const other of container.querySelectorAll('[data-practice-grid]'))other.setAttribute('aria-pressed',String(other===button));
    reset();
  });
  for(const button of container.querySelectorAll('[data-practice-mode]'))button.addEventListener('click',()=>{
    mode=button.dataset.practiceMode;
    for(const other of container.querySelectorAll('[data-practice-mode]'))other.setAttribute('aria-pressed',String(other===button));
  });
  container.querySelector('#practice-reset').addEventListener('click',reset);
  draw();
}
