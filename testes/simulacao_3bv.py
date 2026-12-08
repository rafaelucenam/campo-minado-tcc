"""Simulação do 3BV nas grades quadrada e hexagonal (9 x 9, 10 minas), com a regra de sorteio da versão 0.5.0.

Reproduz os números citados nas seções 4.5 e 5.1 do TCC (50.000 tabuleiros por grade, semente 20261203).
Regras iguais às do aplicativo (game.mjs): a primeira célula revelada é sorteada entre as 81 e, com as suas
vizinhas, fica livre de minas; as 10 minas são sorteadas entre as demais células, e o sorteio é refeito até
que o tabuleiro possa ser vencido só com deduções locais (função jogar). O gerador pseudoaleatório é o do
NumPy, e não o do aplicativo. Na grade hexagonal, as linhas de índice ímpar (contando de zero) são deslocadas
para a direita.

Uso:  python3 testes/simulacao_3bv.py [quantidade_de_tabuleiros]
Requer: Python 3 e NumPy.
"""
import sys
import numpy as np

R = C = 9
N = R * C
M = 10


def vizinhas_quadrada(r, c):
    out = []
    for dr in (-1, 0, 1):
        for dc in (-1, 0, 1):
            if dr == 0 and dc == 0:
                continue
            rr, cc = r + dr, c + dc
            if 0 <= rr < R and 0 <= cc < C:
                out.append(rr * C + cc)
    return out


def vizinhas_hexagonal(r, c):  # linhas ímpares deslocadas à direita (offset "odd-r")
    cand = [(r, c - 1), (r, c + 1)]
    if r % 2 == 1:
        cand += [(r - 1, c), (r - 1, c + 1), (r + 1, c), (r + 1, c + 1)]
    else:
        cand += [(r - 1, c - 1), (r - 1, c), (r + 1, c - 1), (r + 1, c)]
    return [rr * C + cc for rr, cc in cand if 0 <= rr < R and 0 <= cc < C]


VIZ = {'quadrada': [vizinhas_quadrada(i // C, i % C) for i in range(N)],
       'hexagonal': [vizinhas_hexagonal(i // C, i % C) for i in range(N)]}
for nome, nb in VIZ.items():  # a relação de vizinhança deve ser simétrica
    assert all(i in nb[j] for i in range(N) for j in nb[i]), nome


def jogar(nb, eh_mina, primeira, regra_subconjunto=True):
    """Joga só com deduções locais; devolve True se todas as células seguras forem reveladas sem chute.

    Deduções: (a) regra da pista única (uma pista já satisfeita libera as vizinhas ocultas; uma pista que
    exige todas as ocultas marca-as como minas) e (b) regra do subconjunto entre duas pistas. Não usa a
    contagem total de minas. É a mesma regra da função solvableByDeduction() de game.mjs, escrita de forma
    independente, e serve também para conferi-la.
    """
    valor = [sum(eh_mina[j] for j in nb[i]) for i in range(N)]
    estado = [0] * N  # 0 oculta, 1 revelada, 2 mina deduzida

    def revelar(i):
        pilha = [i]
        while pilha:
            u = pilha.pop()
            if estado[u]:
                continue
            estado[u] = 1
            if valor[u] == 0:
                pilha.extend(v for v in nb[u] if estado[v] == 0)

    if eh_mina[primeira]:
        return False
    revelar(primeira)
    seguras = N - M
    while True:
        progresso = False
        restricoes = []
        for i in range(N):
            if estado[i] != 1 or valor[i] == 0:
                continue
            ocultas = frozenset(j for j in nb[i] if estado[j] == 0)
            if not ocultas:
                continue
            restantes = valor[i] - sum(1 for j in nb[i] if estado[j] == 2)
            restricoes.append((ocultas, restantes))
        for ocultas, r in restricoes:
            if r == 0:
                for j in ocultas:
                    if estado[j] == 0:
                        revelar(j); progresso = True
            elif r == len(ocultas):
                for j in ocultas:
                    if estado[j] == 0:
                        estado[j] = 2; progresso = True
        if not progresso and regra_subconjunto:
            unicas = list(set(restricoes))
            for a in range(len(unicas)):
                ua, ra = unicas[a]
                for b in range(len(unicas)):
                    if a == b:
                        continue
                    ub, rb = unicas[b]
                    if ua < ub:
                        dif = ub - ua
                        d = rb - ra
                        if d == 0:
                            for j in dif:
                                if estado[j] == 0:
                                    revelar(j); progresso = True
                        elif d == len(dif):
                            for j in dif:
                                if estado[j] == 0:
                                    estado[j] = 2; progresso = True
                if progresso:
                    break
        if sum(1 for s in estado if s == 1) == seguras:
            return True
        if not progresso:
            return False


def sortear(rng, nb, primeira, max_tentativas=1000):
    """Regra da versão 0.5.0: protege a primeira célula e as vizinhas e refaz o sorteio até o tabuleiro
    ser vencível só com deduções locais. Devolve (minas em ordem crescente, número de sorteios)."""
    protegidas = {primeira, *nb[primeira]}
    disponiveis = np.array([i for i in range(N) if i not in protegidas])
    for tentativa in range(1, max_tentativas + 1):
        minas = sorted(int(m) for m in rng.choice(disponiveis, M, replace=False))
        eh_mina = [False] * N
        for m in minas:
            eh_mina[m] = True
        if jogar(nb, eh_mina, primeira):
            return minas, tentativa
    return minas, max_tentativas


def analisar(nb, minas, primeira):
    eh_mina = np.zeros(N, bool)
    eh_mina[minas] = True
    valor = np.array([sum(eh_mina[j] for j in nb[i]) for i in range(N)])
    zeros = [i for i in range(N) if not eh_mina[i] and valor[i] == 0]
    vistas = set()
    aberturas = 0
    for z in zeros:
        if z in vistas:
            continue
        aberturas += 1
        pilha = [z]
        vistas.add(z)
        while pilha:
            u = pilha.pop()
            for v in nb[u]:
                if not eh_mina[v] and valor[v] == 0 and v not in vistas:
                    vistas.add(v)
                    pilha.append(v)
    zs = set(zeros)
    isoladas = sum(1 for i in range(N)
                   if not eh_mina[i] and valor[i] > 0 and not any(j in zs for j in nb[i]))
    bbbv = aberturas + isoladas
    # células abertas pela primeira revelação (com abertura automática)
    if valor[primeira] == 0:
        reveladas = {primeira}
        pilha = [primeira]
        while pilha:
            u = pilha.pop()
            if valor[u] == 0:
                for v in nb[u]:
                    if not eh_mina[v] and v not in reveladas:
                        reveladas.add(v)
                        pilha.append(v)
        abertas = len(reveladas)
    else:
        abertas = 1
    return bbbv, aberturas, isoladas, abertas, valor[primeira] == 0


def simular(T, semente=20261203):
    """Sorteia T tabuleiros em cada grade, com a regra da versão 0.5.0, e analisa cada um.

    Como a zona protegida e a condição de resolubilidade dependem da grade, cada grade tem os seus próprios
    tabuleiros (não há pareamento das mesmas minas). Retorna, para cada grade, a lista de
    (primeira célula, minas, sorteios) e a lista dos resultados de analisar(). Também é usada por
    gerar_dados_3bv.py, que grava os mesmos dados em CSV.
    """
    rng = np.random.default_rng(semente)
    tabuleiros = {g: [] for g in VIZ}
    res = {g: [] for g in VIZ}
    for _ in range(T):
        for g, nb in VIZ.items():
            primeira = int(rng.integers(N))
            minas, tentativas = sortear(rng, nb, primeira)
            tabuleiros[g].append((primeira, minas, tentativas))
            res[g].append(analisar(nb, minas, primeira))
    return tabuleiros, res


def main():
    T = int(sys.argv[1]) if len(sys.argv) > 1 else 50000
    tabuleiros, res = simular(T)
    print(f'Tabuleiros simulados por grade: {T}')
    for g in VIZ:
        a = np.array(res[g], float)
        bv = a[:, 0]
        t = np.array([x[2] for x in tabuleiros[g]])
        print(f"{g:9s} 3BV médio={bv.mean():.2f} dp={bv.std(ddof=1):.2f} mediana={np.median(bv):.0f} "
              f"P10={np.percentile(bv, 10):.0f} P90={np.percentile(bv, 90):.0f} | "
              f"aberturas={a[:, 1].mean():.2f} | números isolados={a[:, 2].mean():.2f} | "
              f"1ª revelação em zero={a[:, 4].mean() * 100:.1f}% | "
              f"células da 1ª revelação: mediana={np.median(a[:, 3]):.0f} média={a[:, 3].mean():.1f} | "
              f"sorteios: média={t.mean():.2f} máx.={t.max()}")


if __name__ == '__main__':
    main()
