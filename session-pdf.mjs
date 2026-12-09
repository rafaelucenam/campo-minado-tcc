import { BOARD, gameMetrics, GRIDS, percentRevealed, SAFE_CELLS } from './game.mjs';
import { AGE_RANGES, COMPREHENSION, GAMING_FREQUENCY, GRID_GAME_TYPES, GUESSES, MINESWEEPER_FREQUENCY, MODES, WON_BEFORE } from './study.mjs';
import { formatDuration, formatPercent, OUTCOMES } from './report.mjs';

export const NICKNAME_PATTERN = /^[A-Za-zÀ-ÖØ-öø-ÿ0-9 _-]{2,24}$/;

export function reportFilename(session, date) {
  const nickname = (session.profile.nickname || 'participante').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 24);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const part = name => parts.find(item => item.type === name).value;
  return `${nickname}_${part('year')}-${part('month')}-${part('day')}_${part('hour')}-${part('minute')}-${part('second')}.pdf`;
}

const label = (entries, value) => entries.find(([key]) => key === value)?.[1] ?? value ?? 'Não informado';
const value = number => number == null ? 'Não disponível' : new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 }).format(number);
const dateLabel = date => date ? new Date(date).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : 'Não registrado';

export function reportLines(session, downloadedAt, filename = reportFilename(session, downloadedAt)) {
  const lines = [];
  const heading = text => lines.push('', text.toUpperCase(), '');
  const add = (name, text) => lines.push(name + ': ' + text);
  heading('Campo Minado - relatório da sessão');
  add('Participante (apelido)', session.profile.nickname || 'Não informado');
  add('Arquivo', filename);
  add('Download (horário de Brasília)', dateLabel(downloadedAt));
  add('Sessão', session.code);
  add('Versão e contexto', session.version + ' / ' + MODES[session.mode]);
  add('Estado', session.status === 'concluida' ? 'Concluída' : session.status === 'incompleta' ? 'Incompleta' : 'Em andamento');
  add('Início', dateLabel(session.createdAt));
  add('Encerramento', dateLabel(session.endedAt));
  if (session.reason) add('Motivo de interrupção', session.reason);
  heading('O que está sendo testado');
  lines.push('Comparação do desempenho inicial e da experiência percebida no Campo Minado com grade quadrada e hexagonal. Cada participante realiza uma rodada por grade e responde sobre facilidade, esforço mental e decisões sob incerteza.');
  add('Tabuleiros', BOARD.cells + ' células, ' + BOARD.mines + ' minas e ' + (100 * BOARD.mines / BOARD.cells).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '% de densidade em cada grade');
  add('Ordem', session.order.map(grid => GRIDS[grid]).join(' -> '));
  add('Alocação e configuração', session.allocation + ' / ' + session.configuration);
  add('Limite por rodada', formatDuration(session.timeLimitMs));
  lines.push('A primeira célula e suas vizinhas são seguras. Só são aceitos tabuleiros aprovados pelo solucionador de deduções locais.');
  heading('Métricas coletadas e interpretação');
  lines.push(
    'Desfecho: vitória, derrota, desistência ou tempo esgotado. Falhas técnicas e sessões interrompidas são identificadas separadamente.',
    'Tempo: da primeira revelação ao fim da rodada. Deve ser interpretado com desfecho e progresso.',
    'Progresso bruto: células seguras abertas, incluindo a abertura automática, divididas pelas ' + SAFE_CELLS + ' células seguras.',
    '3BV: aberturas de regiões de zeros mais números isolados. Representa as unidades de revelação do tabuleiro sem bandeiras.',
    '3BV resolvido: unidades já abertas. O percentual divide o resolvido pelo total do tabuleiro.',
    '3BV/s: unidades resolvidas por segundo. IOE: unidades resolvidas por ação de revelar, marcar ou desmarcar.',
    'Percepção: SEQ de 1 (muito difícil) a 7 (muito fácil), esforço de 1 a 9 e frequência autorrelatada de escolhas sob incerteza.',
    'Eventos: o aplicativo registra as ações e seus horários. Este documento reúne os resultados e as respostas da sessão.',
  );
  for (const [index, game] of session.games.entries()) {
    const metrics = gameMetrics(game);
    const evaluation = session.evaluations?.[index];
    heading('Rodada ' + (index + 1) + ' - ' + GRIDS[game.grid]);
    add('Desfecho', OUTCOMES[game.outcome] ?? 'Em andamento');
    add('Duração', formatDuration(game.durationMs));
    add('Células seguras abertas', game.revealed.length + '/' + SAFE_CELLS + ' (' + formatPercent(percentRevealed(game)) + ')');
    add('Abertas pela primeira revelação', value(metrics.firstRevealOpened));
    add('3BV total / resolvido', value(metrics.bbbv) + ' / ' + value(metrics.bbbvSolved));
    add('Progresso em 3BV', formatPercent(metrics.bbbvSolvedPercent));
    add('3BV por segundo', value(metrics.bbbvPerSecond));
    add('IOE', value(metrics.ioe));
    add('Ações', metrics.actions.total + ' (revelar ' + metrics.actions.revelar + ', marcar ' + metrics.actions.marcar + ', desmarcar ' + metrics.actions.desmarcar + ')');
    add('Facilidade SEQ (1 a 7)', value(evaluation?.seq));
    add('Esforço mental (1 a 9)', value(evaluation?.effort));
    add('Escolhas sob incerteza', label(GUESSES, evaluation?.guesses));
    add('Observação sobre a leitura', evaluation?.note || 'Não informada');
    add('Semente / primeira célula / sorteios', game.seed + ' / ' + value(game.firstCell) + ' / ' + value(game.attempts));
  }
  heading('Respostas iniciais e compreensão');
  const profile = session.profile;
  add('Maioridade confirmada', profile.adult ? 'Sim' : 'Não registrada');
  add('Aceite registrado', dateLabel(profile.consentedAt));
  add('Faixa etária', label(AGE_RANGES, profile.ageRange));
  add('Frequência de jogos digitais', label(GAMING_FREQUENCY, profile.gamingFrequency));
  add('Já jogou Campo Minado', profile.played === 'sim' ? 'Sim' : 'Não');
  add('Experiência com Campo Minado', label(MINESWEEPER_FREQUENCY, profile.frequency));
  add('Vitórias anteriores', label(WON_BEFORE, profile.wonBefore));
  add('Experiência hexagonal', { sim: 'Sim', nao: 'Não', nao_sei: 'Não tem certeza' }[profile.playedHex] ?? 'Não informada');
  add('Tipos de jogos de grade', (profile.gridTypes ?? []).map(type => label(GRID_GAME_TYPES, type)).join(', ') || 'Não informado');
  add('Outros jogos', profile.otherGridGames || 'Não informado');
  const attempts = session.comprehensionAttempts ?? (session.comprehension ? [session.comprehension] : []);
  for (const [index, attempt] of attempts.entries()) {
    add('Compreensão - tentativa ' + (index + 1), attempt.score + '/3 acertos');
    for (const question of COMPREHENSION) add(question.question, label(question.options, attempt.answers[question.id]));
  }
  heading('Comparação final');
  const choice = answer => ({ equivalente: 'Dificuldade equivalente', igual: 'Igualmente seguro nas duas', indiferente: 'Indiferente' }[answer] ?? GRIDS[answer] ?? 'Não respondido');
  add('Mais fácil', choice(session.comparison?.easier));
  add('Mais segura para decidir', choice(session.comparison?.safer));
  add('Preferida', choice(session.comparison?.preferred));
  add('Justificativa', session.comparison?.explanation || 'Não respondida');
  return lines;
}

// PDF 1.4 com fontes padrão Courier e WinAnsi. O texto é hexadecimal para evitar
// que respostas livres sejam interpretadas como operadores PDF. Funciona offline.
export function sessionPdf(session, downloadedAt = new Date(), filename = reportFilename(session, downloadedAt)) {
  const normalize = text => String(text).replace(/[–—]/g, '-').replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'").replace(/\t/g, ' ').replace(/[^\x20-\x7e\xa0-\xff\n]/g, '?');
  const wrapped = reportLines(session, downloadedAt, filename).flatMap(line => {
    const rows = [];
    for (const paragraph of normalize(line).split(/\r?\n/)) {
      let remaining = paragraph;
      while (remaining.length > 80) {
        const split = remaining.lastIndexOf(' ', 80);
        const end = split > 0 ? split : 80;
        rows.push(remaining.slice(0, end));
        remaining = remaining.slice(end).trimStart();
      }
      rows.push(remaining);
    }
    return rows;
  });
  const pages = [];
  for (let i = 0; i < wrapped.length; i += 47) pages.push(wrapped.slice(i, i + 47));
  const objects = [null, '<< /Type /Catalog /Pages 2 0 R >>', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>'];
  const pageIds = [];
  const hex = text => [...text].map(char => char.charCodeAt(0).toString(16).padStart(2, '0')).join('');
  pages.forEach((lines, index) => {
    const pageId = objects.length;
    const contentId = pageId + 1;
    pageIds.push(pageId);
    const body = ['BT /F1 10.5 Tf 15 TL 44 790 Td', ...lines.map((line, i) => (i ? 'T* ' : '') + '<' + hex(line) + '> Tj'), 'ET',
      'BT /F1 9 Tf 44 28 Td <' + hex('Campo Minado | Página ' + (index + 1) + ' de ' + pages.length) + '> Tj ET'].join('\n');
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`);
    objects.push('<< /Length ' + body.length + ' >>\nstream\n' + body + '\nendstream');
  });
  objects[2] = '<< /Type /Pages /Count ' + pages.length + ' /Kids [' + pageIds.map(id => id + ' 0 R').join(' ') + '] >>';
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let i = 1; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += i + ' 0 obj\n' + objects[i] + '\nendobj\n';
  }
  const xref = pdf.length;
  pdf += 'xref\n0 ' + objects.length + '\n0000000000 65535 f \n';
  pdf += offsets.slice(1).map(offset => String(offset).padStart(10, '0') + ' 00000 n \n').join('');
  pdf += 'trailer\n<< /Size ' + objects.length + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF';
  return new TextEncoder().encode(pdf);
}
