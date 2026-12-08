"""Grava em CSV os dados da simulação do 3BV citada no TCC (50.000 tabuleiros por grade, semente 20261203, regra
de sorteio da versão 0.5.0).

Usa a função simular() de simulacao_3bv.py, com a mesma semente e as mesmas regras; por isso, os números
dos arquivos coincidem com os impressos por aquele script. Os CSV seguem o formato das exportações do
aplicativo (separador ';', decimal com vírgula, UTF-8 com BOM).

Uso:  python3 testes/gerar_dados_3bv.py [quantidade_de_tabuleiros]
Requer: Python 3 e NumPy.
Saídas, em testes/dados_3bv/:
  simulacao_tabuleiros.csv  uma linha por tabuleiro e grade (cada grade tem os seus próprios tabuleiros)
  simulacao_resumo.csv      uma linha por grade: 3BV, aberturas, números isolados e primeira revelação
"""
import csv
import pathlib
import sys
import numpy as np
from simulacao_3bv import VIZ, simular

PASTA = pathlib.Path(__file__).resolve().parent / 'dados_3bv'


def decimal(valor, casas=4):
    """Número com vírgula decimal, como nas exportações do aplicativo."""
    return f'{valor:.{casas}f}'.replace('.', ',')


def gravar(nome, linhas):
    """Grava as linhas em testes/dados_3bv/, no formato das exportações do aplicativo."""
    with open(PASTA / nome, 'w', newline='', encoding='utf-8-sig') as arquivo:
        csv.writer(arquivo, delimiter=';', lineterminator='\r\n').writerows(linhas)


def main():
    T = int(sys.argv[1]) if len(sys.argv) > 1 else 50000
    tabuleiros, res = simular(T)
    PASTA.mkdir(exist_ok=True)

    linhas = [['tabuleiro', 'grade', 'primeira_celula', 'posicoes_minas', 'tentativas_sorteio', 'bbbv',
               'aberturas', 'numeros_isolados', 'primeira_revelacao_zero', 'abertas_primeira_revelacao']]
    for g in VIZ:
        for i, ((primeira, minas, tentativas), (bbbv, aberturas, isoladas, abertas, zero)) in enumerate(
                zip(tabuleiros[g], res[g])):
            linhas.append([i + 1, g, primeira, '|'.join(map(str, minas)), tentativas, bbbv, aberturas, isoladas,
                           int(zero), abertas])
    gravar('simulacao_tabuleiros.csv', linhas)

    # Desvio-padrão amostral; percentis pelo método padrão do NumPy (interpolação linear).
    resumo = [['grade', 'tabuleiros', 'semente', 'bbbv_medio', 'bbbv_desvio_padrao', 'bbbv_mediana',
               'bbbv_p10', 'bbbv_p90', 'aberturas_media', 'numeros_isolados_media',
               'percentual_primeira_revelacao_zero', 'abertas_primeira_revelacao_mediana',
               'abertas_primeira_revelacao_media', 'tentativas_sorteio_media', 'tentativas_sorteio_maximo']]
    for g in VIZ:
        a = np.array(res[g], float)
        bv = a[:, 0]
        t = np.array([x[2] for x in tabuleiros[g]])
        resumo.append([g, T, 20261203, decimal(bv.mean()), decimal(bv.std(ddof=1)), decimal(np.median(bv)),
                       decimal(np.percentile(bv, 10)), decimal(np.percentile(bv, 90)),
                       decimal(a[:, 1].mean()), decimal(a[:, 2].mean()), decimal(a[:, 4].mean() * 100),
                       decimal(np.median(a[:, 3])), decimal(a[:, 3].mean()), decimal(t.mean()), int(t.max())])
        print(f'{g:9s} 3BV médio={bv.mean():.2f} | 1ª revelação em zero={a[:, 4].mean() * 100:.1f}%')
    gravar('simulacao_resumo.csv', resumo)
    print(f'Tabuleiros simulados por grade: {T} | arquivos gravados em {PASTA}')


if __name__ == '__main__':
    main()
