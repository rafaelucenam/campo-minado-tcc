# Testes do aplicativo Campo Minado

Na 0.11.0, execute `node --test testes/teste_central.mjs testes/teste_limpeza_local.mjs testes/teste_pdf_lote.mjs testes/teste_treino.mjs`. A limpeza definitiva é verificada em base temporária; a conferência do diálogo na interface usa cancelamento e não apaga registros existentes.

Na 0.10.0, `teste_pdf_lote.mjs` verifica os PDFs reunidos em ZIP, nomes sem colisão, progresso, CRC e diretório central. Execute `node --test testes/teste_pdf_lote.mjs testes/teste_central.mjs testes/teste_treino.mjs`. A geração também foi conferida com `zipfile` e `pypdf` em um lote sintético, separado da coleta real.

Na versão 0.9.0, `teste_central.mjs` cobre também remoção e restauração, e `teste_treino.mjs` verifica o tabuleiro didático. Nenhum deles usa a base publicada. Execute `node --test testes/teste_central.mjs testes/teste_treino.mjs`.

O conjunto original do professor corresponde à versão 0.5.0. A interface atual é a 0.8.0. Para conferir a coleta central sem criar registros de participantes, execute `node --test testes/teste_central.mjs`: o teste usa SQLite numa pasta temporária isolada. `teste_dados.mjs` preserva a verificação da API histórica da 0.7.0. Os testes do motor e de 3BV continuam usando as mesmas regras. O roteiro de navegador cria registros sintéticos; execute-o apenas numa cópia de desenvolvimento, separada da coleta real.

Os códigos utilizados neste trabalho foram desenvolvidos com auxílio de ferramentas de Inteligência Artificial (Claude AI) e com a colaboração do Prof. Wellington Sarmento, através de códigos cedidos por ele e desenvolvidos na linguagem Python.

Os códigos dos testes realizados estão na pasta `testes/` e, para que possam ser executados, ela deve ficar dentro da pasta do jogo, ao lado de `game.mjs`, `study.mjs` e `server.mjs`, que os testes importam ou executam.

Foi usada a biblioteca Playwright para testes automatizados em navegador web. Para os testes e a execução do jogo são necessários os ambientes de execução Python (3.14.7) e Node.js (24.11.0). As versões das bibliotecas usadas foram NumPy 2.5.3 e Playwright 1.65.3.

| Arquivo | O que faz | Requisitos |
| --- | --- | --- |
| `teste_3bv.mjs` | Testa o cálculo do 3BV com casos conhecidos, vitórias pelo caminho mínimo, derrotas e a exportação CSV. Grava `tabuleiros_js.json` com 3.000 tabuleiros, cada um com uma primeira célula e o resultado do solucionador do aplicativo. | Node.js |
| `teste_motor.mjs` | Verifica o motor do jogo: simetria e limites da vizinhança nas duas grades e 8.100 casos de sorteio e abertura (50 sementes × 81 células iniciais × 2 grades), incluindo a zona protegida e a resolubilidade de cada tabuleiro. | Node.js |
| `teste_dados.mjs` | Verifica a API de coleta: persistência após reabrir a base, revisão antiga, autenticação, logout, origem e rejeição de simulações. Usa e remove uma pasta temporária. | Node.js |
| `teste_central.mjs` | Verifica distribuição entre 32 inícios simultâneos, quatro configurações, credenciais individuais, revisões, conta administrativa, persistência e logout na API 0.8.0. | Node.js 24+ |
| `conferir_3bv.py` | Recalcula o 3BV dos 3.000 tabuleiros com uma implementação independente em Python e informa divergências. | Python 3 |
| `conferir_solucionador.py` | Refaz, com o solucionador em Python, a resolução dos 3.000 tabuleiros gravados por `teste_3bv.mjs` e compara o resultado com o do solucionador do aplicativo. | Python 3 e NumPy |
| `simulacao_3bv.py` | Simula 50.000 tabuleiros por grade com a regra de sorteio da versão 0.5.0 e reproduz os números das seções 4.5 e 5.1 do TCC (3BV, aberturas, células abertas pela primeira revelação e número de sorteios). Contém também o solucionador de deduções locais (`jogar`). | Python 3 e NumPy |
| `simulacao_resolubilidade.py` | Compara três regras de sorteio quanto à proporção de tabuleiros vencíveis sem chute: A (versão 0.4.0), B (primeira célula e vizinhas protegidas) e C (versão 0.5.0). Falha se algum tabuleiro da regra C não for resolúvel. | Python 3 e NumPy |
| `teste_sessao_navegador.py` | Percorre uma sessão completa no Chromium sem janela e exporta os CSV. | Python 3, Node.js e Playwright |
| `conferir_partidas.py` | Recalcula, a partir dos CSV de partidas e de eventos exportados, o 3BV e as medidas brutas e normalizadas pelo 3BV, e informa divergências. | Python 3 |
| `executar_testes.sh` | Executa os oito arquivos acima em sequência e mostra um resumo. | Bash, além dos requisitos de cada teste |
| `gerar_dados_3bv.py` | Grava em CSV os dados da simulação de `simulacao_3bv.py`: um registro por tabuleiro e grade e um resumo por grade. | Python 3 e NumPy |
| `gerar_tabuleiros_estudo.mjs` | Calcula, com as funções do aplicativo, o 3BV dos 648 tabuleiros possíveis no estudo (4 configurações × 2 grades × 81 células iniciais). | Node.js |
| `resolubilidade_tabuleiros_estudo.py` | Aplica o solucionador em Python aos 648 tabuleiros do estudo, gerados pelo aplicativo, e grava, por tabuleiro, se ele é vencível sem chute (deve ser 100%). | Python 3 e NumPy |

## Parâmetros e arquivos gerados

| Arquivo | Argumentos | Valores fixos no código | Lê ou grava |
| --- | --- | --- | --- |
| `teste_3bv.mjs` | nenhum | semente 12345; 3.000 tabuleiros | grava `testes/tabuleiros_js.json` |
| `teste_motor.mjs` | nenhum | sementes 7919 × 1 a 50 | — |
| `conferir_3bv.py` | nenhum | — | lê `testes/tabuleiros_js.json` (execute `teste_3bv.mjs` antes) |
| `conferir_solucionador.py` | nenhum | — | lê `testes/tabuleiros_js.json`; importa `simulacao_3bv.py` (mesma pasta) |
| `simulacao_3bv.py` | `[quantidade_de_tabuleiros]` por grade, padrão 50.000 | semente 20261203 | — |
| `simulacao_resolubilidade.py` | `[quantidade_de_tabuleiros]`, padrão 20.000 | sementes 7 (regra A) e 8 (regras B e C) | importa `simulacao_3bv.py`, que deve estar na mesma pasta |
| `teste_sessao_navegador.py` | nenhum | porta 4199; sessão L03-07, ordem HQ, configuração C02, tempo-limite de 1 min | inicia o próprio servidor; grava 10 capturas de tela e os CSV `sessoes`, `partidas` e `eventos` em `testes/saida_navegador/` |
| `conferir_partidas.py` | `[partidas.csv eventos.csv]`; sem argumentos, usa os de `testes/saida_navegador/` | — | lê os dois CSV; importa `conferir_3bv.py` (mesma pasta) |
| `gerar_dados_3bv.py` | `[quantidade_de_tabuleiros]`, padrão 50.000 | semente 20261203 | grava `simulacao_tabuleiros.csv` e `simulacao_resumo.csv` em `testes/dados_3bv/` |
| `gerar_tabuleiros_estudo.mjs` | nenhum | configurações C01 a C04 de `study.mjs` | grava `tabuleiros_estudo.csv` em `testes/dados_3bv/` |
| `resolubilidade_tabuleiros_estudo.py` | nenhum | — | lê `testes/dados_3bv/tabuleiros_estudo.csv` (execute `gerar_tabuleiros_estudo.mjs` antes); grava `resolubilidade_estudo.csv` na mesma pasta |

- Os resultados de referência só se repetem com as quantidades padrão. Com outra quantidade, os números mudam um pouco.
- Os números também dependem da sequência pseudoaleatória do NumPy, que pode mudar entre versões da biblioteca.
- `teste_sessao_navegador.py` precisa da porta 4199 livre. Não é preciso abrir o jogo antes.
- Os testes (`teste_3bv.mjs`, `conferir_3bv.py`, `teste_sessao_navegador.py` e `conferir_partidas.py`) terminam com código de saída 1 quando falham.

## Ordem sugerida

Os comandos abaixo partem da pasta do jogo. No Windows, use `python` (ou `py`) no lugar de `python3`.

```bash
node testes/teste_3bv.mjs
node testes/teste_motor.mjs
python3 testes/conferir_3bv.py               # usa o arquivo gravado por teste_3bv.mjs
python3 testes/conferir_solucionador.py      # idem
python3 testes/simulacao_3bv.py              # cerca de 40 s; ex. com 5.000 tabuleiros: python3 testes/simulacao_3bv.py 5000
python3 testes/simulacao_resolubilidade.py   # ex. com 2.000 tabuleiros: python3 testes/simulacao_resolubilidade.py 2000
python3 testes/teste_sessao_navegador.py     # opcional
python3 testes/conferir_partidas.py          # usa os CSV gravados pelo comando anterior
```

Para instalar o Playwright: `pip install playwright` e, depois, `python3 -m playwright install chromium`.

## Executar todos os testes de uma vez

O script `executar_testes.sh` (requer Bash) roda as oito etapas na ordem acima, de qualquer pasta, e mostra um resumo no final. Uma etapa que falha não interrompe as seguintes.

```bash
testes/executar_testes.sh                     # tudo, com as quantidades padrão (cerca de 1 min)
testes/executar_testes.sh --sem-navegador     # sem o teste de navegador e sem conferir_partidas.py
testes/executar_testes.sh --tabuleiros 2000   # simulações mais rápidas, sem reproduzir os números de referência
```

O teste de navegador é ignorado automaticamente quando o Playwright não está instalado. O script termina com código 0 quando nenhuma etapa falha e com código 1 quando alguma falha.

## Resultados de referência

Execução de referência da versão 0.5.0 com Node.js 22.23.5, Python 3.13.18, NumPy 2.5.3 e Playwright 1.63.0 (o registro completo está em `dados_3bv/relatorio_testes_v0.5.0.txt`).

- `teste_3bv.mjs`: 6 testes aprovados.
- `teste_motor.mjs`: 8.100 casos de sorteio e abertura, nenhuma falha; 1,21 sorteio por tabuleiro, em média (máximo de 7).
- `conferir_3bv.py`: 3.000 tabuleiros comparados, nenhuma divergência.
- `conferir_solucionador.py`: 3.000 tabuleiros comparados (2.224 resolúveis sem chute), nenhuma divergência.
- `simulacao_3bv.py` (semente 20261203, 50.000 tabuleiros por grade): 3BV médio de 14,87 na grade quadrada e de 10,17 na hexagonal; mediana das células abertas pela primeira revelação de 39 e 46; 1,23 e 1,18 sorteio por tabuleiro, em média (máximo de 8).
- `simulacao_resolubilidade.py` (20.000 tabuleiros por regra e grade): vencíveis sem chute, na grade quadrada e na hexagonal, 32,3% e 42,2% com a regra A (versão 0.4.0), 82,0% e 85,2% com a regra B e 100% com a regra C (versão 0.5.0).
- `teste_sessao_navegador.py`: nenhum erro de console.
- `conferir_partidas.py` (saída do teste de navegador): 2 partidas conferidas, nenhum problema.
- `gerar_tabuleiros_estudo.mjs`: 648 tabuleiros; média do 3BV de 15,53 (quadrada) e 10,79 (hexagonal); de 40 a 46 disposições distintas de minas por configuração e grade.
- `resolubilidade_tabuleiros_estudo.py`: 100% dos 648 tabuleiros vencíveis sem chute.

## Dados para a análise

Os geradores não fazem parte de `executar_testes.sh`, porque produzem dados, e não testes. Eles gravam os arquivos em `testes/dados_3bv/`, no formato das exportações do aplicativo (separador `;`, decimal com vírgula, UTF-8 com BOM) e com os mesmos nomes de colunas, quando há correspondência.

```bash
python3 testes/gerar_dados_3bv.py            # cerca de 1 min
node testes/gerar_tabuleiros_estudo.mjs
python3 testes/resolubilidade_tabuleiros_estudo.py   # usa o arquivo gravado pelo comando anterior
```

- **`simulacao_tabuleiros.csv`** (100.000 linhas: 50.000 tabuleiros em cada grade): `tabuleiro`, `grade`, `primeira_celula`, `posicoes_minas`, `tentativas_sorteio`, `bbbv`, `aberturas`, `numeros_isolados`, `primeira_revelacao_zero` (1 ou 0) e `abertas_primeira_revelacao`. Na versão 0.5.0, cada grade tem os seus próprios tabuleiros, pois a zona protegida e a resolubilidade dependem da grade.
- **`simulacao_resumo.csv`** (uma linha por grade): média, desvio-padrão amostral, mediana, P10 e P90 do 3BV; médias de aberturas e de números isolados; percentual de primeira revelação em zero; mediana e média das células abertas pela primeira revelação. Inclui a média e o máximo de sorteios por tabuleiro. São os números citados no TCC (3BV médio de 14,87 e 10,17).
- **`tabuleiros_estudo.csv`** (648 linhas): `configuracao`, `grade`, `semente`, `tentativas_sorteio` e as mesmas colunas acima, para cada célula inicial possível. Como as minas são sorteadas depois da primeira revelação, a célula escolhida pelo participante define o tabuleiro. A coluna `bbbv` de cada partida exportada deve coincidir com a linha de mesma configuração, grade e primeira célula.
- **`resolubilidade_estudo.csv`** (648 linhas): `configuracao`, `grade`, `primeira_celula` e `vencivel_sem_chute` (1 ou 0), conferido de forma independente em Python; na versão 0.5.0, todos os valores são 1.

As medidas de cada partida jogada (brutas e normalizadas pelo 3BV) vêm do CSV `partidas` exportado pelo aplicativo. Antes da análise, confira os arquivos exportados com:

```bash
python3 testes/conferir_partidas.py campo-minado-coleta-partidas.csv campo-minado-coleta-eventos.csv
```

## Definições usadas

- **3BV:** número mínimo de cliques de revelação para vencer sem bandeiras. Cada abertura (região conexa de células seguras com zero minas vizinhas) vale 1, e cada célula numerada que não faz fronteira com uma abertura também vale 1.
- **Vizinhança hexagonal:** as linhas de índice ímpar, contando de zero, são deslocadas para a direita. É a mesma regra de `neighbors()` em `game.mjs`.
