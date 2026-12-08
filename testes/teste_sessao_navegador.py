"""Percorre uma sessão completa no navegador (Chromium sem janela) e exporta os CSV.

Cenário: coleta principal com alocação manual (L03-07, hexagonal -> quadrada, C02), tempo-limite de
1 minuto, verificação com uma resposta errada, tempo esgotado na primeira partida, vitória na
segunda, avaliações, comparação final, relatório e exportação.

Uso (na pasta do aplicativo):  python3 testes/teste_sessao_navegador.py
Requer: Python 3, Node.js e Playwright (pip install playwright && python3 -m playwright install chromium).
Saídas: capturas de tela e CSV em testes/saida_navegador/.
"""
import json, pathlib, subprocess, time
from playwright.sync_api import sync_playwright
PASTA = pathlib.Path(__file__).resolve().parent
SAIDA = PASTA / 'saida_navegador'
SAIDA.mkdir(exist_ok=True)
srv = subprocess.Popen(['node', str(PASTA.parent / 'server.mjs'), '4199'], stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
time.sleep(1.0)
errors = []
shots = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={'width': 900, 'height': 1300}, accept_downloads=True)
        page = ctx.new_page()
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.clock.install()
        page.goto('http://127.0.0.1:4199/')
        page.wait_for_selector('#step-form')
        def shot(name):
            path = str(SAIDA / f'{name}.png'); page.screenshot(path=path, full_page=True); shots.append(path)
        page.select_option('[name=mode]', 'coleta')
        page.fill('[name=timeLimit]', '1')
        page.fill('[name=code]', 'L03-07')
        page.select_option('[name=order]', 'HQ')
        page.select_option('[name=configuration]', 'C02')
        page.check('[name=adult]')
        page.select_option('[name=ageRange]', '21_23')
        page.select_option('[name=gamingFrequency]', 'semanal')
        page.check('[name=played][value=sim]')
        page.select_option('[name=frequency]', 'ocasional')
        page.check('[name=wonBefore][value=poucas]')
        page.check('[name=playedHex][value=nao]')
        page.check('[name=gridTypes][value=estrategia_hexagonal]')
        page.check('[name=gridTypes][value=outros]')
        page.fill('[name=otherGridGames]', 'Hex (tabuleiro)')
        page.check('[name=authorized]')
        shot('01_inicial')
        page.click('button[type=submit]')
        page.wait_for_selector('#to-check'); shot('02_instrucoes')
        page.click('#to-check')
        page.wait_for_selector('[name=q1]')
        page.check('[name=q1][value="8"]'); page.check('[name=q2][value="4"]'); page.check('[name=q3][value=duas_minas_vizinhas]')
        shot('03_verificacao')
        page.click('button[type=submit]')
        page.wait_for_selector('#start-game'); shot('04_pronto')
        page.click('#start-game')
        page.wait_for_selector('#board .tile')
        page.click('[data-cell="40"]')
        page.clock.run_for(5000)
        shot('05_partida1')
        page.clock.run_for(61000)
        page.wait_for_selector('#continue-round'); shot('06_tempo_esgotado')
        page.click('#continue-round')
        page.wait_for_selector('[name=seq]')
        page.check('[name=seq][value="4"]'); page.check('[name=effort][value="6"]'); page.check('[name=guesses][value="2_3"]')
        page.fill('[name=note]', 'Demorei a ler as linhas deslocadas.')
        shot('07_avaliacao')
        page.click('button[type=submit]')
        page.wait_for_selector('#start-game'); page.click('#start-game')
        page.wait_for_selector('#board .tile')
        page.click('[data-cell="0"]')
        page.clock.run_for(3000)
        # vence revelando as células seguras restantes
        for _ in range(200):
            data = json.loads(page.evaluate("localStorage.getItem('campo-minado-tcc-v2')"))
            s = data[-1]; g = s['games'][-1]
            if g['outcome']: break
            safe = [c for c in range(81) if c not in g['mines'] and c not in g['revealed'] and c not in g['flags']]
            page.click(f'[data-cell="{safe[0]}"]')
            page.clock.run_for(700)
        page.wait_for_selector('#continue-round'); shot('08_vitoria')
        page.click('#continue-round')
        page.wait_for_selector('[name=seq]')
        page.check('[name=seq][value="6"]'); page.check('[name=effort][value="3"]'); page.check('[name=guesses][value="0"]')
        page.click('button[type=submit]')
        page.wait_for_selector('[name=easier]')
        page.check('[name=easier][value=quadrada]'); page.check('[name=safer][value=igual]'); page.check('[name=preferred][value=hexagonal]')
        page.fill('[name=reason]', 'Na quadrada eu já conhecia os padrões; a hexagonal pareceu mais limpa.')
        shot('09_comparacao')
        page.click('button[type=submit]')
        page.wait_for_selector('#new-session'); 
        page.click('summary'); page.click('[data-report]')
        page.wait_for_selector('#download-report'); shot('10_relatorio')
        page.click('summary:has-text("Arquivos CSV")')
        out = {}
        for kind in ['sessoes', 'partidas', 'eventos']:
            with page.expect_download() as d:
                page.click(f'[data-export="{kind}"]')
            path = str(SAIDA / f'{kind}.csv'); d.value.save_as(path); out[kind] = path
        b.close()
finally:
    srv.terminate()
print('erros de console:', errors or 'nenhum')
print('capturas salvas:', len(shots), 'em', SAIDA)
for kind in ['sessoes', 'partidas']:
    print(open(SAIDA / f'{kind}.csv', encoding='utf-8-sig').read())
raise SystemExit(1 if errors else 0)
