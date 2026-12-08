"""Conferência independente do solucionador de deduções locais do aplicativo (solvableByDeduction, em game.mjs).

Lê testes/tabuleiros_js.json (gerado por `node testes/teste_3bv.mjs`), em que cada tabuleiro traz uma primeira
célula e o resultado do solucionador do aplicativo, e refaz a resolução com a função jogar() de simulacao_3bv.py,
escrita de forma independente. Informa os tabuleiros em que os dois resultados divergem.

Uso (na pasta do aplicativo):  python3 testes/conferir_solucionador.py
Requer: Python 3 e NumPy (importado por simulacao_3bv.py).
"""
import json
import pathlib
import sys
from simulacao_3bv import N, VIZ, jogar


def main():
    arquivo = pathlib.Path(__file__).with_name('tabuleiros_js.json')
    if not arquivo.exists():
        sys.exit('Execute antes: node testes/teste_3bv.mjs')
    tabuleiros = json.loads(arquivo.read_text())
    divergentes = []
    resoluveis = 0
    for t in tabuleiros:
        eh_mina = [False] * N
        for m in t['mines']:
            eh_mina[m] = True
        python = jogar(VIZ[t['grid']], eh_mina, t['first'])
        resoluveis += python
        if python != t['solvable']:
            divergentes.append((t, python))
    print(f'Tabuleiros comparados: {len(tabuleiros)} (resolúveis sem chute: {resoluveis}) | '
          f'divergências: {len(divergentes)}')
    for t, python in divergentes[:10]:
        print('  ', t['grid'], t['mines'], 'primeira:', t['first'], 'aplicativo:', t['solvable'], 'Python:', python)
    sys.exit(1 if divergentes else 0)


if __name__ == '__main__':
    main()
