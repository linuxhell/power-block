#!/usr/bin/env python3
"""
Power Block Lite - end-to-end test in a real Chromium.

  python3 tests/e2e_lite.py <unpacked-extension-dir> [chrome-executable]

Serves tests/pages on 127.0.0.1:8765 and maps fake hostnames to it, so the
"hostile" pages behave like the real anti-adblock sites (random ids, bait,
network bait, click-catchers, DOM-removal of injected UI, no right click).
"""
import faulthandler, http.server, os, socketserver, subprocess, sys, threading, time, json, tempfile, shutil
from playwright.sync_api import sync_playwright

EXT = os.path.abspath(sys.argv[1])
CHROME = sys.argv[2] if len(sys.argv) > 2 else None
PAGES = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pages')
OUT = os.environ.get('PB_TEST_OUT', '/tmp/pb-test')
os.makedirs(OUT, exist_ok=True)
PORT = 8765

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw): super().__init__(*a, directory=PAGES, **kw)
    def log_message(self, *a): pass
    def end_headers(self):
        # cacheable images: a rule preview must still work (cache bypass)
        if self.path.endswith('.svg'):
            self.send_header('Cache-Control', 'public, max-age=3600')
        super().end_headers()

socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.ThreadingTCPServer(('127.0.0.1', PORT), Handler)
threading.Thread(target=httpd.serve_forever, daemon=True).start()

results = []
def check(name, cond, detail=''):
    faulthandler.dump_traceback_later(90, repeat=True)
    results.append((name, bool(cond), detail))
    print(('  PASS ' if cond else '  FAIL ') + name + (f'  [{detail}]' if detail else ''), flush=True)

def wait_for(fn, timeout=10, step=0.25):
    t = time.time()
    while time.time() - t < timeout:
        try:
            v = fn()
            if v: return v
        except Exception:
            pass
        time.sleep(step)
    return fn()

print('\n[0] aviso de versão nova')
upd = subprocess.run(['node', os.path.join(os.path.dirname(PAGES), 'updater_test.mjs')], capture_output=True, text=True)
check('só avisa quando há versão realmente nova e instalável', upd.returncode == 0, (upd.stdout + upd.stderr).strip().replace('\n', ' | ')[:900])

# Show the pending Playwright call in CI even if the renderer stops handling timers.
faulthandler.dump_traceback_later(90, repeat=True)
profile = tempfile.mkdtemp(prefix='pb-prof-')
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(
        profile,
        executable_path=CHROME,
        # "chromium" channel = full Chromium in new headless mode; the default
        # headless shell can not load extensions.
        channel=None if CHROME else 'chromium',
        headless=True,
        args=[
            f'--disable-extensions-except={EXT}',
            f'--load-extension={EXT}',
            f'--host-resolver-rules=MAP hostile.test 127.0.0.1:{PORT}, MAP fab.test 127.0.0.1:{PORT}, MAP clean.test 127.0.0.1:{PORT}, MAP *.clean.test 127.0.0.1:{PORT}, MAP aabc.test 127.0.0.1:{PORT}, MAP *.aabc.test 127.0.0.1:{PORT}, MAP shadow.test 127.0.0.1:{PORT}, MAP fallback.test 127.0.0.1:{PORT}, MAP *.fallback.test 127.0.0.1:{PORT}, MAP fb2.test 127.0.0.1:{PORT}, MAP *.fb2.test 127.0.0.1:{PORT}, MAP fb3.test 127.0.0.1:{PORT}, MAP fb4.test 127.0.0.1:{PORT}, MAP *.fb4.test 127.0.0.1:{PORT}, MAP *.fb3.test 127.0.0.1:{PORT}, MAP small.test 127.0.0.1:{PORT}',
        ],
        viewport={'width': 1280, 'height': 800},
    )
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker', timeout=20000)
    ext_id = sw.url.split('/')[2]
    print('extension id:', ext_id)
    time.sleep(4)  # let uBOL finish first-run init (rulesets, content scripts)

    ext = ctx.new_page()
    ext.goto(f'chrome-extension://{ext_id}/pb/logger.html')
    def msg(m):
        return ext.evaluate("""async m => {
            let timer;
            try {
                return await Promise.race([
                    chrome.runtime.sendMessage(m),
                    new Promise((_, reject) => {
                        timer = setTimeout(() => reject(new Error(
                            '20s sem resposta: ' + m.what + ' tabId=' + m.tabId
                        )), 20000);
                    }),
                ]);
            } finally {
                clearTimeout(timer);
            }
        }""", m)
    def tab_id(host):
        return ext.evaluate("h => chrome.tabs.query({}).then(ts => (ts.find(t => (t.url||'').includes(h))||{}).id)", host)

    # ---------------------------------------------------------------- 1. clean
    print('\n[1] página limpa: sem falso positivo')
    page = ctx.new_page()
    page.goto('http://clean.test/clean.html')
    time.sleep(3)
    st = msg({'what': 'pb:getTabState', 'tabId': tab_id('clean.test')})
    rep = st.get('report') or {}
    check('detector rodou', rep != {}, json.dumps(rep)[:120])
    check('nenhuma detecção na página limpa', len(rep.get('detections', [])) == 0 and len(rep.get('walls', [])) == 0)
    page.close()

    # ------------------------------------------------------------- 2. hostile
    print('\n[2] página hostil (AntiAdBlockCore-like)')
    page = ctx.new_page()
    page.goto('http://hostile.test/hostile.html')
    wait_for(lambda: page.evaluate('document.querySelector("[data-w]") !== null'), 8)
    page.screenshot(path=f'{OUT}/1-hostile-before.png')
    reasons = page.evaluate('window.__reasons')
    check('anti-adblock da página detectou o bloqueador (esperado antes de neutralizar)', len(reasons) > 0, ','.join(reasons))
    tid = tab_id('hostile.test')
    st = wait_for(lambda: (lambda s: s if (s.get('report') or {}).get('walls') else None)(msg({'what': 'pb:getTabState', 'tabId': tid})), 12)
    rep = st.get('report') or {}
    names = [d['name'] for d in rep.get('detections', [])]
    check('Power Block identificou AntiAdBlockCore', 'AntiAdBlockCore' in names, ', '.join(names))
    check('Power Block viu a parede', len(rep.get('walls', [])) > 0, json.dumps(rep.get('walls'))[:160])

    # popup rendering
    pop = ctx.new_page()
    pop.set_viewport_size({'width': 380, 'height': 640})
    pop.goto(f'chrome-extension://{ext_id}/popup.html?pbTab={tid}')
    wait_for(lambda: pop.evaluate('!!document.querySelector("#pbNeutralize")'), 15)
    pop.screenshot(path=f'{OUT}/2-popup-detected.png')
    check('popup mostra botão Neutralizar', pop.evaluate('!!document.querySelector("#pbNeutralize")'), json.dumps(pop.evaluate('chrome.runtime.sendMessage({what:"pb:getTabState", tabId: %d}).then(s => ({ok: s && s.ok, rep: !!(s && s.report), err: s && s.error}))' % tid)))
    check('popup mostra o nome do anti-adblock', 'AntiAdBlockCore' in pop.evaluate('document.querySelector("#pbPanel").innerText'))

    # neutralize (through the popup button, like a user)
    page.evaluate('window.__beforeNeutralize = 1')
    pop.click('#pbNeutralize')
    # wait until the popup reloaded the site (marker gone) and it settled
    wait_for(lambda: page.evaluate('window.__beforeNeutralize === undefined && document.readyState === "complete"'), 20)
    page.bring_to_front()
    time.sleep(4)
    page.screenshot(path=f'{OUT}/3-hostile-after.png')
    wall_visible = page.evaluate('''(() => { const w = document.querySelector('[data-w]'); if (!w) return false;
        return getComputedStyle(w).display !== 'none'; })()''')
    reasons2 = page.evaluate('window.__reasons')
    check('após neutralizar: parede não visível', not wall_visible, f'reasons={reasons2}')
    check('após neutralizar: rolagem liberada', page.evaluate('getComputedStyle(document.body).overflowY') != 'hidden')
    sandbox = ext.evaluate("chrome.storage.local.get('sandboxFilters').then(r => r.sandboxFilters || '')")
    check('regra criada em Meus filtros', 'Power Block · neutralize · AntiAdBlockCore' in sandbox and '· hostile.test ·' in sandbox, sandbox.split('\n')[0][:100] if sandbox else '')
    scripts = ext.evaluate("chrome.scripting.getRegisteredContentScripts().then(a => a.map(s => s.id))")
    check('defuser registrado', 'pb-defuser' in scripts and 'pb-cleanup' in scripts, ','.join(s for s in scripts if s.startswith('pb')))
    custom = ext.evaluate("chrome.storage.local.get('site.hostile.test').then(r => r['site.hostile.test'] || [])")
    check('seletores cosméticos aparecem em Meus filtros (por site)', len(custom) > 0, ','.join(custom))

    pop.reload()
    time.sleep(2)
    pop.screenshot(path=f'{OUT}/4-popup-neutralized.png')
    check('popup mostra Neutralizado', 'Neutraliz' in pop.evaluate('document.querySelector("#pbPanel").innerText'))

    # ------------------------------------------------------------- 3. picker
    print('\n[3] seletor de elementos em página hostil')
    page.bring_to_front()
    page.evaluate('window.scrollTo(0,0)')
    ext.evaluate(f"""chrome.scripting.executeScript({{ target: {{ tabId: {tid} }}, files: [
        '/js/scripting/css-procedural-api.js', '/js/scripting/tool-overlay.js', '/js/scripting/picker.js' ] }})""")
    time.sleep(2)
    res = ext.evaluate(f"""chrome.scripting.executeScript({{ target: {{ tabId: {tid} }}, func: () => {{
        const o = self.ubolOverlay;
        if (!o) return {{ error: 'no overlay' }};
        const c = o.frameContainer;
        const out = {{ connected: !!(c && c.isConnected), open: !!(c && c.matches(':popover-open')) }};
        const rTitle = document.getElementById('title').getBoundingClientRect();
        const rPic = document.getElementById('pic').getBoundingClientRect();
        const e1 = o.elementFromPoint(rTitle.x + 10, rTitle.y + rTitle.height / 2);
        const e2 = o.elementFromPoint(rPic.x + 10, rPic.y + 10);
        out.underCatcher = e1 && (e1.id || e1.localName);
        out.pointerEventsNone = e2 && (e2.id || e2.localName);
        // page tries to remove the picker UI
        if (c) c.remove();
        return out;
    }} }}).then(r => r[0].result)""")
    time.sleep(0.5)
    res2 = ext.evaluate(f"""chrome.scripting.executeScript({{ target: {{ tabId: {tid} }}, func: () => {{
        const c = self.ubolOverlay && self.ubolOverlay.frameContainer;
        return {{ reattached: !!(c && c.isConnected), open: !!(c && c.matches(':popover-open')) }};
    }} }}).then(r => r[0].result)""")
    page.screenshot(path=f'{OUT}/5-picker.png')
    check('picker aberto no top layer', res.get('connected') and res.get('open'), json.dumps(res))
    check('picker atravessa click-catcher transparente', res.get('underCatcher') == 'title', str(res.get('underCatcher')))
    check('picker seleciona elemento com pointer-events:none', res.get('pointerEventsNone') == 'pic', str(res.get('pointerEventsNone')))
    check('picker volta se a página remover', res2.get('reattached') and res2.get('open'), json.dumps(res2))
    page.keyboard.press('Escape')

    # ------------------------------------------------------- 4. FuckAdBlock
    print('\n[4] FuckAdBlock')
    page2 = ctx.new_page()
    page2.goto('http://fab.test/fab.html')
    time.sleep(3)
    tid2 = tab_id('fab.test')
    fab_before = page2.evaluate('window.__fab')
    st = msg({'what': 'pb:rescan', 'tabId': tid2})
    names = [d['name'] for d in (st.get('report') or {}).get('detections', [])]
    check('detecta FuckAdBlock embutido na página', 'FuckAdBlock' in names and fab_before == 'detected', f'{names} page={fab_before}')
    r = msg({'what': 'pb:neutralize', 'tabId': tid2})
    check('neutralize ok', r.get('ok'), json.dumps(r)[:200])
    page2.reload()
    time.sleep(3)
    fab_after = page2.evaluate('window.__fab')
    vis = page2.evaluate("(() => { const n = document.querySelector('.adblock-notice'); return !!n && getComputedStyle(n).display !== 'none'; })()")
    check('FuckAdBlock neutralizado (sem parede)', fab_after == 'clean' and not vis, f'before={fab_before} after={fab_after} wallVisible={vis}')

    # ------------------------------------------------------------ 5. undo
    print('\n[5] desfazer')
    r = msg({'what': 'pb:unneutralize', 'hostname': 'fab.test'})
    sandbox = ext.evaluate("chrome.storage.local.get('sandboxFilters').then(r => r.sandboxFilters || '')")
    check('bloco removido de Meus filtros', 'fab.test' not in sandbox and 'hostile.test' in sandbox)
    scripts = ext.evaluate("chrome.scripting.getRegisteredContentScripts().then(a => a.flatMap(s => s.id === 'pb-defuser' ? s.matches : []))")
    check('defuser não cobre mais fab.test', not any('fab.test' in m for m in scripts), ','.join(scripts))

    # ------------------------------------------------------- 6. right click
    print('\n[6] restaurar clique direito')
    msg({'what': 'pb:setRightClick', 'hostname': 'hostile.test', 'enabled': True})
    page.reload()
    time.sleep(2)
    prevented = page.evaluate("""(() => { const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
        document.getElementById('para').dispatchEvent(ev); return ev.defaultPrevented; })()""")
    check('contextmenu não é mais bloqueado pela página', prevented is False)

    # ---------------------------------------------------- 7. diagnosis zip
    print('\n[7] diagnóstico .zip')
    diag = ctx.new_page()
    diag.goto(f'chrome-extension://{ext_id}/pb/logger.html?tab={tid}&diagnose=1')
    time.sleep(1)
    diag.select_option('#diagTab', str(tid))
    diag.fill('#diagSeconds', '5')
    with diag.expect_download(timeout=60000) as dl:
        diag.click('#diagStart')
    d = dl.value
    zpath = f'{OUT}/{d.suggested_filename}'
    d.save_as(zpath)
    import zipfile
    z = zipfile.ZipFile(zpath)
    names = z.namelist()
    check('zip gerado e válido', z.testzip() is None and 'RESUMO.md' in names and 'events.jsonl' in names, ','.join(names))
    resumo = z.read('RESUMO.md').decode()
    open(f'{OUT}/RESUMO.md', 'w').write(resumo)
    ev = z.read('events.jsonl').decode()
    check('gravador da página ativo', 'recorder-ready' in ev)
    check('defuser registrou o que neutralizou', 'fetch-spoofed' in ev or 'error-to-load' in ev, '')
    check('gravador registrou bloqueio de rede com regra', '"status":"blocked"' in ev)
    diag.screenshot(path=f'{OUT}/6-diagnose.png', full_page=True)

    # ------------------------------------------------------------- 8. logger
    print('\n[8] log ao vivo')
    lg = ctx.new_page()
    lg.goto(f'chrome-extension://{ext_id}/pb/logger.html')
    time.sleep(1)
    page.reload()
    time.sleep(4)
    rows = lg.evaluate('document.querySelectorAll("#rows .row").length')
    check('log mostra eventos ao vivo', rows > 0, f'{rows} linhas')
    lg.screenshot(path=f'{OUT}/7-logger.png')

    # ------------------------------------------- 9. AntiAdBlockCore (real-like)
    print('\n[9] AntiAdBlockCore como no filecatchers/fcportables')
    p3 = ctx.new_page()
    p3.goto('http://aabc.test/aabc-real.html')
    time.sleep(3)
    covered = p3.evaluate("document.elementFromPoint(innerWidth/2, innerHeight/2).localName.includes('-')")
    check('parede em shadow DOM fechado aparece (antes)', covered)
    tid3 = tab_id('aabc.test')
    st = msg({'what': 'pb:rescan', 'tabId': tid3})
    rep = st.get('report') or {}
    aabc = next((d for d in rep.get('detections', []) if d['id'] == 'antiadblockcore'), None)
    check('detecta AntiAdBlockCore com loader first-party', aabc and any('q7x2k.aabc.test' in e['detail'] for e in aabc['evidence']), json.dumps(aabc)[:200] if aabc else '')
    check('reconhece a parede em shadow DOM fechado', len(rep.get('walls', [])) > 0, json.dumps(rep.get('walls'))[:160])
    r = msg({'what': 'pb:neutralize', 'tabId': tid3})
    check('regra bloqueia o host do loader', '||q7x2k.aabc.test^' in r.get('rules', {}).get('network', []), json.dumps(r.get('rules', {}).get('network')))
    p3.reload()
    time.sleep(3)
    covered = p3.evaluate("document.elementFromPoint(innerWidth/2, innerHeight/2).localName.includes('-')")
    check('após neutralizar: loader bloqueado, sem parede', not covered)
    p3.screenshot(path=f'{OUT}/8-aabc-after.png')

    print('\n[9b] AntiAdBlockCore com fallback first-party (o motivo de o uBO falhar)')
    p5 = ctx.new_page()
    p5.goto('http://fallback.test/aabc-fallback.html')
    time.sleep(4)
    covered = p5.evaluate("document.elementFromPoint(innerWidth/2, innerHeight/2).localName.includes('-')")
    check('loader bloqueado → fallback carrega e mostra a parede (reproduz o uBO)', covered)
    tid5 = tab_id('fallback.test')
    msg({'what': 'pb:rescan', 'tabId': tid5})
    r = msg({'what': 'pb:neutralize', 'tabId': tid5})
    check('regra inclui set-constant __tlx', any('__tlx' in x for x in r.get('rules', {}).get('scriptlets', [])))
    p5.reload()
    time.sleep(5)
    covered = p5.evaluate("document.elementFromPoint(innerWidth/2, innerHeight/2).localName.includes('-')")
    fallback_ran = p5.evaluate("!!window.__tlm")
    check('após neutralizar: fallback não roda, sem parede', not covered and not fallback_ran, f'covered={covered} tlm={fallback_ran}')

    print('\n[9c] AntiAdBlockCore 2026-12-21: fallback ignora __tlx + parede pequena sem fundo')
    p6 = ctx.new_page()
    p6.goto('http://fb2.test/aabc-fallback2.html')
    time.sleep(4)
    covered = p6.evaluate("document.elementFromPoint(innerWidth/2, innerHeight/2).localName.includes('-')")
    check('sem neutralizar: fallback novo mostra a parede pequena', covered)
    tid6 = tab_id('aabc-fallback2')
    msg({'what': 'pb:rescan', 'tabId': tid6})
    time.sleep(0.5)
    st = msg({'what': 'pb:getTabState', 'tabId': tid6})
    walls6 = (st.get('report') or {}).get('walls') or []
    check('detector reconhece a parede pequena sem fundo', len(walls6) > 0, json.dumps(walls6)[:200])
    r = msg({'what': 'pb:neutralize', 'tabId': tid6})
    net6 = r.get('rules', {}).get('network', [])
    check('regra bloqueia o carregador reserva rotativo', any('[0-9a-f]{16}' in x for x in net6), json.dumps(net6)[:300])
    check('reconhece o loader .mjs no subdomínio rotativo', '||z9snqc.fb2.test^' in net6, json.dumps(net6)[:300])
    p6.evaluate("localStorage.clear()")
    p6.reload()
    time.sleep(8)
    covered = p6.evaluate("document.elementFromPoint(innerWidth/2, innerHeight/2).localName.includes('-')")
    fallback_ran = p6.evaluate("!!window.__tlm")
    check('após neutralizar: carregador reserva não roda, sem parede', not covered and not fallback_ran, f'covered={covered} tlm={fallback_ran}')
    p6.screenshot(path=f'{OUT}/9c-aabc-2026-12-21.png')
    p6.close()

    print('\n[9d] parede pequena sem fundo que volta com outro nome')
    p7 = ctx.new_page()
    p7.goto('http://small.test/aabc-small.html')
    time.sleep(2)
    tid7 = tab_id('aabc-small')
    msg({'what': 'pb:rescan', 'tabId': tid7})
    msg({'what': 'pb:neutralize', 'tabId': tid7})
    p7.reload()
    time.sleep(6)
    covered = p7.evaluate("document.elementFromPoint(innerWidth/2, innerHeight/2).localName.includes('-')")
    remounted = p7.evaluate("!!window.__aabcRemounted")
    check('parede pequena escondida, inclusive depois de remontada', remounted and not covered, f'covered={covered} remounted={remounted}')
    p7.screenshot(path=f'{OUT}/9d-small-wall.png')
    p7.close()

    print('\n[9e] AntiAdBlockCore 2026-12-29: fallback disfarçado de arquivo do WordPress')
    p8 = ctx.new_page()
    p8.goto('http://fb3.test/aabc-fallback3.html')
    time.sleep(5)
    covered = p8.evaluate("document.elementFromPoint(innerWidth/2, innerHeight/2).localName.includes('-')")
    check('sem neutralizar: fallback disfarçado mostra a parede', covered)
    tid8 = tab_id('aabc-fallback3')
    msg({'what': 'pb:rescan', 'tabId': tid8})
    msg({'what': 'pb:neutralize', 'tabId': tid8})
    # ?nomark: bootstrap that ignores the <html> expando → stopped by its URL
    for label, query in (('marca no <html>', ''), ('URL embaralhada', '?nomark')):
        p8.evaluate("localStorage.clear()")
        p8.goto('http://fb3.test/aabc-fallback3.html' + query)
        time.sleep(8)
        covered = p8.evaluate("document.elementFromPoint(innerWidth/2, innerHeight/2).localName.includes('-')")
        ran = p8.evaluate("!!window.__tlm")
        ok = p8.evaluate("window.__ok")
        check(f'após neutralizar ({label}): fallback não roda, sem parede', not covered and not ran, f'covered={covered} tlm={ran}')
        check(f'scripts normais do site continuam ({label})', ok == 2, f'ok={ok}')
    p8.close()

    print('\n[9f] AntiAdBlockCore 2026-12-31: marca por hash e outro embaralhamento')
    p9 = ctx.new_page()
    p9.goto('http://fb4.test/aabc-fallback4.html')
    time.sleep(5)
    covered = p9.evaluate("document.elementFromPoint(innerWidth/2, innerHeight/2).localName.includes('-')")
    check('sem neutralizar: fallback mostra a parede', covered)
    tid9 = tab_id('aabc-fallback4')
    msg({'what': 'pb:rescan', 'tabId': tid9})
    msg({'what': 'pb:neutralize', 'tabId': tid9})
    for label, query in (('pedaços de texto', ''), ('base64', '?b64')):
        p9.evaluate("localStorage.clear()")
        p9.goto('http://fb4.test/aabc-fallback4.html' + query)
        time.sleep(8)
        covered = p9.evaluate("document.elementFromPoint(innerWidth/2, innerHeight/2).localName.includes('-')")
        ran = p9.evaluate("!!window.__tlm")
        ok = p9.evaluate("window.__ok")
        check(f'após neutralizar ({label}): fallback não roda, sem parede', not covered and not ran, f'covered={covered} tlm={ran}')
        check(f'scripts normais do site continuam ({label})', ok == 4, f'ok={ok}')
    p9.close()

    print('\n[10] parede que se defende (estilo inline re-aplicado)')
    p4 = ctx.new_page()
    p4.goto('http://shadow.test/shadow-wall.html')
    time.sleep(2)
    tid4 = tab_id('shadow.test')
    # picker must sit above the wall (the reason uBO's picker "does not work" there)
    p4.bring_to_front()
    ext.evaluate(f"""chrome.scripting.executeScript({{ target: {{ tabId: {tid4} }}, files: [
        '/js/scripting/css-procedural-api.js', '/js/scripting/tool-overlay.js', '/js/scripting/picker.js' ] }})""")
    time.sleep(2.5)
    on_top = ext.evaluate(f"""chrome.scripting.executeScript({{ target: {{ tabId: {tid4} }}, func: () => {{
        const c = self.ubolOverlay && self.ubolOverlay.frameContainer;
        return !!c && document.elementFromPoint(innerWidth / 2, innerHeight / 2) === c;
    }} }}).then(r => r[0].result)""")
    p4.screenshot(path=f'{OUT}/10-picker-over-wall.png')
    check('seletor fica ACIMA da parede anti-adblock', on_top)
    # Dispose of the picker (including its extension frame) before testing
    # neutralization. Escape is asynchronous and can leave the picker active.
    print('  [10] fechando a aba do seletor', flush=True)
    p4.close()
    p4 = ctx.new_page()
    p4.goto('http://shadow.test/shadow-wall.html')
    p4.wait_for_function("document.elementFromPoint(innerWidth/2, innerHeight/2)?.localName.includes('-')", timeout=10000)
    tid4 = tab_id('shadow.test')
    print(f'  [10] pb:rescan tabId={tid4}', flush=True)
    scan4 = msg({'what': 'pb:rescan', 'tabId': tid4})
    check('nova aba contém a parede antes de neutralizar', bool((scan4.get('report') or {}).get('walls')))
    print(f'  [10] pb:neutralize tabId={tid4}', flush=True)
    result4 = msg({'what': 'pb:neutralize', 'tabId': tid4})
    check('neutralização confirmada na nova aba', result4.get('ok'), str(result4.get('error', '')))
    print('  [10] recarregando após neutralização', flush=True)
    p4.reload(timeout=20000)
    time.sleep(5)
    top = p4.evaluate("document.elementFromPoint(innerWidth/2, innerHeight/2).localName")
    scroll = p4.evaluate("getComputedStyle(document.body).overflowY")
    p4.screenshot(path=f'{OUT}/9-shadow-after.png')
    check('parede escondida via CSS de usuário mesmo brigando', '-' not in top, f'top={top}')
    check('rolagem liberada mesmo com !important inline', scroll != 'hidden', scroll)

    # ------------------------------------------------ 12. coletor + regras
    print('\n[12] coletor: linhas, vermelho escuro, criar e desfazer regra')
    lg.bring_to_front()
    pc = ctx.new_page()
    pc.goto('http://clean.test/clean.html')
    time.sleep(2.5)
    lg.bring_to_front()
    time.sleep(0.5)
    n_blocked = lg.evaluate('document.querySelectorAll("#rows .row.st-blocked").length')
    check('coletor mostra linhas bloqueadas (vermelho escuro)', n_blocked > 0, f'{n_blocked} bloqueadas')
    bg = lg.evaluate('(() => { const r = document.querySelector("#rows .row.st-blocked .status"); return r ? getComputedStyle(r).backgroundColor : null; })()')
    check('chip "bloqueado" em vermelho escuro (#8b0000)', bg == 'rgb(139, 0, 0)', str(bg))
    has_rule_text = lg.evaluate('!!document.querySelector("#rows .row.st-blocked .rule")')
    check('linha bloqueada mostra a regra que bloqueou', has_rule_text)
    sel = 'xpath=//div[contains(@class,"row")][.//b[text()="img.clean.test"]]'
    lg.wait_for_selector(sel, timeout=5000)
    lg.locator(sel).first.locator('button[data-act="create"]').click()
    time.sleep(0.5)
    preview = lg.evaluate('document.getElementById("rulePreview").textContent')
    check('assistente gera a regra em linguagem simples (prévia)', preview == '||img.clean.test^$domain=clean.test', preview)
    # --- preview: test the rule on the site before creating it
    lg.click('#ruleTest')
    time.sleep(3)
    natural = pc.evaluate('document.getElementById("img").naturalWidth')
    check('prévia: site recarregado com a regra temporária (imagem bloqueada)', natural == 0, f'naturalWidth={natural}')
    bar = lg.evaluate('!document.getElementById("previewBar").hidden')
    check('prévia: barra Manter/Descartar aparece no coletor', bar)
    in_page = pc.evaluate('!!document.getElementById("pb-preview-host")')
    check('prévia: barra Manter/Descartar aparece também NA PÁGINA', in_page)
    pc.screenshot(path=f'{OUT}/16-previa-na-pagina.png')
    rules = msg({'what': 'pb:listRules'})
    check('prévia não cria regra permanente', not any('img.clean.test' in r['filter'] for r in rules))
    lg.screenshot(path=f'{OUT}/15-previa.png')
    lg.click('#previewDiscard')
    time.sleep(3)
    natural = pc.evaluate('document.getElementById("img").naturalWidth')
    check('descartar: site volta ao normal', natural > 0, f'naturalWidth={natural}')
    lg.locator(sel).first.locator('button[data-act="create"]').click()
    time.sleep(0.5)
    lg.click('#ruleCreate')
    time.sleep(2.5)
    sandbox = ext.evaluate("chrome.storage.local.get('sandboxFilters').then(r => r.sandboxFilters || '')")
    check('regra aparece em Meus filtros', '||img.clean.test^$domain=clean.test' in sandbox)
    rules = msg({'what': 'pb:listRules'})
    check('regra aparece em Minhas regras', any(r['filter'] == '||img.clean.test^$domain=clean.test' for r in rules))
    pc.reload()
    time.sleep(2.5)
    natural = pc.evaluate('document.getElementById("img").naturalWidth')
    check('regra funciona (imagem bloqueada)', natural == 0, f'naturalWidth={natural}')
    lg.bring_to_front()
    time.sleep(0.5)
    undo = lg.locator('xpath=//div[contains(@class,"row") and contains(@class,"st-blocked")][.//b[text()="img.clean.test"]]//button[@data-act="undo"]')
    check('linha bloqueada pela regra tem botão "Desfazer regra"', undo.count() > 0)
    lg.screenshot(path=f'{OUT}/11-coletor.png')
    if undo.count():
        undo.first.click()
        time.sleep(2.5)
    rules = msg({'what': 'pb:listRules'})
    check('desfazer remove a regra', not any('img.clean.test' in r['filter'] for r in rules))
    pc.reload()
    time.sleep(2)
    check('imagem volta a carregar', pc.evaluate('document.getElementById("img").naturalWidth') > 0)

    # ------------------------------------------ 12b. service worker restart
    print('\n[12b] coletor sobrevive a reinício do service worker')
    before = lg.evaluate('document.querySelectorAll("#rows .row").length')
    cdp = ctx.new_cdp_session(lg)
    cdp.send('ServiceWorker.enable')
    cdp.send('ServiceWorker.stopAllWorkers')
    time.sleep(3)
    after = lg.evaluate('document.querySelectorAll("#rows .row").length')
    check('lista não fica vazia após o service worker dormir', after >= before and after > 0, f'antes={before} depois={after}')
    pc.reload()
    time.sleep(3)
    after2 = lg.evaluate('document.querySelectorAll("#rows .row").length')
    check('novas linhas continuam chegando depois do reinício', after2 > after, f'{after} -> {after2}')

    # ------------------------------------------------------- 13. idiomas
    print('\n[13] idiomas (pt-BR / en / zh-CN)')
    for lang, needle, dash in [('zh_CN', '反广告拦截', None), ('en', 'Anti-adblock', None), ('pt_BR', 'Anti-adblock', None)]:
        msg({'what': 'pb:langChanged'})
        ext.evaluate("l => chrome.storage.local.set({'pb.lang': l}).then(() => localStorage.setItem('pb.lang', l))", lang)
        pp = ctx.new_page()
        pp.goto(f'chrome-extension://{ext_id}/popup.html?pbTab={tid}')
        time.sleep(1.5)
        txt = pp.evaluate('document.getElementById("pbPanel").innerText')
        ui = pp.evaluate('document.querySelector("#filteringModeText label")?.textContent || ""')
        check(f'popup em {lang}', needle.lower() in txt.lower(), txt.split('\n')[0][:60] + ' | uBOL: ' + ui[:40])
        if lang == 'zh_CN':
            pp.screenshot(path=f'{OUT}/12-popup-zh.png')
            check('interface do uBO Lite também em chinês', any('\u4e00' <= ch <= '\u9fff' for ch in ui), ui)
            dash = ctx.new_page()
            dash.goto(f'chrome-extension://{ext_id}/dashboard.html')
            time.sleep(1.5)
            title = dash.title()
            check('painel em chinês', any('\u4e00' <= ch <= '\u9fff' for ch in title + dash.evaluate('document.body.innerText.slice(0,300)')), title)
            dash.screenshot(path=f'{OUT}/13-dashboard-zh.png')
            lgz = ctx.new_page()
            lgz.goto(f'chrome-extension://{ext_id}/pb/logger.html')
            time.sleep(1)
            check('coletor em chinês', '记录器' in lgz.evaluate('document.body.innerText'))
            lgz.screenshot(path=f'{OUT}/14-coletor-zh.png')
            lgz.close(); dash.close()
        pp.close()

    # ----------------------------------------------------- 11. sw errors
    errs = msg({'what': 'pb:getLog', 'limit': 5000})
    ext_errors = [e['msg'] for e in errs if e.get('src') == 'ext' and e.get('level') == 'error']
    check('sem erros internos no service worker', len(ext_errors) == 0, ' | '.join(ext_errors)[:300])

    ctx.close()

shutil.rmtree(profile, ignore_errors=True)
httpd.shutdown()
failed = [r for r in results if not r[1]]
print(f'\n{len(results) - len(failed)}/{len(results)} passaram')
sys.exit(1 if failed else 0)
