"""Proporção de tabuleiros que podem ser vencidos sem chute, só com deduções locais, sob três regras de sorteio.

A (versão 0.4.0): só a primeira célula revelada é protegida; as 10 minas são sorteadas entre as 80 restantes.
B: a primeira célula e as suas vizinhas são protegidas, o que garante uma abertura no primeiro clique.
C (versão 0.5.0): regra B e, se o tabuleiro não for vencível com deduções locais, novo sorteio.

O solucionador é a função jogar() de simulacao_3bv.py: regra da pista única e regra do subconjunto entre duas
pistas, sem a contagem total de minas. É uma aproximação do raciocínio de um jogador iniciante, não um
solucionador completo. A regra A usa a mesma sequência pseudoaleatória da versão anterior deste script
(semente 7), de modo que reproduz os números então obtidos.

Uso:  python3 testes/simulacao_resolubilidade.py [quantidade_de_tabuleiros]
Requer: Python 3 e NumPy.
"""
import sys
import numpy as np
from simulacao_3bv import VIZ, N, M, jogar, sortear


def regra_a(T):
    rng = np.random.default_rng(7)
    out = {g: {'vence': [], 'zero': []} for g in VIZ}
    for _ in range(T):
        primeira = int(rng.integers(N))
        minas = rng.choice(np.delete(np.arange(N), primeira), M, replace=False)
        eh_mina = [False] * N
        for m in minas:
            eh_mina[m] = True
        for g, nb in VIZ.items():
            out[g]['vence'].append(jogar(nb, eh_mina, primeira))
            out[g]['zero'].append(sum(eh_mina[j] for j in nb[primeira]) == 0)
    return out


def regra_b_c(T, semente=8):
    rng = np.random.default_rng(semente)
    out = {g: {'b': [], 'c': [], 'sorteios': []} for g in VIZ}
    for _ in range(T):
        for g, nb in VIZ.items():
            primeira = int(rng.integers(N))
            protegidas = {primeira, *nb[primeira]}
            disponiveis = np.array([i for i in range(N) if i not in protegidas])
            eh_mina = [False] * N
            for m in rng.choice(disponiveis, M, replace=False):
                eh_mina[m] = True
            out[g]['b'].append(jogar(nb, eh_mina, primeira))
            minas, tentativas = sortear(rng, nb, primeira)
            eh_mina = [False] * N
            for m in minas:
                eh_mina[m] = True
            out[g]['c'].append(jogar(nb, eh_mina, primeira))
            out[g]['sorteios'].append(tentativas)
    return out


def main():
    T = int(sys.argv[1]) if len(sys.argv) > 1 else 20000
    a = regra_a(T)
    bc = regra_b_c(T)
    print(f'Tabuleiros simulados por regra e grade: {T}')
    for g in VIZ:
        v = np.array(a[g]['vence']); z = np.array(a[g]['zero'])
        s = np.array(bc[g]['sorteios'])
        print(f"{g:9s} A (0.4.0): {v.mean() * 100:.1f}% (com 1ª revelação em zero: {v[z].mean() * 100:.1f}%) | "
              f"B: {np.mean(bc[g]['b']) * 100:.1f}% | C (0.5.0): {np.mean(bc[g]['c']) * 100:.1f}%, "
              f"sorteios médios {s.mean():.2f}, máx. {s.max()}")
    falhas = sum(not x for g in VIZ for x in bc[g]['c'])
    if falhas:
        print(f'ERRO: {falhas} tabuleiro(s) da regra C não são vencíveis sem chute.')
    raise SystemExit(1 if falhas else 0)


if __name__ == '__main__':
    main()
