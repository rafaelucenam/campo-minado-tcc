"""Conferência da resolubilidade sem chute dos 648 tabuleiros possíveis no estudo (4 configurações x 2 grades x 81).

Na versão 0.5.0, o aplicativo só aceita tabuleiros vencíveis com deduções locais. Este script aplica a função
jogar() de simulacao_3bv.py, escrita de forma independente do aplicativo, a cada linha de
dados_3bv/tabuleiros_estudo.csv, gerado por gerar_tabuleiros_estudo.mjs com as funções do próprio aplicativo, e
informa, por configuração e grade, a proporção de tabuleiros vencíveis sem chute, que deve ser de 100%. Grava
também o resultado de cada tabuleiro em dados_3bv/resolubilidade_estudo.csv. Termina com código 1 se algum
tabuleiro não for resolúvel.

Uso (na pasta do aplicativo):  python3 testes/resolubilidade_tabuleiros_estudo.py
Requer: Python 3 e NumPy (importado por simulacao_3bv.py).
"""
import csv
import pathlib
import sys
from simulacao_3bv import N, VIZ, jogar

PASTA = pathlib.Path(__file__).resolve().parent / 'dados_3bv'


def main():
    origem = PASTA / 'tabuleiros_estudo.csv'
    if not origem.exists():
        sys.exit('Execute antes: node testes/gerar_tabuleiros_estudo.mjs')
    with open(origem, encoding='utf-8-sig', newline='') as arquivo:
        linhas = list(csv.DictReader(arquivo, delimiter=';'))
    saida = [['configuracao', 'grade', 'primeira_celula', 'vencivel_sem_chute']]
    resumo = {}
    for linha in linhas:
        eh_mina = [False] * N
        for m in linha['posicoes_minas'].split('|'):
            eh_mina[int(m)] = True
        vence = jogar(VIZ[linha['grade']], eh_mina, int(linha['primeira_celula']))
        saida.append([linha['configuracao'], linha['grade'], linha['primeira_celula'], int(vence)])
        resumo.setdefault((linha['configuracao'], linha['grade']), []).append(vence)
    with open(PASTA / 'resolubilidade_estudo.csv', 'w', encoding='utf-8-sig', newline='') as arquivo:
        csv.writer(arquivo, delimiter=';', lineterminator='\r\n').writerows(saida)
    print('Config.  Grade      vencíveis sem chute')
    for (config, grade), valores in sorted(resumo.items()):
        print(f'{config}      {grade:10s} {100 * sum(valores) / len(valores):5.1f}%'.replace('.', ','))
    print(f'{len(saida) - 1} tabuleiros gravados em {PASTA / "resolubilidade_estudo.csv"}')
    falhas = sum(1 for linha in saida[1:] if not linha[3])
    if falhas:
        print(f'ERRO: {falhas} tabuleiro(s) não resolúvel(is) sem chute.')
    sys.exit(1 if falhas else 0)


if __name__ == '__main__':
    main()
