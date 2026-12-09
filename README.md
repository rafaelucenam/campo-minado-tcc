# Campo Minado para participação independente

Versão atual **0.7.0**. O aplicativo compara o desempenho inicial e a experiência percebida em duas grades com 81 células e 10 minas cada.

## Abrir o aplicativo

No Windows, execute **Abrir_Campo_Minado.cmd** e abra http://127.0.0.1:4173/ no navegador. Mantenha o servidor aberto. Linux e macOS usam **Abrir_Campo_Minado.sh**. Também é possível executar `node server.mjs` ou escolher outra porta, como `node server.mjs 4180`.

## Participação independente

A pessoa escolhe um apelido obrigatório de 2 a 24 caracteres, confirma a maioridade e o consentimento e responde ao formulário inicial. Letras latinas, números, espaços, hífen e sublinhado são aceitos. O sistema gera o código da sessão e atribui automaticamente a ordem e a configuração, buscando equilíbrio por experiência prévia no histórico deste navegador. As novas sessões usam o modo Piloto e dez minutos por rodada.

O botão de avançar só fica disponível quando todos os campos obrigatórios visíveis estão respondidos. As perguntas sobre frequência e vitórias aparecem apenas para quem já jogou Campo Minado. A interface usa janelas e botões inspirados no Windows antigo, com cores vaporwave. A mesma aparência é usada nas duas grades para não acrescentar uma diferença visual à comparação.

O tutorial explica o processo e as pistas e inclui exemplos interativos de revelação e bandeira. A pessoa confere sua compreensão antes de iniciar. Se errar, recebe explicações e pode repetir a verificação ou rever o tutorial. Todas as tentativas são registradas. Cada rodada é seguida pelo resultado e pela avaliação. A comparação final encerra a sessão. A ajuda permite desistir da participação ou registrar um problema técnico.

## Relatório único em PDF

Ao terminar, a pessoa pode selecionar **Baixar meu PDF (opcional)**. Um único arquivo reúne a identificação pelo apelido, o objetivo da pesquisa, as métricas coletadas, os resultados das duas rodadas, as respostas iniciais, as tentativas de compreensão e a comparação final. Nenhuma outra sessão é incluída. Baixar não é necessário para registrar os dados: o painel dev também permite gerar o PDF depois.

O nome usa o apelido, a data e o horário do download em Brasília. Exemplo: **Pixel_2026-12-09_14-35-08.pdf**. Acentos e espaços do apelido são normalizados apenas para formar o nome do arquivo. O PDF é gerado no navegador e funciona offline.

## Geração e desempenho

A primeira célula e suas vizinhas são protegidas. O sistema só aceita um tabuleiro aprovado pelo solucionador de deduções locais. Se mil tentativas não forem suficientes, a abertura falha sem iniciar o relógio nem registrar uma partida inválida, e a pessoa recebe uma mensagem para tentar outra célula.

O sistema registra desfecho, duração, proporção de células seguras abertas, 3BV, 3BV resolvido, 3BV/s, IOE e ações. As avaliações usam facilidade SEQ de 1 a 7 e esforço mental de 1 a 9. O percentual de células abertas inclui a abertura automática e deve ser interpretado junto com as demais medidas.

## Gravação automática e área dev

Execute o servidor Node atualizado. Cada alteração de uma participação da versão 0.7.0 é salva no navegador e enviada ao servidor da própria plataforma. O servidor mantém os registros em **data/sessions.json**, com gravação atômica e controle de revisão. Não é necessário baixar ou enviar arquivos manualmente. O rodapé informa se o envio foi confirmado ou ainda está pendente. Se houver falha, as cópias locais são reenviadas após uma nova ação, ao recuperar a conexão ou ao recarregar a página.

Na tela inicial, clique **seis vezes no ícone** da plataforma, sem intervalos maiores que quatro segundos. Informe a senha **campominado**. O painel verde apresenta apelido, data, estado, progresso em 3BV e um botão para gerar o PDF individual. O acesso ao painel não interrompe uma participação em andamento: é necessário concluí-la ou encerrá-la antes.

O botão **Abrir playground** abre a interface espelho em verde. Os testes usam códigos DEV, modo Simulação e armazenamento **campo-minado-dev-v1**. Eles não entram na coleta do servidor nem no histórico de balanceamento dos participantes. **Sair do dev** volta à interface normal.

A senha é verificada no servidor, e o login usa cookie HttpOnly com duração de oito horas. Para substituir a senha padrão, defina a variável de ambiente **CAMPO_MINADO_DEV_PASSWORD** antes de iniciar o servidor. O easter egg apenas esconde a entrada; a autenticação protege a consulta. O servidor atual aceita somente conexões locais.

**O que é centralizado agora:** todos os navegadores que usam esta mesma instância do servidor. Cada computador com uma cópia independente terá sua própria base. Uma hospedagem com backend, configuração de acesso remoto, HTTPS e backup será necessária para reunir participantes em outros dispositivos. O GitHub Pages sozinho não executa essa API. O balanceamento de ordem/configuração ainda usa o histórico do navegador, mesmo com os resultados reunidos no painel.

Faça cópia de segurança da pasta **data/** com o servidor parado. Ela contém os registros da pesquisa e é excluída pelo **.gitignore**. Nunca envie essa pasta ao GitHub. O PDF é gerado sob demanda a partir dos dados; não são armazenadas cópias redundantes de cada PDF.

## Compatibilidade

Os dados continuam no armazenamento local, na chave **campo-minado-tcc-v2**. A estrutura das versões 0.4.0 e 0.5.0 continua legível. Os registros da 0.3.0 ficam preservados na chave anterior. As versões anteriores não são enviadas retroativamente ao servidor; quando disponíveis neste navegador, aparecem no painel autenticado.

A função `exportData` continua disponível em **study.mjs** para análise técnica. A interface do participante oferece o PDF individual. A nova coluna `tentativas_compreensao_json` preserva o histórico da verificação.

## Testes

Os testes do motor e de 3BV continuam em **testes/**. O roteiro de navegador foi adaptado para a entrada independente, a revisão de compreensão e o PDF. Ele usa a API interna para produzir os CSV de conferência técnica.

O teste **testes/teste_dados.mjs** verifica persistência, revisões, autenticação, logout, origem e rejeição de registros do playground. Execute `node --test testes/teste_dados.mjs`.

## Mudanças da 0.7.0

- Interface neo-retrô, alinhamento dos campos e instruções mais curtas.
- Avanço condicionado às respostas obrigatórias e aviso explícito de início no primeiro clique.
- Gravação automática no servidor local, painel protegido e PDF opcional.
- Playground verde separado da coleta real.
- Mantidos o motor do professor, a proteção da primeira abertura, o solucionador por dedução, os formulários e as métricas.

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
