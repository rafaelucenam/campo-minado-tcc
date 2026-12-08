# Campo Minado — aplicativo da pesquisa (TCC)

Aplicativo local que reúne as grades quadrada e hexagonal (9 × 9, 10 minas) e registra as partidas e as respostas dos participantes conforme o Apêndice C do TCC.

Versão atual: **0.5.0**.

## Como abrir

- **Windows:** execute `Abrir_Campo_Minado.cmd` e, quando aparecer “Campo Minado em”, abra `http://127.0.0.1:4173/` no navegador. Mantenha a janela aberta durante o uso.
- **Linux e macOS:** em um terminal, execute `./Abrir_Campo_Minado.sh` (outra porta: `./Abrir_Campo_Minado.sh 4180`) e siga as mesmas instruções.
- **Outros sistemas:** `node server.mjs` (porta padrão 4173; outra porta: `node server.mjs 4180`).

Requer Node.js e um navegador atualizado (Chrome ou Edge). O aplicativo não usa internet durante a sessão.

## Geração dos tabuleiros (versão 0.5.0)

As minas são sorteadas na primeira revelação. A célula escolhida e as suas vizinhas ficam livres de minas, o que garante uma abertura automática no primeiro clique. As dez minas são sorteadas entre as demais células, e o sorteio é refeito, continuando a sequência do gerador, até que o tabuleiro possa ser vencido só com deduções locais (regra da pista única e regra do subconjunto entre duas pistas, sem a contagem total de minas). Assim, nenhuma partida exige chute, e a semente da configuração e a primeira célula continuam determinando o tabuleiro. O número de sorteios fica registrado na coluna `tentativas_sorteio` do arquivo `partidas`.

## Fluxo da sessão (8 etapas)

1. **Antes de jogar** — campos do aplicador (modo, tempo-limite, código, ordem e configuração) e formulário inicial (C.1).
2. **Como jogar** — regras e figura de vizinhança (C: célula central; V: vizinhas).
3. **Verificação das regras** — três itens (C.2). Com menos de 3 acertos, a tela pede que o aplicador seja chamado; o resultado é registrado e não exclui o participante.
4. **Primeira partida** — encerrada por vitória, derrota, desistência ou tempo esgotado.
5. **Avaliação** — SEQ (1 a 7), esforço mental (1 a 9), escolhas sob incerteza e campo opcional (C.3).
6. **Segunda partida**, na outra grade.
7. **Avaliação** da segunda partida.
8. **Comparação final** — grade mais fácil, mais segura e preferida, com justificativa (C.4).

## Modos e alocação

- **Coleta principal** e **Piloto:** o aplicador informa o **código da sessão**, a **ordem** e a **configuração** conforme o cartão da lista de alocação externa. O código aceita letras, números e hífen (ex.: `L03-07`) e não pode se repetir no mesmo navegador e modo.
- **Simulação:** código, ordem e configuração são definidos automaticamente (balanceamento local pelo histórico do navegador, como na versão 0.3.0). Use apenas para testes.

O **tempo-limite** por partida é definido pelo aplicador (padrão: 10 minutos). Ele começa a contar na primeira revelação; ao ser atingido, a partida termina com o desfecho `tempo_esgotado`.

## Dados exportados

No relatório do aplicador há três arquivos CSV (separador `;`, decimal com vírgula), ligados pelo código da sessão.

- `sessoes`: modo, versão, alocação (`manual`/`automatica`), ordem, configuração, tempo-limite, respostas do formulário inicial, verificação (acertos e respostas) e comparação final.
- `partidas`: semente, primeira célula, posições das minas, número de sorteios até um tabuleiro resolúvel (`tentativas_sorteio`), desfecho, duração, células reveladas, células abertas pela primeira revelação, ações (revelar, marcar, desmarcar), **3BV**, aberturas, **3BV resolvido**, **3BV/s**, **IOE** e respostas da avaliação.
- `eventos`: cada ação, com instante, tempo desde a primeira revelação e células abertas.

### Definições

- **3BV** (*Bechtel's Board Benchmark Value*): número mínimo de cliques de revelação para vencer sem bandeiras. Cada abertura (região conexa de células seguras com zero minas vizinhas) vale 1; cada célula numerada que não faz fronteira com uma abertura vale 1.
- **3BV resolvido:** aberturas já abertas mais células numeradas isoladas já reveladas.
- **3BV/s:** 3BV resolvido ÷ duração em segundos.
- **IOE:** 3BV resolvido ÷ total de ações (revelar, marcar e desmarcar).

A implementação do 3BV (`boardStructure` e `gameMetrics`, em `game.mjs`) foi conferida com uma implementação independente em Python em 3.000 tabuleiros, sem divergências.

## Armazenamento

Os registros ficam no armazenamento local do navegador, na chave `campo-minado-tcc-v2`. Registros gravados pela versão 0.3.0 (chave `campo-minado-tcc-v1`) permanecem no navegador, mas não aparecem nos relatórios das versões 0.4.0 e 0.5.0. Exporte os arquivos ao fim de cada sessão.

## Mudanças em relação à 0.4.0

- Primeira célula e vizinhas livres de minas, com abertura garantida no primeiro clique.
- Só são aceitos tabuleiros vencíveis com deduções locais (função `solvableByDeduction`, em `game.mjs`); o sorteio é refeito, de forma determinística, quando necessário.
- Nova coluna `tentativas_sorteio` no arquivo `partidas`.
- Novos testes: `teste_motor.mjs` e `conferir_solucionador.py`; simulações atualizadas (ver `testes/README.md`).

## Mudanças da 0.4.0 em relação à 0.3.0

- Formulário inicial com faixa etária, frequência de jogos digitais, histórico de vitórias e tipos de jogos baseados em grade.
- Alocação manual (código, ordem e configuração) informada pelo aplicador.
- Figura de vizinhança nas instruções e etapa de verificação de compreensão.
- Tempo-limite configurável, com o desfecho `tempo_esgotado`.
- Avaliação pós-partida com SEQ de 7 pontos (em lugar do item de 5 pontos), escala de esforço mental de Paas, escolhas sob incerteza e campo aberto opcional.
- Comparação final com três perguntas (mais fácil, mais segura e preferida).
- Cálculo de 3BV, 3BV resolvido, 3BV/s, IOE e contagem de ações nas exportações e no relatório.
