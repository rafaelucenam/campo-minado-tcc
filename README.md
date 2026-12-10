# Campo Minado para participação independente

Versão atual **0.13.1**. O aplicativo compara o desempenho inicial e a experiência percebida em duas grades com 81 células e 10 minas cada. A coleta online reúne os registros automaticamente, sem exigir download ou envio de PDF.

O tema atual combina vaporwave e detalhes retrô com janelas angulares, cantos discretos, relevo e barras de título em degradê. O experimento usa um ambiente de **dia**, em rosa, lavanda e azul, com ciano e magenta mais presentes nas molduras e ações; a área dev e seu playground usam **noite**, em índigo, violeta e ciano. Os temas identificam os ambientes e não mudam conforme o relógio. O relevo das células, o ícone e o relógio monoespaçado remetem ao Campo Minado clássico. A mesma aparência diurna é usada nas duas grades da pesquisa.

A janela com a colagem lateral foi retirada. A cenografia vetorial original integra uma coluna clássica, palmeiras, um portal com planeta suspenso, formas geométricas, ondas e piso em perspectiva. A estátua foi retirada; cubo e lua foram redesenhados com contornos nítidos. A referência é a atmosfera visual de MACINTOSH PLUS, sem reutilizar sua capa ou imagens de terceiros. Os elementos ficam nas bordas; textos e tabuleiros continuam nítidos, sem filtros.

A interface voltou a ser centralizada. Uma cenografia vetorial original com colunas clássicas, palmeiras, ondas, planeta e janelas geométricas ocupa as bordas do fundo. O painel dev foi organizado em resumo, relatórios, simulação, participações e lixeira. As ações de remoção ficam separadas das opções de guardar resultados.

## Abrir o aplicativo

Para a aplicação online, compartilhe o link publicado da plataforma. O participante não precisa instalar programas ou entrar numa conta.

**Link de participação:** https://campo-minado-tcc-rafael.determinedhawk5.chatgpt.site

Para desenvolvimento local, use Node.js 24 ou superior. No Windows, execute **Abrir_Campo_Minado.cmd** e abra http://127.0.0.1:4173/ no navegador. Mantenha o servidor aberto. Linux e macOS usam **Abrir_Campo_Minado.sh**. Também é possível executar `node server.mjs` ou escolher outra porta, como `node server.mjs 4180`. Uma instância local possui base independente da hospedagem.

## Participação independente

A pessoa escolhe um apelido obrigatório de 2 a 24 caracteres, confirma a maioridade e o consentimento e responde ao formulário inicial. Letras latinas, números, espaços, hífen e sublinhado são aceitos. O servidor gera a atribuição de ordem e configuração usando todas as participações daquela base, incluindo as incompletas. Há equilíbrio de ordem por experiência prévia e de configuração por ordem. A reserva é atômica, inclusive para acessos simultâneos, e usa C01, C02, C03 e C04, conforme o código recebido do professor. As novas sessões continuam identificadas como Piloto, com dez minutos por rodada; a coleta principal ainda precisa ser fixada no protocolo.

O botão de avançar só fica disponível quando todos os campos obrigatórios visíveis estão respondidos. As perguntas sobre frequência e vitórias aparecem apenas para quem já jogou Campo Minado. A interface usa janelas e botões inspirados no Windows antigo, com cores vaporwave. A mesma aparência é usada nas duas grades para não acrescentar uma diferença visual à comparação.

O tutorial explica o processo e as pistas e inclui exemplos interativos de revelação e bandeira. A pessoa confere sua compreensão antes de iniciar. Se errar, recebe explicações e pode repetir a verificação ou rever o tutorial. Todas as tentativas são registradas. Cada rodada é seguida pelo resultado e pela avaliação. A comparação final encerra a sessão. A ajuda permite desistir da participação ou registrar um problema técnico.

A primeira tela explica Hexcells ao lado da pergunta e oferece um glossário para grade, célula, nonogramas e os exemplos de jogos. O painel explica PDF, ZIP, cópia de dados e 3BV. As perguntas e os valores de resposta foram preservados; foram acrescentados textos de apoio. Referências de conferência: [Hexcells — Thinky Games](https://thinkygames.com/games/hexcells/) e [nonogramas — Mathateca](https://mathateca.nz/gallery/Nonograms.pdf).

O treino agora oferece uma grade jogável de 5 × 5 com três minas, alternando entre quadrados e hexágonos. Há abertura de regiões, pistas reais de vizinhança, bandeiras por botão/tecla F/botão direito, vitória, derrota e reinício. A primeira abertura é protegida. Esse tabuleiro reduzido é apenas didático: nenhuma ação ou métrica de treino é salva, e as sementes das partidas não são utilizadas nele.

A estética atual combina rosa, lavanda e azul no experimento diurno com índigo, violeta e ciano no dev noturno. Molduras, ícone, relógio e relevo das células preservam referências ao Campo Minado clássico. A cenografia vetorial e o plano em perspectiva acompanham a janela angular. As mesmas cores e estados de células são usados nas duas grades da pesquisa.

## Relatório único em PDF

Ao terminar, a pessoa pode selecionar **Baixar meu PDF (opcional)**. Um único arquivo reúne a identificação pelo apelido, o objetivo da pesquisa, as métricas coletadas, os resultados das duas rodadas, as respostas iniciais, as tentativas de compreensão e a comparação final. Nenhuma outra sessão é incluída. Baixar não é necessário para registrar os dados: o painel dev também permite gerar o PDF depois.

O nome usa o apelido, a data e o horário do download em Brasília. Exemplo: **Pixel_2026-12-09_14-35-08.pdf**. Acentos e espaços do apelido são normalizados apenas para formar o nome do arquivo. O PDF é gerado no navegador e funciona offline.

No painel dev, **Baixar todos os PDFs** gera um único **ZIP**, com um PDF individual para cada participação da lista ativa. Inclui os registros concluídos, incompletos e em andamento, identificados como tal. A lixeira fica de fora. O lote usa o horário de geração em Brasília e acrescenta sequência e código aos nomes para impedir colisões entre apelidos repetidos. O campo Arquivo dentro de cada PDF corresponde ao nome no ZIP. O botão fica indisponível quando não há registros, e mostra o progresso durante a preparação. A geração usa os registros já carregados; selecione **Atualizar registros** antes se quiser buscar novas participações.

## Geração e desempenho

A primeira célula e suas vizinhas são protegidas. O sistema só aceita um tabuleiro aprovado pelo solucionador de deduções locais. Se mil tentativas não forem suficientes, a abertura falha sem iniciar o relógio nem registrar uma partida inválida, e a pessoa recebe uma mensagem para tentar outra célula.

O sistema registra desfecho, duração, proporção de células seguras abertas, 3BV, 3BV resolvido, 3BV/s, IOE e ações. As avaliações usam facilidade SEQ de 1 a 7 e esforço mental de 1 a 9. O percentual de células abertas inclui a abertura automática e deve ser interpretado junto com as demais medidas.

## Gravação automática e área dev

A hospedagem usa Cloudflare Workers e uma base persistente D1 provisionada pelo Sites. Localmente, o servidor Node usa **data/sessions.sqlite**. Cada participação da versão 0.8.0 começa com uma reserva no servidor; por isso é necessário estar conectado para iniciar. Depois, cada alteração fica no navegador e é enviada automaticamente, com revisão para impedir que uma cópia antiga substitua dados novos.

Não é necessário baixar ou enviar arquivos. O rodapé informa se o envio foi confirmado ou está pendente. Se houver falha, o navegador tenta novamente, com intervalo máximo de um minuto, e também ao recuperar a conexão ou recarregar a página. Mantenha a página aberta até a confirmação de envio ao encerrar. As credenciais de escrita de cada participação são aleatórias, guardadas separadamente dos dados acadêmicos e não integram PDFs ou backups. Uma participação não autoriza consultar ou sobrescrever as demais.

Na tela inicial, clique **seis vezes no ícone** da plataforma, sem intervalos maiores que quatro segundos. Informe a senha **campominado**. O painel noturno apresenta apelido, data, estado, progresso em 3BV, PDF individual e download de todos os PDFs em ZIP. O acesso ao painel não interrompe uma participação em andamento: é necessário concluí-la ou encerrá-la antes.

O botão **Abrir simulação** abre a interface espelho no tema noturno. Os testes usam códigos DEV, modo Simulação e armazenamento **campo-minado-dev-v1**. Eles não entram na coleta do servidor nem no histórico de balanceamento dos participantes. **Sair do dev** volta à interface diurna.

A senha é verificada no servidor, e o login usa cookie HttpOnly com duração de oito horas e Secure na hospedagem HTTPS. Na versão online, o responsável também precisa entrar com a conta ChatGPT configurada no segredo **ADMIN_EMAIL**. Se necessário, a tela oferece o link de entrada; depois, repita os seis cliques e informe **campominado**. Participantes não precisam dessa conta. A autenticação de conta é fornecida pelo Sites. O easter egg apenas esconde a entrada.

**O que é centralizado:** todos os computadores que abrem o mesmo site publicado compartilham a base e o balanceamento. Cópias locais independentes continuam com bases próprias. O GitHub Pages sozinho não executa esta API.

No painel, use **Baixar cópia dos dados** para guardar uma cópia JSON das participações. O PDF individual é gerado sob demanda a partir dos dados. Localmente, também é possível copiar a pasta **data/** com o servidor parado. Essa pasta é excluída pelo **.gitignore** e nunca deve ir ao GitHub.

### Remover registros

Cada linha tem **Remover**, e o painel oferece **Remover todos**. A confirmação mostra o apelido/código ou a quantidade. A opção coletiva abrange os registros exibidos no momento da confirmação; novos registros recebidos depois não são afetados. A remoção é recuperável: os registros vão para **Lixeira**, deixam a listagem ativa, o backup padrão e o balanceamento, e podem ser restaurados individualmente.

As marcações de remoção ficam na base. Um reenvio pendente de outro computador recebe HTTP 410 e não recria o registro. A remoção não apaga PDFs, backups já baixados ou todas as cópias locais de outros computadores. Ações administrativas exigem a mesma autenticação do painel e a origem da plataforma. Nenhum registro foi removido da hospedagem para testar essa funcionalidade: os testes de remoção usam base temporária ou dados sintéticos locais.

### Limpar a lixeira definitivamente

Dentro de **Lixeira**, **Limpar lixeira** abre uma confirmação com a quantidade de participações. É necessário digitar **LIMPAR** e escolher **Apagar definitivamente**. A limpeza abrange os registros daquela lista; registros ativos ou que chegarem depois não são incluídos.

A limpeza apaga da base ativa o documento da sessão, o perfil, as respostas, as jogadas e as informações de alocação. Ela não permite restauração. Para impedir a recriação por reenvios, resta apenas uma marca técnica com código aleatório, hash da credencial e data da remoção, sem apelido ou conteúdo da participação. O navegador administrativo atualizado também remove suas cópias locais e credenciais. Outros navegadores atualizados fazem essa limpeza quando recebem a indicação do servidor. PDFs e cópias já baixados, navegadores antigos ou desconectados e cópias de segurança externas não são apagados remotamente.

A ação é diferente de **Remover**, que apenas envia à lixeira e permite restauração. Os testes definitivos usam bases temporárias; a conferência do diálogo no navegador foi cancelada sem executar a limpeza.

### Independência da hospedagem

O site e a base publicada funcionam sem o computador do pesquisador ligado e sem manter este chat aberto. A disponibilidade continua sujeita ao serviço de hospedagem. O participante precisa de internet para iniciar e para confirmar a sincronização; cópias pendentes permanecem no seu navegador.

## Publicação e manutenção

O código-fonte é mantido no GitHub. A hospedagem Sites usa a identidade declarada em **.openai/hosting.json**, o binding D1 **DB** e as migrações de **drizzle/**. O comando `npm ci` seguido de `npm run build` produz o Worker em **dist/server/index.js**. Não basta alterar o GitHub para atualizar a publicação: é necessário publicar uma versão pelo fluxo do Sites. Os segredos **ADMIN_EMAIL** e **CAMPO_MINADO_DEV_PASSWORD** são configurados na hospedagem, fora do repositório.

Antes de aplicar uma atualização durante uma coleta, espere terminar as participações em andamento e registre a versão usada. O motor do professor e as quatro configurações são preservados na 0.8.0.

## Compatibilidade

Os dados continuam no armazenamento local, na chave **campo-minado-tcc-v2**. A estrutura das versões 0.4.0 e 0.5.0 continua legível. Os registros da 0.3.0 ficam preservados na chave anterior. As versões anteriores não são enviadas retroativamente à nova base; quando disponíveis neste navegador, aparecem no painel autenticado. O antigo **data/sessions.json**, da 0.7.0, permanece preservado, sem migração automática. Testes e pilotos locais não são importados automaticamente para a hospedagem.

A função `exportData` continua disponível em **study.mjs** para análise técnica. A interface do participante oferece o PDF individual. A nova coluna `tentativas_compreensao_json` preserva o histórico da verificação.

## Testes

Os testes do motor e de 3BV continuam em **testes/**. O roteiro de navegador foi adaptado para a entrada independente, a revisão de compreensão e o PDF. Ele usa a API interna para produzir os CSV de conferência técnica.

O teste **testes/teste_dados.mjs** verifica persistência, revisões, autenticação, logout, origem e rejeição de registros do playground. Execute `node --test testes/teste_dados.mjs`.

O teste **testes/teste_central.mjs** cobre a API da 0.8.0, incluindo 32 inícios simultâneos simulando navegadores independentes, equilíbrio de C01–C04, repetição idempotente, credenciais por sessão, alterações inválidas, revisão antiga, conta administrativa, logout e persistência após reabrir a base. Execute `npm run test:central`. Ambos usam pastas temporárias isoladas.

A partir da 0.9.0, esse teste também verifica remoção individual/coletiva, restauração, persistência da lixeira, rejeição de reenvio e preservação de novos registros. **testes/teste_treino.mjs** verifica primeira abertura, pistas, bandeiras, vitória e derrota nas duas grades do treino. Execute `node --test testes/teste_central.mjs testes/teste_treino.mjs`.

**testes/teste_pdf_lote.mjs** confere o ZIP, os PDFs, nomes únicos, progresso, CRC e diretório central. Execute `node --test testes/teste_pdf_lote.mjs`.

Na 0.11.0, `teste_central.mjs` também cobre a limpeza definitiva, confirmação, autorização, preservação de registros ativos, bloqueio de restauração/reenvio e persistência. `teste_limpeza_local.mjs` verifica a remoção de respostas e credenciais no navegador simulado, preservando outros registros e impedindo novo envio.

## Mudanças da 0.13.0 e 0.13.1

- Uma única moldura envolve título, navegação, conteúdo e rodapé, com a mesma largura máxima de 820 px nos dois ambientes.
- Superfícies opacas e bordas consistentes, sem sombras independentes desconectando as partes da janela.
- Estátua retirada; cubo facetado e lua vetorial nítidos, preservando o cenário vaporwave.
- No playground, formulários opcionais, compreensão sem bloqueio e botão para pular cada rodada. Respostas em branco não são substituídas por acertos ou notas inventadas, e os dados continuam separados da pesquisa.
- O fluxo de participantes e a autenticação administrativa preservam suas exigências.
## Mudanças da 0.11.0

- Interface centralizada e fundo mais rico, preservando dia/noite.
- Textos de apoio para termos pouco familiares, sem alterar perguntas ou respostas.
- Painel reorganizado por finalidade, com resumo e ações destrutivas separadas.
- Limpeza definitiva da lixeira, com confirmação digitada e proteção contra reenvios.

## Mudanças da 0.10.0

- Experimento diurno e dev/playground noturnos, com visual retrô e acabamento contemporâneo.
- Download de todos os PDFs da lista ativa em um único ZIP.
- Nomes únicos no lote, sem sobrescrever apelidos repetidos.
- Preservados o procedimento, o motor, C01–C04, as métricas e os registros existentes.

## Mudanças da 0.9.0

- Treino jogável nas duas grades, isolado das métricas do estudo.
- Paleta e elementos visuais inspirados nas referências vaporwave.
- Remoção individual e coletiva com confirmação, lixeira e restauração.
- Proteção contra reaparecimento de registros por sincronização pendente.
- Migração adicional da base, preservando as participações e as migrações anteriores.

## Mudanças da 0.8.0

- Backend pronto para hospedagem HTTPS com base persistente D1.
- Distribuição central e atômica de ordem/configuração entre computadores.
- Credencial de escrita por participação, com preservação de revisões.
- Painel online restrito à conta do responsável, além da senha.
- Backup administrativo e PDF opcional; playground separado.
- C01–C04 mantidas conforme o professor, sem mudança no motor.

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
