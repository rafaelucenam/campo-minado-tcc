import { GRIDS, gameMetrics } from './game.mjs';
import { OUTCOMES } from './report.mjs';
import { markRemoved, removedCodes, purgeLocalRecords, isPurged } from './collector.mjs';
import { pdfArchive } from './pdf-archive.mjs';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));

export function setupDevPanel({ show, getSessions, activeSession, startPlayground, leaveDev, downloadSession, confirmAction }) {
  let clicks = 0;
  let lastClick = 0;
  const icon = document.querySelector('#platform-icon');
  const toolbar = document.querySelector('#dev-toolbar');
  const screen = document.querySelector('#screen');
  async function request(path, options) {
    const response = await fetch('./api/dev/' + path, options);
    let body;
    try { body = await response.json(); } catch { throw new Error('Abra esta área pelo servidor local atualizado.'); }
    if (!response.ok) {
      const error = new Error(body.error || 'Não foi possível acessar a área dev.');
      error.signIn = body.signIn;
      throw error;
    }
    return body;
  }
  const post = value => ({
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value),
  });

  function login() {
    document.body.dataset.theme = 'dev';
    show(`<form id="dev-login" class="panel stack">
      <p>Entre para consultar os registros e abrir o playground.</p>
      <label>Senha da área dev<input name="password" type="password" required autocomplete="current-password"></label>
      <div class="actions"><button type="submit" class="primary" disabled>Entrar</button>
        <button type="button" id="cancel-dev">Voltar</button></div>
    </form>`, { label: 'Acesso restrito', title: 'Área dev' });
    const form = screen.querySelector('#dev-login');
    form.addEventListener('input', () => { form.querySelector('[type=submit]').disabled = !form.elements.password.value; });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const button = form.querySelector('[type=submit]');
      button.disabled = true;
      try {
        await request('login', post({ password: form.elements.password.value }));
        toolbar.hidden = false;
        await dashboard();
      } catch (error) {
        screen.querySelector('#error').hidden = false;
        screen.querySelector('#error').textContent = error.message;
        if (error.signIn) {
          const link = document.createElement('a');
          link.href = '/signin-with-chatgpt?return_to=%2F';
          link.target = '_top';
          link.textContent = 'Entrar com a conta do responsável';
          screen.querySelector('#error').append(document.createTextNode(' '),link);
        }
        button.disabled = false;
      }
    });
    screen.querySelector('#cancel-dev').addEventListener('click', () => {
      delete document.body.dataset.theme;
      leaveDev();
    });
  }

  async function dashboard() {
    if (activeSession()) return;
    document.body.dataset.theme = 'dev';
    let serverRecords = [];
    let trash = [];
    let connected = false;
    let message = 'Registros deste servidor e deste navegador. Use Atualizar para buscar novas sessões.';
    try {
      const response = await request('sessions');
      serverRecords = response.sessions;
      trash = response.trash ?? [];
      purgeLocalRecords(response.purgedCodes ?? []);
      markRemoved(serverRecords.map(session=>session.code),false);
      markRemoved(trash.map(item=>item.code));
      connected = true;
    } catch (error) {
      message = error.message;
    }
    const combined = new Map(getSessions().map(session => [session.code, session]));
    for (const session of [...serverRecords,...trash.map(item=>item.session).filter(Boolean)]) {
      if ((combined.get(session.code)?.revision ?? -1) <= (session.revision ?? 0)) combined.set(session.code, session);
    }
    const removed = removedCodes();
    const all = [...combined.values()].filter(session=>!isPurged(session.code)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const records = all.filter(session=>!removed.has(session.code));
    const discarded = all.filter(session=>removed.has(session.code));
    show(`<div class="panel stack admin-panel">
      <div class="admin-sync"><p class="hint">${escape(message)}</p><button id="refresh-dev">Atualizar registros</button></div>
      <div class="admin-overview" aria-label="Resumo das participações">
        <div><span>Na lista</span><strong>${records.length}</strong></div>
        <div><span>Concluídas</span><strong>${records.filter(session=>session.status==='concluida').length}</strong></div>
        <div><span>Em andamento</span><strong>${records.filter(session=>session.status==='em_andamento').length}</strong></div>
        <div><span>Na lixeira</span><strong>${discarded.length}</strong></div>
      </div>
      <div class="admin-tools">
        <section class="admin-card"><div class="section-kicker">GUARDAR E CONSULTAR</div><h2>Relatórios e cópias</h2>
          <p class="hint">PDF é o documento para leitura. ZIP reúne todos os PDFs em um único arquivo. A cópia de dados em JSON serve para segurança e análise.</p>
          <div class="actions"><button class="primary" id="download-all-pdfs" ${!records.length?'disabled':''}>Baixar todos os PDFs</button>
          <button id="backup-records">Baixar cópia dos dados</button></div>
          <p class="hint">Inclui ${records.length} ${records.length===1?'participação':'participações'} da lista. A lixeira fica de fora.</p></section>
        <section class="admin-card"><div class="section-kicker">SEM COLETAR RESULTADOS</div><h2>Testar a plataforma</h2>
          <p class="hint">Abra uma simulação dos mesmos passos, no tema noturno. Os testes ficam separados da pesquisa.</p>
          <div class="actions"><button id="open-playground">Abrir simulação</button></div></section>
      </div>
      <section class="admin-records"><div class="section-heading"><div><div class="section-kicker">ACOMPANHAMENTO</div><h2>Participações registradas · ${records.length}</h2></div></div>
      <div class="report-scroll"><table class="dev-table"><thead><tr>
        <th>Participante</th><th>Situação</th><th>Resultados</th><th>Ações</th></tr></thead><tbody>
        ${records.map((session, index) => `<tr>
          <td>${escape(session.profile.nickname || 'Sem apelido')}<br><span class="hint">${escape(new Date(session.createdAt).toLocaleString('pt-BR'))}</span></td>
          <td><span class="status-badge status-${escape(session.status)}">${escape({ concluida: 'Concluída', incompleta: 'Incompleta', em_andamento: 'Em andamento' }[session.status])}</span></td>
          <td>${session.games.map(game => {
            const metrics = gameMetrics(game);
            return escape(GRIDS[game.grid]) + ' · ' + escape(OUTCOMES[game.outcome] || 'Em andamento') +
              ' · 3BV ' + (metrics.bbbvSolved ?? '—') + '/' + (metrics.bbbv ?? '—');
          }).join('<br>') || 'Sem rodada'}</td>
          <td><div class="record-actions"><button data-session="${index}">PDF</button>
            <button class="danger" data-remove="${index}" ${!connected?'disabled':''}>Remover</button></div></td></tr>`).join('')}
        </tbody></table></div>
        ${records.length ? '' : '<p>Nenhuma participação recebida ainda.</p>'}
        <details class="terms-help"><summary>Como interpretar os resultados?</summary><p>O desfecho indica como a rodada terminou. <strong>3BV</strong> é uma medida da complexidade do tabuleiro; o par resolvido/total mostra o progresso nessa medida. O PDF também apresenta tempo, ações e as respostas do participante. Tabuleiros com aberturas automáticas diferentes devem ser comparados com essas medidas em conjunto.</p></details>
        <div class="admin-danger-row"><p class="hint">Para tirar participações da lista sem apagá-las definitivamente, envie-as à lixeira.</p>
          <button class="danger" id="remove-all" ${!connected||!records.length?'disabled':''}>Remover todos</button></div>
      </section>
        <details class="dev-trash"><summary>Lixeira · ${discarded.length}</summary>
          <div class="trash-tools"><p class="hint">Você pode restaurar registros ou limpar esta lixeira definitivamente. PDFs e cópias já baixados não são apagados.</p>
            <button class="danger" id="purge-trash" ${!connected||!discarded.length?'disabled':''}>Limpar lixeira</button></div>
          ${discarded.map((session,index)=>`<div class="trash-record"><span>${escape(session.profile.nickname)} <span class="hint">${escape(session.code)}</span></span>
            <button data-restore="${index}" ${!connected?'disabled':''}>Restaurar</button></div>`).join('')}
        </details>
    </div>`, { label: 'Administração · modo dev', title: 'Painel da pesquisa',lead:'Acompanhe as participações, guarde os resultados e teste sem interferir na coleta.' });
    screen.querySelector('#open-playground').addEventListener('click', startPlayground);
    screen.querySelector('#refresh-dev').addEventListener('click', dashboard);
    screen.querySelector('#purge-trash').addEventListener('click',()=>{
      const dialog=document.createElement('dialog');
      dialog.className='purge-dialog';dialog.setAttribute('aria-labelledby','purge-title');
      dialog.innerHTML=`<form method="dialog" class="stack"><div><p class="section-kicker">AÇÃO DEFINITIVA</p><h2 id="purge-title">Limpar a lixeira?</h2></div>
        <p>Os dados ${discarded.length===1?'da participação exibida':'das '+discarded.length+' participações exibidas'} na lixeira serão apagados. Não será possível restaurá-los.</p>
        <p class="hint">Cópias e PDFs já baixados não são afetados. Registros que chegarem depois desta lista não serão incluídos.</p>
        <label>Digite LIMPAR para confirmar<input name="confirmation" autocomplete="off" spellcheck="false"></label>
        <div class="actions"><button type="button" id="cancel-purge">Cancelar</button><button class="danger" value="confirmar" disabled>Apagar definitivamente</button></div></form>`;
      document.body.append(dialog);
      const input=dialog.querySelector('input');const button=dialog.querySelector('[value=confirmar]');
      input.addEventListener('input',()=>{button.disabled=input.value!=='LIMPAR';});
      dialog.querySelector('form').addEventListener('submit',event=>{if(input.value!=='LIMPAR')event.preventDefault();});
      dialog.querySelector('#cancel-purge').addEventListener('click',()=>dialog.close('cancelar'));
      dialog.addEventListener('close',async()=>{
        const approved=dialog.returnValue==='confirmar'&&input.value==='LIMPAR';dialog.remove();
        if(!approved)return;
        try {
          const result=await request('purge',post({codes:discarded.map(session=>session.code),confirmation:'LIMPAR'}));
          purgeLocalRecords(result.codes);await dashboard();
        }catch(error){screen.querySelector('#error').hidden=false;screen.querySelector('#error').textContent=error.message;}
      },{once:true});
      dialog.showModal();dialog.querySelector('#cancel-purge').focus();
    });
    screen.querySelector('#download-all-pdfs').addEventListener('click',async event=>{
      const button=event.currentTarget;button.disabled=true;
      try {
        const archive=await pdfArchive(records,new Date(),({done,total})=>{button.textContent=`Preparando PDFs · ${done}/${total}`;});
        const url=URL.createObjectURL(archive.blob);const link=document.createElement('a');
        link.href=url;link.download=archive.filename;document.body.append(link);link.click();link.remove();
        setTimeout(()=>URL.revokeObjectURL(url),1000);
      }catch(error){screen.querySelector('#error').hidden=false;screen.querySelector('#error').textContent=error.message;}
      finally{button.disabled=false;button.textContent='Baixar todos os PDFs';}
    });
    async function mutate(codes,restore=false) {
      try {
        await request(restore?'restore':'remove',post({codes}));
        markRemoved(codes,!restore);
        await dashboard();
      }catch(error){screen.querySelector('#error').hidden=false;screen.querySelector('#error').textContent=error.message;}
    }
    screen.querySelector('#remove-all').addEventListener('click',()=>confirmAction(
      'Remover todos os registros exibidos?',
      `${records.length===1?'A participação exibida irá para a lixeira e sairá':'As '+records.length+' participações exibidas irão para a lixeira e sairão'} do balanceamento. Novos registros recebidos depois desta lista não serão removidos.`,
      ()=>void mutate(records.map(session=>session.code)),
    ));
    for(const button of screen.querySelectorAll('[data-remove]'))button.addEventListener('click',()=>{
      const session=records[Number(button.dataset.remove)];
      confirmAction('Remover esta participação?',`${session.profile.nickname} (${session.code}) irá para a lixeira e sairá do balanceamento.`,()=>void mutate([session.code]));
    });
    for(const button of screen.querySelectorAll('[data-restore]'))button.addEventListener('click',()=>void mutate([discarded[Number(button.dataset.restore)].code],true));
    screen.querySelector('#backup-records').addEventListener('click', () => {
      const downloadedAt = new Date();
      const blob = new Blob([JSON.stringify({ exportedAt:downloadedAt.toISOString(),sessions:records },null,2)],{type:'application/json'});
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'campo-minado_backup_' + downloadedAt.toISOString().replace(/[:.]/g,'-') + '.json';
      document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    });
    for (const button of screen.querySelectorAll('[data-session]')) {
      button.addEventListener('click', () => downloadSession(records[Number(button.dataset.session)]));
    }
  }

  icon.addEventListener('click', () => {
    if (activeSession()) return;
    if (Date.now() - lastClick > 4000) clicks = 0;
    lastClick = Date.now();
    clicks++;
    if (clicks === 6) { clicks = 0; login(); }
  });
  document.querySelector('#dev-panel-button').addEventListener('click', () => {
    if (activeSession()) {
      screen.querySelector('#error').hidden = false;
      screen.querySelector('#error').textContent = 'Conclua ou encerre esta sessão antes de abrir o painel.';
      return;
    }
    void dashboard();
  });
  document.querySelector('#dev-exit').addEventListener('click', async () => {
    try { await request('logout', post({})); } catch {}
    toolbar.hidden = true;
    delete document.body.dataset.theme;
    leaveDev();
  });
}
