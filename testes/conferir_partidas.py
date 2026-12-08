"""Confere as medidas de desempenho exportadas pelo aplicativo (CSV de partidas e de eventos).

Recalcula, com uma implementação independente em Python, o 3BV e as aberturas a partir das posições das
minas, o 3BV resolvido a partir das células reveladas nos eventos e as medidas derivadas: brutas (ações,
células seguras reveladas e percentual) e normalizadas pelo 3BV (percentual de 3BV resolvido, 3BV/s e IOE).
Serve para a saída do teste de navegador e também para os arquivos exportados nas sessões reais.

Uso:  python3 testes/conferir_partidas.py [partidas.csv eventos.csv]
      Sem argumentos, usa testes/saida_navegador/partidas.csv e eventos.csv (de teste_sessao_navegador.py).
Requer: Python 3 (sem bibliotecas externas).
"""
import csv
import pathlib
import sys
from conferir_3bv import N, VIZ, bbbv

SEGURAS = 71  # 81 células menos 10 minas
MEDIDAS_3BV = ('bbbv', 'aberturas', 'bbbv_resolvido', 'percentual_bbbv_resolvido', 'bbbv_por_segundo', 'ioe')


def ler(caminho):
    with open(caminho, encoding='utf-8-sig', newline='') as arquivo:
        return list(csv.DictReader(arquivo, delimiter=';'))


def numero(texto):
    """Converte um número exportado (vírgula decimal; vazio quando ausente)."""
    return float(texto.replace(',', '.')) if texto else None


def bbbv_resolvido(nb, minas, reveladas):
    """Aberturas com ao menos uma célula revelada mais números isolados já revelados."""
    m = set(minas)
    valor = [None if i in m else sum(j in m for j in nb[i]) for i in range(N)]
    abertura = {}  # célula com zero -> primeira célula da abertura a que pertence
    for z in range(N):
        if valor[z] == 0 and z not in abertura:
            abertura[z] = z
            pilha = [z]
            while pilha:
                u = pilha.pop()
                for v in nb[u]:
                    if valor[v] == 0 and v not in abertura:
                        abertura[v] = z
                        pilha.append(v)
    abertas = {abertura[c] for c in reveladas if c in abertura}
    isoladas = sum(1 for c in reveladas if valor[c] and not any(valor[j] == 0 for j in nb[c]))
    return len(abertas) + isoladas


def main():
    pasta = pathlib.Path(__file__).resolve().parent / 'saida_navegador'
    if len(sys.argv) == 3:
        arq_partidas, arq_eventos = map(pathlib.Path, sys.argv[1:])
    elif len(sys.argv) == 1:
        arq_partidas, arq_eventos = pasta / 'partidas.csv', pasta / 'eventos.csv'
    else:
        sys.exit('Uso: python3 testes/conferir_partidas.py [partidas.csv eventos.csv]')
    for arq in (arq_partidas, arq_eventos):
        if not arq.exists():
            sys.exit(f'Arquivo não encontrado: {arq}')

    eventos = {}
    for e in ler(arq_eventos):
        eventos.setdefault((e['codigo'], e['modo'], e['posicao']), []).append(e)
    partidas = ler(arq_partidas)
    problemas = []

    for p in partidas:
        nome = f"{p['codigo']}/{p['modo']}/partida {p['posicao']}"

        def confere(medida, esperado, casas=None):
            # Valores com casas decimais foram arredondados na exportação; a tolerância cobre esse arredondamento.
            exportado = numero(p[medida])
            if esperado is None or exportado is None:
                ok = esperado is None and exportado is None
            else:
                ok = abs(exportado - esperado) <= (0.5 * 10 ** -casas + 1e-9 if casas else 0)
            if not ok:
                problemas.append(f'{nome}: {medida} exportado={p[medida] or "vazio"} recalculado={esperado}')

        evs = sorted(eventos.get((p['codigo'], p['modo'], p['posicao']), []), key=lambda e: int(e['sequencia']))
        reveladas = set()
        for e in evs:
            if e['evento'] == 'revelar' and e['celulas_reveladas']:
                reveladas.update(int(c) for c in e['celulas_reveladas'].split('|'))
        contagem = {tipo: sum(e['evento'] == tipo for e in evs) for tipo in ('revelar', 'marcar', 'desmarcar')}
        acoes = sum(contagem.values())
        primeira = next((e for e in evs if e['evento'] == 'revelar'), None)

        # Medidas brutas
        for tipo, quantidade in contagem.items():
            confere('acoes_' + tipo, quantidade)
        confere('acoes_total', acoes)
        confere('seguras_reveladas', len(reveladas))
        confere('percentual_seguras_reveladas', 100 * len(reveladas) / SEGURAS, 2)
        confere('abertas_primeira_revelacao', int(primeira['quantidade_revelada']) if primeira else None)

        minas = [int(c) for c in p['posicoes_minas'].split('|')] if p['posicoes_minas'] else []
        if not minas:  # partida encerrada antes da primeira revelação: as medidas do 3BV ficam vazias
            for medida in MEDIDAS_3BV:
                confere(medida, None)
            continue
        if reveladas & set(minas):
            problemas.append(f'{nome}: há célula com mina entre as reveladas')

        # Medidas normalizadas pelo 3BV
        nb = VIZ[p['grade']]
        total, aberturas = bbbv(nb, minas)
        resolvido = bbbv_resolvido(nb, minas, reveladas)
        duracao = numero(p['duracao_ms'])
        confere('bbbv', total)
        confere('aberturas', aberturas)
        confere('bbbv_resolvido', resolvido)
        confere('percentual_bbbv_resolvido', 100 * resolvido / total, 2)
        confere('bbbv_por_segundo', resolvido / (duracao / 1000) if duracao else None, 4)
        confere('ioe', resolvido / acoes if acoes else None, 4)
        if p['desfecho'] == 'vitoria' and (len(reveladas) != SEGURAS or resolvido != total):
            problemas.append(f'{nome}: vitória sem todas as células seguras reveladas')
        print(f"{nome} ({p['grade']}, {p['desfecho']}): duração {p['duracao_ms']} ms, "
              f"{len(reveladas)}/{SEGURAS} seguras reveladas | 3BV {resolvido}/{total} "
              f"({p['percentual_bbbv_resolvido']}%), 3BV/s {p['bbbv_por_segundo'] or '—'}, IOE {p['ioe'] or '—'}")

    print(f'Partidas conferidas: {len(partidas)} | problemas: {len(problemas)}')
    for problema in problemas[:20]:
        print('  ', problema)
    sys.exit(1 if problemas else 0)


if __name__ == '__main__':
    main()
