#!/usr/bin/env node
/*******************************************************************************

    Power Block - build script
    License: GPLv3

    node tools/build.mjs lite --upstream <uBOL-home checkout> [--out dist] [--key key.pem] [--zip]
    node tools/build.mjs full --upstream <gorhill/uBlock checkout> [--out dist] [--zip]

    Power Block is an OVERLAY on top of the upstream builds: upstream files
    are copied untouched, then Power Block files are added and a small number
    of anchored patches are applied. Every patch FAILS LOUDLY when its anchor
    is not found, so an upstream change can never silently break a release.

*******************************************************************************/

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = 'linuxhell/power-block';
const HOMEPAGE = `https://github.com/${REPO}`;

const args = process.argv.slice(2);
const flavor = args[0];
const opt = name => {
    const i = args.indexOf(`--${name}`);
    return i === -1 ? undefined : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true);
};

if ( flavor !== 'lite' && flavor !== 'full' ) {
    console.error('usage: build.mjs lite|full --upstream <dir> [--out dist] [--key key.pem] [--zip]');
    process.exit(2);
}

const upstream = path.resolve(opt('upstream') || '');
const outRoot = path.resolve(opt('out') || path.join(ROOT, 'dist'));
const pbMeta = JSON.parse(fs.readFileSync(path.join(ROOT, 'pb.json'), 'utf8'));
// --revision N (CI passes the number of commits that touched Power Block's
// own code, so every change produces a new, higher version automatically)
if ( opt('revision') && opt('revision') !== true ) {
    pbMeta.lite.revision = pbMeta.full.revision = parseInt(opt('revision'), 10);
}

/******************************************************************************/

const read = p => fs.readFileSync(p, 'utf8');
const write = (p, s) => fs.writeFileSync(p, s);
const copyDir = (src, dst) => fs.cpSync(src, dst, { recursive: true });

function patch(file, label, anchor, replacement) {
    const s = read(file);
    const hit = typeof anchor === 'string' ? s.includes(anchor) : anchor.test(s);
    if ( !hit ) {
        throw new Error(`PATCH FAILED [${label}] anchor not found in ${path.relative(outDir, file)}`);
    }
    write(file, s.replace(anchor, replacement));
    console.log(`  patched: ${label}`);
}

// For upstream bugs Power Block fixes: once upstream ships its own fix
// (detected by `fixedWhen` no longer matching), the patch is skipped
// instead of failing the build.
function patchUnlessFixed(file, label, fixedWhen, anchor, replacement) {
    const s = read(file);
    const stillBuggy = typeof fixedWhen === 'string' ? s.includes(fixedWhen) : fixedWhen.test(s);
    if ( stillBuggy === false ) {
        console.log(`  skipped: ${label} (fixed upstream)`);
        return;
    }
    patch(file, label, anchor, replacement);
}

function patchJSON(file, fn) {
    const j = JSON.parse(read(file));
    fn(j);
    write(file, JSON.stringify(j, null, 2) + '\n');
}

function publicKeyFromPem(pemFile) {
    const key = crypto.createPrivateKey(read(pemFile));
    const der = crypto.createPublicKey(key).export({ type: 'spki', format: 'der' });
    const b64 = der.toString('base64');
    const id = crypto.createHash('sha256').update(der).digest('hex').slice(0, 32)
        .split('').map(c => String.fromCharCode('a'.charCodeAt(0) + parseInt(c, 16))).join('');
    return { b64, id };
}

/******************************************************************************/

const outDir = path.join(outRoot, flavor === 'lite' ? 'power-block-lite.chromium' : 'power-block.firefox');
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outRoot, { recursive: true });

const channel = `pb${crypto.randomBytes(6).toString('hex')}`;

function addCore(extraDir) {
    const pbDir = path.join(outDir, 'pb');
    fs.mkdirSync(pbDir, { recursive: true });
    copyDir(path.join(ROOT, 'core/pb'), pbDir);
    if ( extraDir ) { copyDir(extraDir, pbDir); }
    for ( const f of fs.readdirSync(pbDir) ) {
        if ( f.endsWith('.js') === false ) { continue; }
        const p = path.join(pbDir, f);
        write(p, read(p).replaceAll('PB_CHANNEL_TOKEN', channel));
    }
    // Icons
    const imgDir = path.join(outDir, 'img');
    for ( const f of fs.readdirSync(path.join(ROOT, 'core/img')) ) {
        fs.copyFileSync(path.join(ROOT, 'core/img', f), path.join(imgDir, f));
    }
    fs.copyFileSync(path.join(ROOT, 'core/img/powerblock.svg'), path.join(imgDir, 'ublock.svg'));
    fs.copyFileSync(path.join(ROOT, 'LICENSE'), path.join(outDir, 'LICENSE.txt'));
}

const KEEP_LOCALES = new Set([ 'en', 'pt_BR', 'zh_CN' ]);

// Only the 3 supported languages are shipped (smaller, and consistent)
function trimLocales() {
    const locDir = path.join(outDir, '_locales');
    for ( const loc of fs.readdirSync(locDir) ) {
        if ( KEEP_LOCALES.has(loc) ) { continue; }
        fs.rmSync(path.join(locDir, loc), { recursive: true, force: true });
    }
}

// The upstream UI (uBO / uBOL) follows the language chosen in Power Block
function patchI18n() {
    patch(path.join(outDir, 'js/i18n.js'), 'i18n: follow Power Block language',
        `const i18n =
    self.browser instanceof Object &&
    self.browser instanceof Element === false
        ? self.browser.i18n
        : self.chrome.i18n;`,
        `import { wrapNativeI18n } from '/pb/i18n-ui.js';
const i18n = wrapNativeI18n(
    self.browser instanceof Object &&
    self.browser instanceof Element === false
        ? self.browser.i18n
        : self.chrome.i18n);`);
}

function rebrandLocales(product) {
    const locDir = path.join(outDir, '_locales');
    for ( const loc of fs.readdirSync(locDir) ) {
        const file = path.join(locDir, loc, 'messages.json');
        if ( fs.existsSync(file) === false ) { continue; }
        patchJSON(file, j => {
            for ( const v of Object.values(j) ) {
                if ( typeof v.message !== 'string' ) { continue; }
                v.message = v.message
                    .replace(/uBlock Origin Lite|uBlock Origin|uBlock₀|uBO Lite|uBOL\b(?!-)/g, product);
            }
            if ( j.extName ) { j.extName.message = product; }
        });
    }
    const desc = {
        en: 'Power-user content blocker with anti-adblock detection, one-click neutralization and surgical diagnostics. Based on uBlock Origin.',
        pt_BR: 'Bloqueador de conteúdo com detecção de anti-adblock, neutralização em um clique e diagnóstico cirúrgico. Baseado no uBlock Origin.',
        pt_PT: 'Bloqueador de conteúdo com deteção de anti-adblock, neutralização num clique e diagnóstico cirúrgico. Baseado no uBlock Origin.',
    };
    for ( const [ loc, text ] of Object.entries(desc) ) {
        const file = path.join(locDir, loc, 'messages.json');
        if ( fs.existsSync(file) === false ) { continue; }
        patchJSON(file, j => {
            for ( const k of [ 'extShortDesc' ] ) {
                if ( j[k] ) { j[k].message = text; }
            }
        });
    }
}

/******************************************************************************/
// LITE (MV3, Chromium) on top of uBO Lite

function buildLite() {
    const src = path.join(upstream, 'chromium');
    if ( fs.existsSync(path.join(src, 'manifest.json')) === false ) {
        throw new Error(`uBOL build not found at ${src}`);
    }
    copyDir(src, outDir);
    fs.rmSync(path.join(outDir, 'log.txt'), { force: true });
    addCore(path.join(ROOT, 'targets/lite/pb'));

    const upstreamVersion = JSON.parse(read(path.join(src, 'manifest.json'))).version;
    const version = `${upstreamVersion}.${pbMeta.lite.revision}`;

    patchJSON(path.join(outDir, 'manifest.json'), m => {
        m.version = version;
        m.short_name = 'Power Block Lite';
        m.author = 'Power Block (linuxhell) — baseado no uBO Lite de Raymond Hill';
        m.homepage_url = HOMEPAGE;
        m.background = { service_worker: '/pb/sw-lite.js', type: 'module' };
        const perms = new Set(m.permissions);
        for ( const p of [ 'declarativeNetRequestFeedback', 'webRequest', 'contextMenus', 'notifications', 'tabs' ] ) { perms.add(p); }
        m.permissions = [ ...perms ];
        m.minimum_chrome_version = '122.0';
        m.commands = m.commands || {};
        m.commands['enter-picker-mode'] = { ...m.commands['enter-picker-mode'], suggested_key: { default: 'Alt+Shift+B' } };
        m.commands['enter-zapper-mode'] = { ...m.commands['enter-zapper-mode'], suggested_key: { default: 'Alt+Shift+Z' } };
        m.commands['pb-open-logger'] = { description: 'Abrir o log do Power Block', suggested_key: { default: 'Alt+Shift+L' } };
        m.content_scripts = [
            {
                matches: [ 'http://*/*', 'https://*/*' ],
                js: [ 'pb/probe-main.js' ],
                run_at: 'document_idle',
                world: 'MAIN',
            },
            {
                matches: [ 'http://*/*', 'https://*/*' ],
                js: [ 'pb/signatures.js', 'pb/content-common.js', 'pb/detector.js' ],
                run_at: 'document_idle',
            },
        ];
        m.update_url = `https://raw.githubusercontent.com/${REPO}/main/updates/lite-updates.xml`;
        const key = opt('key');
        if ( key && key !== true ) {
            const { b64, id } = publicKeyFromPem(key);
            m.key = b64;
            console.log(`  extension id: ${id}`);
        } else if ( pbMeta.lite.publicKey ) {
            m.key = pbMeta.lite.publicKey;
        }
    });

    trimLocales();
    rebrandLocales('Power Block Lite');
    patchI18n();

    // uBOL re-registers ALL content scripts at once: give Power Block a seat
    patch(path.join(outDir, 'js/scripting-manager.js'), 'scripting-manager hook',
        '        registerToolbarIconToggler(context),\n    ]);',
        '        registerToolbarIconToggler(context),\n        globalThis.pbContentScripts?.(context),\n    ]);');

    // 4-part versions (upstream.revision)
    patch(path.join(outDir, 'js/utils.js'), 'intFromVersion 4-part',
        'const match = /^(\\d+)\\.(\\d+)\\.(\\d+)$/.exec(version);',
        'const match = /^(\\d+)\\.(\\d+)\\.(\\d+)(?:\\.\\d+)?$/.exec(version);');

    // Popup: Power Block panel
    const popup = path.join(outDir, 'popup.html');
    patch(popup, 'popup panel container',
        '    <div class="toolRibbon globalTools">',
        '    <section id="pbPanel" aria-live="polite"></section>\n    <!-- -------- -->\n    <div class="toolRibbon globalTools">');
    patch(popup, 'popup css', '</head>', '<link rel="stylesheet" href="pb/popup-pb.css">\n</head>');
    patch(popup, 'popup js', '</body>', '<script src="pb/popup-pb.js" type="module"></script>\n</body>');

    // Dashboard: about + link to logger
    const dash = path.join(outDir, 'dashboard.html');
    patch(dash, 'dashboard about', '<div id="aboutNameVer" class="li"></div>',
        `<div id="aboutNameVer" class="li"></div>
        <div class="liul">
            <div class="li"><b>Power Block Lite</b> — <a href="${HOMEPAGE}">${HOMEPAGE}</a></div>
            <div class="li"><a href="pb/logger.html" target="_blank" data-pb-i18n="dash.tools">Power Block</a> · <a href="${HOMEPAGE}/issues" data-pb-i18n="dash.report">Issues</a></div>
            <div class="li" data-pb-i18n="dash.based"></div>
        </div>`);
    patch(dash, 'dashboard: language selector',
        '<script src="js/dashboard.js" type="module"></script>',
        '<script src="js/dashboard.js" type="module"></script>\n<script src="pb/lang-settings.js" type="module"></script>');
    patch(dash, 'dashboard nav logger link',
        '<button class="tabButton" type="button" data-pane="about" data-i18n="aboutPageName" tabindex="0"></button>',
        '<button class="tabButton" type="button" data-pane="about" data-i18n="aboutPageName" tabindex="0"></button><!--\n     --><a class="pbLoggerLink" href="pb/logger.html" target="_blank" style="margin-inline-start:auto;align-self:center;padding:0 1em;color:#e3121b;font-weight:600;text-decoration:none" data-pb-i18n="p.collector">⦿</a>');

    // Picker hardening (filecatchers.com, fcportables.com & co.)
    const overlay = path.join(outDir, 'js/scripting/tool-overlay.js');
    // BUG upstream: crypto.randomUUID() only exists in secure contexts, so the
    // picker and zapper silently failed on every plain http:// site.
    patchUnlessFixed(overlay, 'picker: works on http:// pages', 'crypto.randomUUID()',
        "secretAttr: `z${self.crypto.randomUUID().replaceAll('-', '').slice(16)}`,",
        "secretAttr: `z${Array.from(self.crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('')}`,");
    patch(overlay, 'picker: host/hit-test CSS',
        "            `[${this.secretAttr}][clicked] { cursor: crosshair !important; pointer-events: none !important; }`,\n        ].join('\\n');",
        "            `[${this.secretAttr}][clicked] { cursor: crosshair !important; pointer-events: none !important; }`,\n" +
        "            `[${this.secretAttr}h] { all: initial !important; display: block !important; position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; margin: 0 !important; padding: 0 !important; border: 0 !important; background: transparent !important; overflow: visible !important; z-index: 2147483647 !important; pointer-events: none !important; opacity: 1 !important; visibility: visible !important; transform: none !important; filter: none !important; clip-path: none !important; }`,\n" +
        "            `[${this.secretAttr}h]::backdrop { display: none !important; }`,\n" +
        "            `[${this.secretAttr}p] *:not([${this.secretAttr}]) { pointer-events: auto !important; }`,\n" +
        "        ].join('\\n');");
    patch(overlay, 'picker: guard on stop',
        '        if ( this.frameContainer ) {\n            this.frameContainer.remove();',
        '        if ( this.pbObserver ) {\n            this.pbObserver.disconnect();\n            this.pbObserver = null;\n        }\n        if ( this.frameContainer ) {\n            this.frameContainer.remove();');
    patch(overlay, 'picker: smarter hit-test',
        /    elementFromPoint\(x, y\) \{[\s\S]*?\n    \},\n\n    elementsFromSelector\(selector\) \{/,
        read(path.join(ROOT, 'targets/lite/picker-hit-test.js.txt')).trimEnd() + '\n\n    elementsFromSelector(selector) {');
    patch(overlay, 'picker: top-layer container',
        "            this.frameContainer = document.createElement('div');\n            document.documentElement.append(this.frameContainer);",
        "            await this.sendMessage({ what: 'pb:pickerGuard', attr: `${this.secretAttr}h` });\n" +
        "            this.frameContainer = document.createElement(`pb-${this.secretAttr}`);\n" +
        "            this.frameContainer.setAttribute(`${this.secretAttr}h`, '');\n" +
        "            this.frameContainer.setAttribute('popover', 'manual');\n" +
        "            document.documentElement.append(this.frameContainer);\n" +
        "            try { this.frameContainer.showPopover(); } catch { }\n" +
        "            this.pbGuard();");
    patch(overlay, 'picker: guard method',
        '    async install(file, onmessage) {',
        read(path.join(ROOT, 'targets/lite/picker-guard.js.txt')).trimEnd() + '\n\n    async install(file, onmessage) {');

    return version;
}

/******************************************************************************/
// FULL (MV2, Firefox) on top of uBlock Origin

function buildFull() {
    const src = path.join(upstream, 'dist/build/uBlock0.firefox');
    if ( fs.existsSync(path.join(src, 'manifest.json')) === false ) {
        throw new Error(`uBO firefox build not found at ${src} (run "make firefox" in the uBlock checkout)`);
    }
    copyDir(src, outDir);
    addCore(path.join(ROOT, 'targets/full/pb'));
    const upstreamVersion = JSON.parse(read(path.join(src, 'manifest.json'))).version;
    // uBO: 1.68.0 (stable) or 1.68.1.4 / 1.68.1b4 (dev). Firefox allows 4
    // numeric parts: keep 3, encode dev build + Power Block revision in the 4th.
    const nums = upstreamVersion.split(/[^0-9]+/).filter(Boolean).map(Number);
    const [ ma = 0, mi = 0, pa = 0, dev = 0 ] = nums;
    const version = `${ma}.${mi}.${pa}.${dev * 1000 + pbMeta.full.revision}`;

    patchJSON(path.join(outDir, 'manifest.json'), m => {
        m.version = version;
        delete m.version_name;
        m.name = 'Power Block';
        m.short_name = 'Power Block';
        m.author = 'Power Block (linuxhell) — baseado no uBlock Origin de Raymond Hill';
        m.homepage_url = HOMEPAGE;
        m.browser_action.default_title = 'Power Block';
        m.browser_specific_settings.gecko.id = pbMeta.full.geckoId;
        m.browser_specific_settings.gecko.update_url = `https://raw.githubusercontent.com/${REPO}/main/updates/full-updates.json`;
        const perms = new Set(m.permissions);
        for ( const p of [ 'scripting', 'notifications' ] ) { perms.add(p); }
        m.permissions = [ ...perms ];
        m.commands['pb-open-logger'] = { description: 'Abrir o log/diagnóstico do Power Block' };
    });

    trimLocales();
    rebrandLocales('Power Block');
    patchI18n();
    patch(path.join(outDir, 'settings.html'), 'settings: language selector',
        '</body>', '<script src="pb/lang-settings.js" type="module"></script>\n</body>');

    patch(path.join(outDir, 'background.html'), 'background: Power Block core',
        '</body>', '<script src="pb/bg-full.js" type="module"></script>\n</body>');

    const popup = path.join(outDir, 'popup-fenix.html');
    patch(popup, 'popup panel container', '<div id="extraTools"',
        '<section id="pbPanel" aria-live="polite"></section>\n        <div id="extraTools"');
    patch(popup, 'popup css', '</head>', '<link rel="stylesheet" href="pb/popup-pb.css">\n</head>');
    patch(popup, 'popup js', '</body>', '<script src="pb/popup-pb.js" type="module"></script>\n</body>');

    // Picker hardening in uBO's epicker (same fixes as Lite)
    const ep = path.join(outDir, 'js/scriptlets/epicker.js');
    patchUnlessFixed(ep, 'epicker: works on http:// pages', 'crypto.randomUUID()',
        "const pickerUniqueId = `z${self.crypto.randomUUID().replaceAll('-', '').slice(16)}`;",
        "const pickerUniqueId = `z${Array.from(self.crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('')}`;");
    patch(ep, 'epicker: smarter hit-test',
        '        let elem = document.elementFromPoint(x, y);',
        '        let elem = pbHitTest(x, y);');
    patch(ep, 'epicker: helpers',
        'const elementFromPoint = (( ) => {',
        read(path.join(ROOT, 'targets/full/epicker-hit-test.js.txt')) + 'const elementFromPoint = (( ) => {');
    patch(ep, 'epicker: host/hit-test CSS',
        '[${pickerUniqueId}][clicked] {\n    cursor: crosshair !important;\n    pointer-events: none !important;\n}\n`;',
        '[${pickerUniqueId}][clicked] {\n    cursor: crosshair !important;\n    pointer-events: none !important;\n}\n' +
        '[${pickerUniqueId}h] { all: initial !important; display: block !important; position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; margin: 0 !important; padding: 0 !important; border: 0 !important; background: transparent !important; overflow: visible !important; z-index: 2147483647 !important; pointer-events: none !important; opacity: 1 !important; visibility: visible !important; transform: none !important; filter: none !important; }\n' +
        '[${pickerUniqueId}h]::backdrop { display: none !important; }\n' +
        '[${pickerUniqueId}p] *:not([${pickerUniqueId}]) { pointer-events: auto !important; }\n`;');
    // (stable and dev uBO differ in where the container is appended: two
    // independent anchors keep this working with both)
    patch(ep, 'epicker: custom container element',
        "pickerContainer = document.createElement('div');",
        "pickerContainer = document.createElement(`pb-${pickerUniqueId}`);\n" +
        "        pickerContainer.setAttribute(`${pickerUniqueId}h`, '');\n" +
        "        pickerContainer.setAttribute('popover', 'manual');");
    patch(ep, 'epicker: top-layer container',
        'document.documentElement.append(pickerContainer);',
        'document.documentElement.append(pickerContainer);\n' +
        '        try { pickerContainer.showPopover(); } catch { }\n' +
        '        pbGuard();');
    patch(ep, 'epicker: guard message',
        "    return new Promise(resolve => {\n        pickerContainer =",
        "    try { await browser.runtime.sendMessage({ what: 'pb:pickerGuard', attr: `${pickerUniqueId}h` }); } catch { }\n    return new Promise(resolve => {\n        pickerContainer =");
    patch(ep, 'epicker: guard stop',
        '    if ( pickerContainer ) {\n        pickerContainer.remove();',
        '    if ( pbObserver ) { pbObserver.disconnect(); pbObserver = null; }\n    if ( pickerContainer ) {\n        pickerContainer.remove();');
    return version;
}

/******************************************************************************/

let version;
try {
    console.log(`Building Power Block ${flavor} from ${upstream}`);
    version = flavor === 'lite' ? buildLite() : buildFull();
} catch (e) {
    console.error(`\n✖ ${e.message}`);
    process.exit(1);
}

fs.writeFileSync(path.join(outRoot, `${flavor}.version`), version);
console.log(`✔ Power Block ${flavor} ${version} → ${outDir}`);

if ( opt('zip') ) {
    const name = flavor === 'lite'
        ? `power-block-lite_${version}.chromium.zip`
        : `power-block_${version}.firefox.zip`;
    const zipPath = path.join(outRoot, name);
    fs.rmSync(zipPath, { force: true });
    execFileSync('zip', [ '-qr9X', zipPath, '.' ], { cwd: outDir });
    console.log(`✔ ${zipPath}`);
}
