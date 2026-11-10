import { GRIDS, percentRevealed, SAFE_CELLS } from './game.mjs';
import { MODES } from './study.mjs';

export const OUTCOMES = {
  vitoria: 'Vitória', derrota: 'Derrota', desistencia: 'Desistência',
  falha_tecnica: 'Falha técnica', sessao_interrompida: 'Sessão interrompida',
};
const validOutcomes = new Set(['vitoria', 'derrota', 'desistencia']);
const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

export function formatPercent(value) {
  return value == null ? '—' : number.format(value) + '%';
}

export function formatDuration(ms) {
  return ms == null ? '—' : number.format(ms / 1000) + ' s';
}

function escape(value) {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function matchCell(session, grid) {
  const index = session.games.findIndex(game => game.grid === grid);
  if (index < 0) return '<td>Sem partida</td>';
  const game = session.games[index];
  const rating = session.ratings[index];
  return `<td><strong>${OUTCOMES[game.outcome] ?? 'Em andamento'}</strong>
    <br>${game.revealed.length}/${SAFE_CELLS} células seguras · ${formatPercent(percentRevealed(game))}
    <br>Tempo ${formatDuration(game.durationMs)} · Dificuldade ${rating ?? '—'}</td>`;
}

export function reportContent(sessions) {
  const pairs = sessions.filter(session => session.games.length === 2
    && session.games.every(game => validOutcomes.has(game.outcome)));
  const timed = pairs.filter(session => session.games.every(game => Number.isFinite(game.durationMs)));
  const rated = pairs.filter(session => session.games.every((_, i) => Number.isFinite(session.ratings[i])));
  const completed = sessions.filter(session => session.status === 'concluida').length;
  const incomplete = sessions.filter(session => session.status === 'incompleta').length;
  const failures = sessions.filter(session => session.reason === 'falha_tecnica').length;
  const grids = Object.entries(GRIDS);
  const comparison = grids.map(([grid, label]) => {
    const games = pairs.map(session => session.games.find(game => game.grid === grid));
    const times = timed.map(session => session.games.find(game => game.grid === grid).durationMs);
    const ratings = rated.map(session => session.ratings[session.games.findIndex(game => game.grid === grid)]);
    const wins = games.filter(game => game.outcome === 'vitoria').length;
    const losses = games.filter(game => game.outcome === 'derrota').length;
    const quits = games.filter(game => game.outcome === 'desistencia').length;
    const difficulty = median(ratings);
    return `<tr><th scope="row">${label}</th><td>${formatPercent(median(games.map(percentRevealed)))}</td>
      <td>${formatDuration(median(times))}</td><td>${wins} / ${losses} / ${quits}</td>
      <td>${difficulty == null ? '—' : number.format(difficulty)}</td></tr>`;
  }).join('');
  const details = sessions.map(session => {
    const order = session.order.map(grid => GRIDS[grid].replace('Grade ', '')).join(' → ');
    const easier = session.comparison?.easier;
    const choice = easier === 'equivalente' ? 'Dificuldade equivalente' : (GRIDS[easier] ?? '—');
    const state = { concluida: 'Concluída', incompleta: 'Incompleta', em_andamento: 'Em andamento' };
    const reason = session.reason === 'falha_tecnica' ? ' · falha técnica' : '';
    return `<tr><th scope="row"><code>${escape(session.code)}</code><br>${state[session.status]}${reason}
      <br>${order} · v${escape(session.version)}</th>
      ${grids.map(([grid]) => matchCell(session, grid)).join('')}
      <td>${choice}${session.comparison?.explanation ? '<p>' + escape(session.comparison.explanation) + '</p>' : ''}</td></tr>`;
  }).join('');

  return `<div class="report-content">
    <p class="report-overview">Sessões registradas <strong>${sessions.length}</strong> · Concluídas ${completed} · Incompletas ${incomplete} · Com falha técnica ${failures}</p>
    <section>
      <h2>Comparação das grades</h2>
      <p>Pares válidos <strong>${pairs.length}</strong> · Com os dois tempos ${timed.length} · Com as duas notas ${rated.length}</p>
      <div class="report-scroll"><table>
        <thead><tr><th>Grade</th><th>Progresso mediano</th><th>Tempo mediano</th><th>Vitórias / derrotas / desistências</th><th>Dificuldade mediana</th></tr></thead>
        <tbody>${comparison}</tbody>
      </table></div>
      <p>Progresso é a proporção das ${SAFE_CELLS} células seguras reveladas. O tempo começa na primeira revelação. Leia o tempo junto com o desfecho e o progresso.</p>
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

export function reportDocument(sessions, mode) {
  const title = 'Campo Minado — ' + MODES[mode];
  return `<!doctype html><html lang="pt-BR"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
    <title>${title}</title>
    <style>
      body { font: 15px/1.5 system-ui,sans-serif; color: #272033; margin: 32px auto; padding: 0 20px; max-width: 1040px; }
      h1 { font-size: 28px; margin-bottom: 4px; } h2 { font-size: 20px; margin-top: 26px; }
      .report-scroll { overflow-x: auto; } table { border-collapse: collapse; width: 100%; }
      th,td { padding: 9px; text-align: left; vertical-align: top; border-bottom: 1px solid #d7cedf; overflow-wrap: anywhere; }
      thead { background: #f1eaf7; } td p { margin: 4px 0 0; white-space: pre-wrap; }
      @media print { body { margin: 0; padding: 0; font-size: 10pt; } tr { break-inside: avoid; } }
    </style>
    <body><main><h1>${title}</h1><p>Relatório de desempenho · ${new Date().toLocaleDateString('pt-BR')}</p>
    ${reportContent(sessions)}</main></body></html>`;
}
