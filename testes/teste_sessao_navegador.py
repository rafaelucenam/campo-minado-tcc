"""Valida a sessão independente v0.8.0, revisão de compreensão, tempo esgotado,
vitória, avaliações e download do PDF. Exporta os CSV pela API interna apenas
para conferência técnica com conferir_partidas.py. Requer Playwright.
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
        assert page.locator('[name=mode], [name=order], [name=configuration]').count() == 0
        page.fill('[name=nickname]', 'Teste-PDF')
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
        page.wait_for_selector('#retry-check')
        assert page.locator('#start-game').count() == 0
        page.click('#retry-check')
        page.check('[name=q1][value="8"]')
        page.check('[name=q2][value="6"]')
        page.check('[name=q3][value=duas_minas_vizinhas]')
        page.click('button[type=submit]')
        page.wait_for_selector('#start-game'); shot('04_pronto')
        page.click('#start-game')
        page.wait_for_selector('#board .tile')
        page.click('[data-cell="40"]')
        page.clock.run_for(5000)
        shot('05_partida1')
        page.clock.run_for(600000)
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
        page.wait_for_selector('#download-session'); shot('10_relatorio')
        with page.expect_download() as download:
            page.click('#download-session')
        assert download.value.suggested_filename.startswith('Teste-PDF_')
        assert download.value.suggested_filename.endswith('.pdf')
        download.value.save_as(str(SAIDA / download.value.suggested_filename))
        saved = json.loads(page.evaluate("localStorage.getItem('campo-minado-tcc-v2')"))[-1]
        assert len(saved['comprehensionAttempts']) == 2
        assert saved['allocation'] == 'automatica_central'
        assert saved['profile']['nickname'] == 'Teste-PDF'
        exported = page.evaluate("""async () => {
            const {exportData} = await import('./study.mjs');
            return exportData(JSON.parse(localStorage.getItem('campo-minado-tcc-v2')));
        }""")
        for kind, content in exported.items():
            (SAIDA / f'{kind}.csv').write_text(content, encoding='utf-8')
        b.close()
finally:
    srv.terminate()
print('erros de console:', errors or 'nenhum')
print('capturas salvas:', len(shots), 'em', SAIDA)
for kind in ['sessoes', 'partidas']:
    print(open(SAIDA / f'{kind}.csv', encoding='utf-8-sig').read())
raise SystemExit(1 if errors else 0)
