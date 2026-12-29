/*******************************************************************************

    Power Block - wall remover (isolated world, neutralized hosts only)
    Copyright (C) 2026-present Power Block contributors
    License: GPLv3

    Removes anti-adblock walls even when the site randomizes ids/classes:
    walls are recognized by shape (overlay) + text, not by a fixed selector.

*******************************************************************************/

(function() {

if ( self.pbCleanupLoaded ) { return; }
self.pbCleanupLoaded = true;
self.pbDefuserActive = true; // read by detector.js (same isolated world)

const { pbc } = self;
if ( pbc === undefined ) { return; }

const removed = new WeakSet();
const recovered = new WeakSet();

// A wall can restore its inline style or win the cascade from inside a
// closed shadow root. Only escalate when a later scan still sees the wall.
function recoverWall(w) {
    const el = w.el;
    if ( w.role !== 'wall' || recovered.has(el) || !el.isConnected ) { return false; }
    if ( !pbc.isAabcHost(el) && !document.querySelector('meta[name="antiadblockcore-verification" i]') ) { return false; }
    const shadow = pbc.shadowOf(el);
    if ( !shadow || !el.localName.includes('-') || pbc.coverage(el) < 0.02 ) { return false; }
    recovered.add(el);
    try {
        // Leave the host attached so removal observers do not respawn it.
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(':host { display: none !important; }');
        shadow.adoptedStyleSheets = [ ...shadow.adoptedStyleSheets, sheet ];
    } catch {
        // Some browsers restrict cross-world access to adopted stylesheets.
        for ( const child of shadow.children ) {
            child.style?.setProperty('display', 'none', 'important');
        }
    }
    pbc.send({ what: 'pb:event', source: 'cleanup', kind: 'wall-retry',
        detail: w.selector, url: location.href, selector: w.selector });
    return true;
}
let count = 0;
let lastCSS = '';

// Relay defuser events (MAIN world) to the background logger
document.addEventListener(`${pbc.channel}:defuser`, ev => {
    let detail;
    try { detail = JSON.parse(ev.detail); } catch { return; }
    pbc.send({ what: 'pb:event', source: 'defuser', ...detail, url: location.href });
});

function sweep(reason) {
    if ( document.body === null ) { return; }
    let walls;
    try {
        walls = pbc.findWalls();
    } catch (e) {
        pbc.send({ what: 'pb:event', source: 'cleanup', kind: 'sweep-error', detail: String(e && e.stack || e).slice(0, 300), url: location.href });
        return;
    }
    let hit = false;
    for ( const w of walls ) {
        if ( removed.has(w.el) ) {
            if ( recoverWall(w) ) { hit = true; }
            continue;
        }
        removed.add(w.el);
        if ( w.role === 'wall' && w.el.localName.includes('-') ) {
            setTimeout(( ) => {
                if ( w.el.isConnected && !recovered.has(w.el) &&
                     pbc.nativeStyle(w.el)?.display !== 'none' ) { sweep('verify'); }
            }, 600);
        }
        w.el.style.setProperty('display', 'none', 'important');
        try { if ( w.el.matches(':popover-open') ) { w.el.hidePopover(); } } catch { }
        try { if ( w.el.localName === 'dialog' && w.el.open ) { w.el.close(); } } catch { }
        hit = true;
        count += 1;
        pbc.send({
            what: 'pb:event', source: 'cleanup', kind: 'wall-removed',
            detail: `${w.role} ${w.selector} ${w.text.slice(0, 120)}`,
            url: location.href, reason, selector: w.selector,
        });
    }
    if ( hit || (count !== 0 && pbc.isScrollLocked()) ) {
        pbc.unlockPage();
        // Walls that fight back (re-apply their inline `!important` style on
        // every mutation) lose against a user-origin stylesheet, which the
        // page can neither see nor override.
        const sels = walls.map(w => w.selector).filter(Boolean);
        const css = [
            sels.length ? `${sels.join(',\n')} { display: none !important; visibility: hidden !important; }` : '',
            'html, body { overflow: auto !important; overflow-y: auto !important; }',
        ].join('\n');
        if ( css !== lastCSS ) {
            lastCSS = css;
            pbc.send({ what: 'pb:hideCSS', css });
        }
    }
}

const start = ( ) => {
    sweep('ready');
    let timer;
    const observer = new MutationObserver(( ) => {
        if ( timer !== undefined ) { return; }
        timer = setTimeout(( ) => { timer = undefined; sweep('mutation'); }, 250);
    });
    observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: [ 'style', 'class' ] });
    // Anti-adblocks may strike late (AntiAdBlockCore fallback: ~20s); stay
    // alert for two minutes, then go idle to keep the page fast.
    setTimeout(( ) => {
        observer.disconnect();
        // Keep a cheap watch for new top-level hosts after the full scan
        // window. Ordinary changes deeper in the page no longer trigger it.
        if ( count || document.querySelector('meta[name="antiadblockcore-verification" i]') ) {
            const late = new MutationObserver(records => {
                if ( timer !== undefined ) { return; }
                for ( const record of records ) {
                    if ( !Array.from(record.addedNodes).some(el => el.localName?.includes('-')) ) { continue; }
                    timer = setTimeout(( ) => { timer = undefined; sweep('late-host'); }, 250);
                    break;
                }
            });
            late.observe(document.documentElement, { childList: true });
            if ( document.body ) { late.observe(document.body, { childList: true }); }
        }
    }, 120000);
    for ( const t of [ 1000, 3000, 6000, 12000, 18000, 25000, 35000 ] ) {
        setTimeout(( ) => sweep(`t+${t}`), t);
    }
    // Some walls wait for the tab to be looked at before (re)appearing
    document.addEventListener('visibilitychange', ( ) => {
        if ( document.visibilityState !== 'visible' ) { return; }
        for ( const t of [ 250, 1000, 2500, 5000 ] ) { setTimeout(( ) => sweep('visible'), t); }
    });
};

if ( document.readyState === 'loading' ) {
    document.addEventListener('DOMContentLoaded', start, { once: true });
} else {
    start();
}

})();
