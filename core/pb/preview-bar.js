/*  Power Block - "Keep / Discard" bar shown ON the site while a rule is
    being tested. Isolated world, closed shadow root, top layer. GPLv3. */
self.pbPreviewBar = function pbPreviewBar(texts) {
    const old = document.getElementById('pb-preview-host');
    if ( old ) { old.remove(); }
    if ( texts === null ) { return; }
    const webext = typeof browser === 'object' && browser.runtime ? browser : chrome;
    const host = document.createElement('pb-preview-bar');
    host.id = 'pb-preview-host';
    host.setAttribute('popover', 'manual');
    host.style.cssText = 'all:initial;position:fixed;inset:auto 0 0 0;margin:0;padding:0;border:0;background:transparent;width:100vw;height:auto;z-index:2147483647;';
    const sr = host.attachShadow({ mode: 'closed' });
    sr.innerHTML = `<style>
        .b{display:flex;gap:12px;align-items:center;justify-content:space-between;padding:10px 16px;background:#fff4cc;color:#3d2e00;
           border-top:3px solid #e0a800;font:13px/1.4 system-ui,sans-serif;box-shadow:0 -6px 24px rgba(0,0,0,.25)}
        .t b{word-break:break-all} .a{display:flex;gap:8px;flex:none}
        button{font:inherit;padding:6px 12px;border-radius:8px;border:1px solid rgba(0,0,0,.25);background:#fff;color:#222;cursor:pointer}
        .k{background:#e3121b;color:#fff;border:0;font-weight:700}
        .logo{width:18px;height:18px;vertical-align:-4px;margin-right:6px}
    </style>
    <div class="b"><div class="t"><img class="logo" src="${webext.runtime.getURL('/img/icon_32.png')}"><b></b><br><span></span></div>
    <div class="a"><button class="d"></button><button class="k"></button></div></div>`;
    sr.querySelector('b').textContent = texts.title;
    sr.querySelector('.t span').textContent = texts.hint;
    sr.querySelector('.d').textContent = texts.discard;
    sr.querySelector('.k').textContent = texts.keep;
    const act = what => {
        sr.querySelector('.a').style.opacity = '.5';
        webext.runtime.sendMessage({ what }).catch(( ) => {});
    };
    sr.querySelector('.d').addEventListener('click', ( ) => act('pb:discardPreview'));
    sr.querySelector('.k').addEventListener('click', ( ) => { act('pb:keepPreview'); host.remove(); });
    document.documentElement.append(host);
    try { host.showPopover(); } catch { }
};
