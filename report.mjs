import { gameMetrics, GRIDS, percentRevealed, SAFE_CELLS } from './game.mjs';
import { MODES } from './study.mjs';

// Rótulos exibidos para cada desfecho de partida.
export const OUTCOMES = {
  vitoria: 'Vitória', derrota: 'Derrota', desistencia: 'Desistência', tempo_esgotado: 'Tempo esgotado',
  falha_tecnica: 'Falha técnica', sessao_interrompida: 'Sessão interrompida',
};
// Desfechos que entram na comparação entre grades (falha técnica e sessão interrompida ficam de fora).
const validOutcomes = new Set(['vitoria', 'derrota', 'desistencia', 'tempo_esgotado']);
// Formatação brasileira (vírgula decimal), com até 1 ou até 2 casas decimais.
const number =new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const precise = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

// Formatações usadas nas telas e no relatório; o travessão (—) indica valor ausente.
export function formatPercent(value) {
  return value == null ? '—' : number.format(value) + '%';
}

export function formatDuration(ms) {
  return ms == null ? '—' : number.format(ms / 1000) + ' s';
}

// Escapa textos livres (código da sessão, justificativa etc.) antes de inseri-los no HTML.
function escape(value) {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

// Mediana dos valores numéricos; ignora ausentes (null) e não finitos. Retorna null se não sobrar nenhum.
function median(values) {
  const valid = values.filter(Number.isFinite);
  if (!valid.length) return null;
  const sorted = [...valid].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

// Formata um número ou devolve o travessão quando o valor está ausente.
const fmt = (value, formatter = number) => (value == null ? '—' : formatter.format(value));
// Rótulo legível das respostas da comparação final: uma das grades ou a opção neutra de cada pergunta.
const gridChoice =value => ({ equivalente: 'Equivalente', igual: 'Igual nas duas', indiferente: 'Indiferente' }[value]
  ?? GRIDS[value] ?? '—');

// Célula da tabela por sessão com a partida jogada na grade indicada: desfecho, células reveladas, 3BV,
// tempo e avaliação.
function matchCell(session, grid) {
  const index = session.games.findIndex(game => game.grid === grid);
  if (index < 0) return '<td>Sem partida</td>';
  const game = session.games[index];
  const metrics = gameMetrics(game);
  const evaluation = session.evaluations?.[index];
  return `<td><strong>${OUTCOMES[game.outcome] ?? 'Em andamento'}</strong>
    <br>${game.revealed.length}/${SAFE_CELLS} células seguras · ${formatPercent(percentRevealed(game))}
    <br>3BV ${fmt(metrics.bbbvSolved)}/${fmt(metrics.bbbv)} · ${fmt(metrics.bbbvPerSecond, precise)} 3BV/s
    <br>Tempo ${formatDuration(game.durationMs)} · SEQ ${evaluation?.seq ?? '—'} · Esforço ${evaluation?.effort ?? '—'}</td>`;
}

// Conteúdo do relatório (usado na tela e no arquivo baixado): visão geral, comparação das grades por
// medianas e resultados por sessão. Um par é válido quando as duas partidas da sessão terminaram com
// vitória, derrota, desistência ou tempo esgotado; o tempo só é comparado nos pares com duas vitórias.
export function reportContent(sessions) {
  const pairs = sessions.filter(session => session.games.length === 2
    && session.games.every(game => validOutcomes.has(game.outcome)));
  const bothWins = pairs.filter(session => session.games.every(game => game.outcome === 'vitoria'));
  const rated = pairs.filter(session => session.evaluations?.length === 2);
  const completed = sessions.filter(session => session.status === 'concluida').length;
  const incomplete = sessions.filter(session => session.status === 'incompleta').length;
  const failures = sessions.filter(session => session.reason === 'falha_tecnica').length;
  const grids = Object.entries(GRIDS);
  // Índice da partida jogada em cada grade, pois a ordem das grades varia entre as sessões.
  const pick = (session, grid) => session.games.findIndex(game => game.grid === grid);
  const comparison = grids.map(([grid, label]) => {
    const games = pairs.map(session => session.games[pick(session, grid)]);
    const metrics = games.map(gameMetrics);
    const times = bothWins.map(session => session.games[pick(session, grid)].durationMs);
    const evaluations = rated.map(session => session.evaluations[pick(session, grid)]);
    const counts = Object.keys(OUTCOMES).filter(key => validOutcomes.has(key))
      .map(key => games.filter(game => game.outcome === key).length).join(' / ');
    return `<tr><th scope="row">${label}</th>
      <td>${fmt(median(metrics.map(item => item.bbbv)))}</td>
      <td>${formatPercent(median(games.map(percentRevealed)))}</td>
      <td>${formatPercent(median(metrics.map(item => item.bbbvSolvedPercent)))}</td>
      <td>${fmt(median(metrics.map(item => item.bbbvPerSecond)), precise)}</td>
      <td>${formatDuration(median(times))}</td><td>${counts}</td>
      <td>${fmt(median(evaluations.map(item => item.seq)))}</td>
      <td>${fmt(median(evaluations.map(item => item.effort)))}</td></tr>`;
  }).join('');
  const details = sessions.map(session => {
    const order = session.order.map(grid => GRIDS[grid].replace('Grade ', '')).join(' → ');
    const state = { concluida: 'Concluída', incompleta: 'Incompleta', em_andamento: 'Em andamento' };
    const reason = session.reason === 'falha_tecnica' ? ' · falha técnica' : '';
    const check = session.comprehension ? ` · verificação ${session.comprehension.score}/3` : '';
    const final = session.comparison
      ? `Mais fácil: ${gridChoice(session.comparison.easier)}<br>Mais segura: ${gridChoice(session.comparison.safer)}
        <br>Preferida: ${gridChoice(session.comparison.preferred)}<p>${escape(session.comparison.explanation)}</p>`
      : '—';
    return `<tr><th scope="row"><code>${escape(session.code)}</code><br>${state[session.status]}${reason}
      <br>${order} · ${escape(session.configuration)} · v${escape(session.version)}${check}</th>
      ${grids.map(([grid]) => matchCell(session, grid)).join('')}
      <td>${final}</td></tr>`;
  }).join('');

  return `<div class="report-content">
    <p class="report-overview">Sessões registradas <strong>${sessions.length}</strong> · Concluídas ${completed} · Incompletas ${incomplete} · Com falha técnica ${failures}</p>
    <section>
      <h2>Comparação das grades</h2>
      <p>Pares válidos <strong>${pairs.length}</strong> · Com vitória nas duas grades ${bothWins.length} · Com as duas avaliações ${rated.length}</p>
      <div class="report-scroll"><table>
        <thead><tr><th>Grade</th><th>3BV</th><th>Células reveladas</th><th>3BV resolvido</th>
          <th>3BV/s</th><th>Tempo*</th><th>V / D / Des / TE</th><th>SEQ</th><th>Esforço</th></tr></thead>
        <tbody>${comparison}</tbody>
      </table></div>
      <p>Valores medianos. V / D / Des / TE: vitórias, derrotas, desistências e tempo esgotado. *O tempo começa na primeira revelação e é comparado apenas entre pares com vitória nas duas grades. SEQ de 1 (muito difícil) a 7 (muito fácil); esforço mental de 1 a 9.</p>
    </section>
    <section>
      <h2>Resultados por sessão</h2>
      <div class="report-scroll"><table>
        <thead><tr><th>Sessão e ordem</th><th>Quadrada</th><th>Hexagonal</th><th>Comparação final</th></tr></thead>
        <tbody>${details}</tbody>
      </table></div>
    </section>
  </div>`;
}

// Página HTML autônoma para download, com estilos próprios; a política de segurança bloqueia scripts
// e recursos externos.
export function reportDocument(sessions, mode) {
  const title = 'Campo Minado — ' + MODES[mode];
  return `<!doctype html><html lang="pt-BR"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
    <title>${title}</title>
    <style>
      body { font: 15px/1.5 system-ui,sans-serif; color: #272033; margin: 32px auto; padding: 0 20px; max-width: 1180px; }
      h1 { font-size: 28px; margin-bottom: 4px; } h2 { font-size: 20px; margin-top: 26px; }
      .report-scroll { overflow-x: auto; } table { border-collapse: collapse; width: 100%; }
      th,td { padding: 9px; text-align: left; vertical-align: top; border-bottom: 1px solid #d7cedf; overflow-wrap: anywhere; }
      thead { background: #f1eaf7; } td p { margin: 4px 0 0; white-space: pre-wrap; }
      @media print { body { margin: 0; padding: 0; font-size: 10pt; } tr { break-inside: avoid; } }
    </style>
    <body><main><h1>${title}</h1><p>Relatório de desempenho · ${new Date().toLocaleDateString('pt-BR')}</p>
    ${reportContent(sessions)}</main></body></html>`;
}
