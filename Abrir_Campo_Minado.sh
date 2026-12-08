#!/usr/bin/env bash
# Inicia o servidor local do Campo Minado. É o equivalente, para Linux e macOS, de Abrir_Campo_Minado.cmd.
# Uso (em um terminal):  ./Abrir_Campo_Minado.sh [porta]     (porta padrão: 4173)

# Pasta deste script, para que ele funcione mesmo quando chamado a partir de outro diretório.
PASTA="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PORTA="${1:-4173}"

# Equivalente ao "pause" do Windows: só espera o Enter quando há um terminal para ler a tecla.
pausar() {
  if [ -t 0 ]; then
    read -r -p "Pressione Enter para fechar..."
  fi
}

if ! command -v node >/dev/null 2>&1; then
  echo "O Node.js não foi encontrado neste terminal."
  echo "Instale o Node.js pelo site https://nodejs.org/ e execute este arquivo novamente."
  pausar
  exit 1
fi

echo "Assim que aparecer \"Campo Minado em\", abra http://127.0.0.1:${PORTA}/ no navegador."
echo "Mantenha este terminal aberto enquanto estiver usando o aplicativo (Ctrl+C encerra)."
node "$PASTA/server.mjs" "$PORTA"
status=$?
# Em caso de erro (por exemplo, porta já em uso), mantém a mensagem visível antes de sair.
if [ "$status" -ne 0 ]; then
  pausar
fi
exit "$status"
