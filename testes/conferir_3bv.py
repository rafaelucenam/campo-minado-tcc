"""Conferência independente do 3BV calculado pelo aplicativo.

Lê testes/tabuleiros_js.json (gerado por `node testes/teste_3bv.mjs`), recalcula o 3BV e o número
de aberturas com uma implementação própria em Python e informa as divergências.

Uso (na pasta do aplicativo):  python3 testes/conferir_3bv.py
Requer: Python 3 (sem bibliotecas externas).
"""
import json
import pathlib
import sys

R = C = 9
N = R * C


def vizinhas_quadrada(r, c):
    return [(r + dr) * C + (c + dc) for dr in (-1, 0, 1) for dc in (-1, 0, 1)
            if (dr or dc) and 0 <= r + dr < R and 0 <= c + dc < C]


def vizinhas_hexagonal(r, c):
    cand = [(r, c - 1), (r, c + 1)]
    if r % 2:
        cand += [(r - 1, c), (r - 1, c + 1), (r + 1, c), (r + 1, c + 1)]
    else:
        cand += [(r - 1, c - 1), (r - 1, c), (r + 1, c - 1), (r + 1, c)]
    return [rr * C + cc for rr, cc in cand if 0 <= rr < R and 0 <= cc < C]


VIZ = {'quadrada': [vizinhas_quadrada(i // C, i % C) for i in range(N)],
       'hexagonal': [vizinhas_hexagonal(i // C, i % C) for i in range(N)]}


def bbbv(nb, minas):
    m = set(minas)
    valor = [None if i in m else sum(j in m for j in nb[i]) for i in range(N)]
    vistas = set()
    aberturas = 0
    for z in range(N):
        if valor[z] == 0 and z not in vistas:
            aberturas += 1
            pilha = [z]
            vistas.add(z)
            while pilha:
                u = pilha.pop()
                for v in nb[u]:
                    if valor[v] == 0 and v not in vistas:
                        vistas.add(v)
                        pilha.append(v)
    isoladas = sum(1 for i in range(N)
                   if valor[i] not in (None, 0) and not any(valor[j] == 0 for j in nb[i]))
    return aberturas + isoladas, aberturas


def main():
    arquivo = pathlib.Path(__file__).with_name('tabuleiros_js.json')
    if not arquivo.exists():
        sys.exit('Execute antes: node testes/teste_3bv.mjs')
    tabuleiros = json.loads(arquivo.read_text())
    divergentes = [t for t in tabuleiros if bbbv(VIZ[t['grid']], t['mines']) != (t['bbbv'], t['openings'])]
    print(f'Tabuleiros comparados: {len(tabuleiros)} | divergências: {len(divergentes)}')
    for t in divergentes[:10]:
        print('  ', t['grid'], t['mines'], 'aplicativo:', (t['bbbv'], t['openings']),
              'Python:', bbbv(VIZ[t['grid']], t['mines']))
    sys.exit(1 if divergentes else 0)


if __name__ == '__main__':
    main()
