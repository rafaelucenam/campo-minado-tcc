# Campo Minado para o estudo do TCC

Protótipo 0.3.0 para uma sessão acompanhada por participante. O aplicativo reúne o formulário inicial, duas rodadas com resultado e avaliação, e a comparação final.

## Executar

1. No Explorador de Arquivos, abra a pasta que contém os arquivos do jogo e dê dois cliques em **Abrir Campo Minado.cmd**. O inicializador precisa do Node.js.
2. Quando a janela mostrar **Campo Minado em http://127.0.0.1:4173/**, abra esse endereço no Edge ou no Chrome. Mantenha a janela do servidor aberta durante a sessão.
3. Para experimentar, use **Simulação**. O apelido é opcional e o aplicativo gera o código da sessão. Use uma aba por vez.

Pelo PowerShell, também é possível iniciar o servidor na pasta que contém o arquivo `server.mjs`.

```powershell
node .\server.mjs
```

O endereço `127.0.0.1` aponta para o computador em que o navegador está aberto. Se aparecer **conexão recusada**, verifique se o terminal do servidor está aberto e exibiu o endereço. Se o aplicativo disser que já está aberto, use a outra aba ou feche-a antes de recarregar.

O aplicativo salva os registros no perfil do navegador. Use o mesmo endereço, porta e perfil durante o estudo. Para encerrar o servidor, feche a janela do inicializador ou pressione Ctrl+C no terminal.

## Roteiro do aplicador

1. Selecione **Simulação** para ensaiar com dados fictícios. Antes das sessões com voluntários, alinhe com o orientador o material de informação e consentimento e o tratamento de retiradas. Em **Piloto** e **Coleta principal**, apresente as informações da pesquisa antes de o participante registrar seu aceite na primeira tela. O sistema grava a data do aceite ao iniciar a sessão.
2. Use **Piloto** nas sessões de validação. Mantenha o mesmo equipamento e as mesmas instruções. Observe a compreensão das regras, a duração da sessão e as ocorrências técnicas. Registre ajustes e fixe a versão a ser usada na coleta principal.
3. Deixe o participante preencher o formulário inicial e seguir as etapas na tela. As instruções descrevem as pistas sem antecipar a quantidade de vizinhos em cada grade. Após cada rodada, a pessoa pode conferir o resultado e seguir para a avaliação. Ao final, recolha a comparação e a justificativa.
4. **Desistir desta partida** registra o desfecho e mostra o resultado. Use **Encerrar sessão incompleta** se a sessão precisar ser interrompida. Use **Registrar falha técnica** quando uma partida não puder continuar. Se a página for reaberta depois de uma ação registrada em uma partida em andamento, a sessão é encerrada com falha técnica. As demais etapas podem ser retomadas.
5. Use **Relatórios do aplicador** na tela inicial ou **Ver relatório** no fim da sessão. O relatório reúne as sessões do modo escolhido, mostra as rodadas lado a lado e resume os pares válidos. **Baixar relatório** gera um único HTML que abre no navegador e pode ser impresso em PDF. Os CSVs ficam em **Arquivos CSV para análise**. Mantenha as exportações em local de acesso restrito conforme o protocolo.

## Controles do experimento

- As duas grades têm nove linhas de nove células, dez minas, 71 células seguras e densidade de 10 ÷ 81, aproximadamente 12,35%. A grade quadrada inclui as diagonais na vizinhança. Na hexagonal, as linhas alternadas são deslocadas e só contam os vizinhos por aresta.
- O primeiro clique que revela uma célula é protegido. O mesmo algoritmo escolhe dez posições distintas a partir da semente e da célula revelada. A abertura automática segue a vizinhança de cada grade. O registro distingue a célula acionada e todas as células abertas pela ação.
- Dentro de cada modo e grupo de experiência prévia, a ordem menos usada tem prioridade. Empates são sorteados. Para cada ordem, o aplicativo prioriza a configuração menos usada entre quatro pares de sementes. A atribuição considera as sessões iniciadas, inclusive as incompletas.
- O tempo é medido da primeira revelação até o desfecho. A pontuação é o número de células seguras reveladas dividido por 71, expresso em percentual. Depois de uma interrupção por recarga, a duração total fica em branco e os tempos dos eventos já salvos continuam disponíveis.

## Campos exportados

Os CSVs usam UTF-8 com BOM, ponto e vírgula como separador e vírgula decimal. Datas e instantes são gravados em UTC. Os campos vazios indicam que o valor não se aplica ou não foi registrado. Campos de texto que poderiam ser interpretados como fórmula recebem um apóstrofo inicial.

| Arquivo | Chave | Conteúdo |
| --- | --- | --- |
| Sessões | `modo`, `codigo` | Versão, estado, motivo da interrupção, início e fim, confirmações, experiência, frequência, resposta sobre jogar outros jogos de grade, lista opcional, ordem, configuração, escolha final, justificativa, apelido opcional e instante do aceite do participante. |
| Partidas | `modo`, `codigo`, `posicao` | Grade, configuração e semente, dimensões, número de minas, densidade como fração, posição das minas, início, fim, primeira célula, desfecho, duração em milissegundos, pontuação e dificuldade de 1 a 5. |
| Eventos | `modo`, `codigo`, `posicao`, `sequencia` | Tipo de evento, instante, tempo desde a primeira revelação, célula acionada e células reveladas por ação. |

As células são numeradas de 0 a 80 da esquerda para a direita, linha a linha. Listas de células usam `|` como separador. A primeira revelação tem tempo relativo zero. Eventos anteriores a ela têm tempo relativo vazio. Sessões incompletas e falhas técnicas ficam identificadas para contabilização separada. A análise pareada usa as duas partidas válidas do mesmo participante.

## Link para demonstração

O jogo usa arquivos estáticos com caminhos relativos. Para uma demonstração, os arquivos HTML, CSS e MJS do aplicativo podem ser servidos por HTTPS no GitHub Pages. O servidor Node.js é usado para abrir a versão local. Os registros ficam no perfil de navegador e no endereço em que foram criados. Um link remoto com coleta centralizada exigirá um serviço de dados separado.
