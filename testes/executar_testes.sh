#!/usr/bin/env bash
# Executa todos os testes do Campo Minado em sequência, na ordem sugerida em testes/README.md, e mostra um
# resumo no final. Uma etapa que falha não interrompe as seguintes.
#
# Uso (de qualquer pasta):  testes/executar_testes.sh [--sem-navegador] [--tabuleiros N]
#   --sem-navegador   não executa teste_sessao_navegador.py nem conferir_partidas.py, que usa a saída dele
#   --tabuleiros N    quantidade de tabuleiros das duas simulações (padrão: 50.000 e 20.000). Com outro
#                     valor, os números não coincidem com os resultados de referência do README.
#
# O teste de navegador é ignorado quando o Playwright não está instalado, pois é opcional.
# Código de saída: 0 quando nenhuma etapa falha; 1 quando alguma falha; 2 para opção inválida.

ajuda() {
  echo "Uso: testes/executar_testes.sh [--sem-navegador] [--tabuleiros N]"
}

NAVEGADOR=1
TABULEIROS=""
while [ $# -gt 0 ]; do
  case "$1" in
    --sem-navegador) NAVEGADOR=0 ;;
    --tabuleiros)
      TABULEIROS="${2:-}"
      shift
      if ! [[ "$TABULEIROS" =~ ^[1-9][0-9]*$ ]]; then
        echo "--tabuleiros precisa de um número inteiro positivo."
        exit 2
      fi
      ;;
    -h|--ajuda) ajuda; exit 0 ;;
    *) echo "Opção desconhecida: $1"; ajuda; exit 2 ;;
  esac
  shift
done

# Os comandos partem da pasta do jogo, como no README, mesmo que o script seja chamado de outro lugar.
PASTA_JOGO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PASTA_JOGO" || exit 1

if ! command -v node >/dev/null 2>&1; then
  echo "O Node.js não foi encontrado neste terminal. Instale-o pelo site https://nodejs.org/."
  exit 1
fi
# No Windows (Git Bash), o Python costuma se chamar apenas "python".
if command -v python3 >/dev/null 2>&1; then
  PYTHON=python3
elif command -v python >/dev/null 2>&1; then
  PYTHON=python
else
  echo "O Python 3 não foi encontrado neste terminal. Instale-o pelo site https://www.python.org/."
  exit 1
fi

if [ -n "$TABULEIROS" ]; then
  echo "Aviso: com --tabuleiros $TABULEIROS, as simulações não reproduzem os resultados de referência do README."
fi

# Resultado de cada etapa, na ordem de execução: nome, situação, observação e duração em segundos.
NOMES=()
SITUACOES=()
NOTAS=()
TEMPOS=()

registrar() {
  NOMES+=("$1")
  SITUACOES+=("$2")
  NOTAS+=("$3")
  TEMPOS+=("$4")
}

# Executa uma etapa (nome seguido do comando) e registra se ela terminou com sucesso.
executar() {
  local nome="$1"
  shift
  local inicio=$SECONDS
  echo
  echo "==> $nome"
  if "$@"; then
    registrar "$nome" "aprovado" "" "$((SECONDS - inicio)) s"
  else
    registrar "$nome" "FALHOU" "" "$((SECONDS - inicio)) s"
  fi
}

executar "teste_3bv.mjs" node testes/teste_3bv.mjs
executar "teste_motor.mjs" node testes/teste_motor.mjs
# Usa o tabuleiros_js.json gravado pela etapa anterior.
executar "conferir_3bv.py" "$PYTHON" testes/conferir_3bv.py
# Também usa o tabuleiros_js.json: compara o solucionador do aplicativo com o de simulacao_3bv.py.
executar "conferir_solucionador.py" "$PYTHON" testes/conferir_solucionador.py
executar "simulacao_3bv.py" "$PYTHON" testes/simulacao_3bv.py ${TABULEIROS:+"$TABULEIROS"}
executar "simulacao_resolubilidade.py" "$PYTHON" testes/simulacao_resolubilidade.py ${TABULEIROS:+"$TABULEIROS"}
if [ "$NAVEGADOR" -eq 0 ]; then
  registrar "teste_sessao_navegador.py" "ignorado" " (opção --sem-navegador)" "-"
elif ! "$PYTHON" -c 'import playwright' >/dev/null 2>&1; then
  registrar "teste_sessao_navegador.py" "ignorado" " (Playwright não instalado; veja testes/README.md)" "-"
else
  executar "teste_sessao_navegador.py" "$PYTHON" testes/teste_sessao_navegador.py
fi
# conferir_partidas.py usa os CSV gravados pelo teste de navegador; sem eles atualizados, não há o que conferir.
if [ "${SITUACOES[${#SITUACOES[@]}-1]}" = "aprovado" ]; then
  executar "conferir_partidas.py" "$PYTHON" testes/conferir_partidas.py
else
  registrar "conferir_partidas.py" "ignorado" " (depende de teste_sessao_navegador.py)" "-"
fi

echo
echo "Resumo:"
falhas=0
for i in "${!NOMES[@]}"; do
  printf '  %-9s %6s  %s%s\n' "${SITUACOES[$i]}" "${TEMPOS[$i]}" "${NOMES[$i]}" "${NOTAS[$i]}"
  if [ "${SITUACOES[$i]}" = "FALHOU" ]; then
    falhas=$((falhas + 1))
  fi
done

if [ "$falhas" -eq 0 ]; then
  echo "Nenhuma etapa falhou."
  exit 0
fi
echo "$falhas etapa(s) falharam."
exit 1
