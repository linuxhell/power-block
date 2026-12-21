/*******************************************************************************

    Power Block - helpers shared by isolated-world content scripts
    Copyright (C) 2026-present Power Block contributors
    License: GPLv3

    Runs in the extension's isolated world: the page cannot see anything
    defined here.

*******************************************************************************/

(function(root) {

if ( root.pbc ) { return; }

const webext = typeof browser === 'object' && browser.runtime ? browser : chrome;

const pbc = {
    webext,
    channel: 'PB_CHANNEL_TOKEN',
    nativeStyle: el => {
        try { return getComputedStyle(el); } catch { return null; }
    },
};

/******************************************************************************/

pbc.send = function(msg) {
    try {
        return webext.runtime.sendMessage(msg).catch(( ) => undefined);
    } catch {
        return Promise.resolve();
    }
};

/******************************************************************************/

pbc.viewportArea = ( ) => Math.max(1, innerWidth * innerHeight);

pbc.isVisible = function(el) {
    if ( el instanceof Element === false ) { return false; }
    const style = pbc.nativeStyle(el);
    if ( style === null ) { return false; }
    if ( style.display === 'none' ) { return false; }
    if ( style.visibility === 'hidden' || style.visibility === 'collapse' ) { return false; }
    if ( parseFloat(style.opacity) < 0.05 ) { return false; }
    const r = el.getBoundingClientRect();
    return r.width > 2 && r.height > 2;
};

// Overlay-like: covers a significant part of the viewport and is taken out
// of the normal flow, or is an open modal dialog.
pbc.isOverlayLike = function(el) {
    if ( el instanceof Element === false ) { return false; }
    if ( el === document.documentElement || el === document.body ) { return false; }
    if ( el.localName === 'dialog' && el.open ) { return true; }
    try { if ( el.matches(':popover-open') ) { return true; } } catch { }
    if ( el.localName.includes('-') && pbc.shadowOf(el) && pbc.coverage(el) >= 0.3 ) { return true; }
    const style = pbc.nativeStyle(el);
    if ( style === null ) { return false; }
    const pos = style.position;
    if ( pos !== 'fixed' && pos !== 'absolute' && pos !== 'sticky' ) { return false; }
    const r = el.getBoundingClientRect();
    const vis = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)) *
                Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
    const ratio = vis / pbc.viewportArea();
    const z = parseInt(style.zIndex, 10) || 0;
    if ( ratio >= 0.30 ) { return true; }
    if ( ratio >= 0.08 && z >= 100 && pos === 'fixed' ) { return true; }
    return false;
};

// Closed shadow roots are readable from content scripts (Chrome: chrome.dom,
// Firefox: element.openOrClosedShadowRoot). Anti-adblock walls hide there.
pbc.shadowOf = function(el) {
    try {
        if ( webext.dom && typeof webext.dom.openOrClosedShadowRoot === 'function' ) {
            return webext.dom.openOrClosedShadowRoot(el) || null;
        }
        return el.openOrClosedShadowRoot || el.shadowRoot || null;
    } catch {
        return null;
    }
};

pbc.textOf = function(el, max = 3000) {
    let s = '';
    try { s = el.innerText || el.textContent || ''; } catch { }
    if ( s.trim() === '' || el.localName.includes('-') ) {
        const sr = pbc.shadowOf(el);
        if ( sr ) {
            for ( const child of sr.children ) {
                if ( child.localName === 'style' || child.localName === 'script' ) { continue; }
                try { s += ' ' + (child.innerText || child.textContent || ''); } catch { }
                if ( s.length > max ) { break; }
            }
        }
    }
    return s.length > max ? s.slice(0, max) : s;
};

// Visible area of an element, looking inside its (closed) shadow root when
// the host itself has no box (e.g. 0-height custom element)
pbc.coverage = function(el) {
    const area = r => Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)) *
        Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
    let best = area(el.getBoundingClientRect());
    const sr = pbc.shadowOf(el);
    if ( sr ) {
        for ( const child of sr.querySelectorAll('*') ) {
            const st = pbc.nativeStyle(child);
            if ( st === null || (st.position !== 'fixed' && st.position !== 'absolute') ) { continue; }
            best = Math.max(best, area(child.getBoundingClientRect()));
        }
    }
    return best / pbc.viewportArea();
};

/******************************************************************************/

const randomish = s => /\d{4,}|[a-z0-9]{14,}|^[a-z]{1,2}\d|[A-Z].*[A-Z].*\d|--|__[a-z0-9]{5,}$/i.test(s) &&
    /^(?:[a-z]+[-_])*[a-z]+$/i.test(s) === false;

const cssEscape = s => (self.CSS && CSS.escape) ? CSS.escape(s) : s.replace(/([^\w-])/g, '\\$1');

// Produce a reasonably stable selector for an element.
pbc.selectorFor = function(el) {
    if ( el instanceof Element === false ) { return ''; }
    const unique = sel => {
        try {
            const all = document.querySelectorAll(sel);
            return all.length >= 1 && all.length <= 3 && Array.from(all).includes(el);
        } catch { return false; }
    };
    if ( el.localName.includes('-') && unique(el.localName) ) {
        return el.localName;
    }
    if ( el.id && randomish(el.id) === false ) {
        const sel = `#${cssEscape(el.id)}`;
        if ( unique(sel) ) { return sel; }
    }
    const classes = Array.from(el.classList).filter(c => randomish(c) === false).slice(0, 3);
    if ( classes.length ) {
        const sel = `${el.localName}${classes.map(c => '.' + cssEscape(c)).join('')}`;
        if ( unique(sel) ) { return sel; }
        if ( el.parentElement && (el.parentElement === document.body) ) {
            const sel2 = `body > ${sel}`;
            if ( unique(sel2) ) { return sel2; }
        }
    }
    for ( const attr of [ 'role', 'aria-label', 'data-nosnippet' ] ) {
        const v = el.getAttribute(attr);
        if ( v === null || v.length > 60 ) { continue; }
        const sel = `${el.localName}[${attr}="${v.replace(/"/g, '\\"')}"]`;
        if ( unique(sel) ) { return sel; }
    }
    // Structural fallback (fragile, flagged as such by caller)
    const parts = [];
    let node = el;
    while ( node && node !== document.body && node !== document.documentElement && parts.length < 5 ) {
        const parent = node.parentElement;
        if ( parent === null ) { break; }
        const same = Array.from(parent.children).filter(c => c.localName === node.localName);
        parts.unshift(same.length > 1
            ? `${node.localName}:nth-of-type(${same.indexOf(node) + 1})`
            : node.localName);
        node = parent;
    }
    return parts.length ? `body > ${parts.join(' > ')}` : '';
};

/******************************************************************************/

// Climb to the outermost overlay-like ancestor (below <body>)
const overlayRoot = function(el) {
    let best = null;
    let node = el;
    while ( node && node !== document.body && node !== document.documentElement ) {
        if ( pbc.isOverlayLike(node) ) { best = node; }
        node = node.parentElement || (node.getRootNode && node.getRootNode().host) || null;
    }
    // Custom-element host on top of the page (closed shadow wall)
    if ( best === null && el instanceof Element && el.localName.includes('-') && pbc.shadowOf(el) ) {
        if ( pbc.coverage(el) >= 0.3 ) { best = el; }
    }
    return best;
};

const shadowHost = el => el instanceof Element && el.localName.includes('-') && pbc.shadowOf(el) !== null;

pbc.isAabcHost = function(el) {
    const m = /^([a-z0-9]{3,6})-([a-z0-9]{3,8})$/.exec(el?.localName || '');
    return m !== null && el.hasAttribute(`data-${m[1]}${m[2]}-h`);
};

pbc.findWalls = function() {
    const sigs = root.pbSignatures;
    if ( sigs === undefined || document.body === null ) { return []; }
    const candidates = new Set();
    const w = innerWidth, h = innerHeight;
    const points = [
        [ w/2, h/2 ], [ w/2, h/3 ], [ w/2, h*2/3 ], [ w/3, h/2 ], [ w*2/3, h/2 ],
    ];
    for ( const [ x, y ] of points ) {
        let stack = [];
        try { stack = document.elementsFromPoint(x, y); } catch { }
        for ( const el of stack.slice(0, 8) ) { candidates.add(el); }
    }
    try {
        for ( const el of document.querySelectorAll(
            'dialog[open],[id*="adblock" i],[class*="adblock" i],[id*="ad-block" i],[class*="ad-block" i],[id*="adb-" i],[class*="adb-" i]'
        ) ) { candidates.add(el); }
    } catch { }
    // Custom-element shadow hosts attached at the top of the document
    try {
        for ( const el of document.querySelectorAll('html > *, body > *') ) {
            if ( shadowHost(el) ) { candidates.add(el); }
        }
    } catch { }
    for ( const sig of sigs.list ) {
        for ( const sel of sig.dom || [] ) {
            try { for ( const el of document.querySelectorAll(sel) ) { candidates.add(el); } } catch { }
        }
    }
    // Topmost element at most sample points = what covers the page
    const tops = new Map();
    for ( const [ x, y ] of points ) {
        let top = null;
        try { top = document.elementFromPoint(x, y); } catch { }
        if ( top ) { tops.set(top, (tops.get(top) || 0) + 1); }
    }
    const walls = new Map();
    for ( const [ el, n ] of tops ) {
        if ( n < 3 ) { continue; }
        candidates.add(el);
        // AntiAdBlockCore host on top of the page: even when its closed
        // shadow root can not be read, this shape is unmistakable.
        if ( pbc.isAabcHost(el) && pbc.textOf(el).trim() === '' ) {
            walls.set(el, { selector: pbc.selectorFor(el), text: '[parede AntiAdBlockCore em shadow DOM fechado]' });
        }
    }
    for ( const el of candidates ) {
        if ( el instanceof Element === false ) { continue; }
        const rootEl = overlayRoot(el) || (el.localName === 'dialog' || shadowHost(el) ? el : null);
        if ( rootEl === null || walls.has(rootEl) ) { continue; }
        // Small centered modals without a backdrop (AntiAdBlockCore since
        // 2026-12) cover ~10% of the viewport: accept them when they live in
        // a custom element's shadow root and their text is a wall's text.
        const minCover = shadowHost(rootEl) ? 0.02 : 0.3;
        if ( pbc.isVisible(rootEl) === false && pbc.coverage(rootEl) < minCover ) { continue; }
        const special = rootEl.localName === 'dialog' || rootEl.localName.includes('-');
        const text = pbc.textOf(rootEl, special ? 8000 : 3000);
        if ( text.length > (special ? 7900 : 2500) ) { continue; } // article, not a modal
        if ( sigs.wallText.test(text) === false ) { continue; }
        walls.set(rootEl, {
            selector: pbc.selectorFor(rootEl),
            text: text.replace(/\s+/g, ' ').trim().slice(0, 300),
        });
    }
    // Backdrops: text-less overlays that sit next to a wall
    const out = [];
    for ( const [ el, info ] of walls ) {
        out.push({ el, ...info, role: 'wall' });
        const parent = el.parentElement;
        if ( parent === null ) { continue; }
        for ( const sib of parent.children ) {
            if ( sib === el || walls.has(sib) ) { continue; }
            if ( pbc.isOverlayLike(sib) === false || pbc.isVisible(sib) === false ) { continue; }
            if ( pbc.textOf(sib, 50).trim() !== '' ) { continue; }
            out.push({ el: sib, selector: pbc.selectorFor(sib), text: '', role: 'backdrop' });
        }
    }
    return out;
};

/******************************************************************************/

pbc.pageLockState = function() {
    const out = {};
    for ( const el of [ document.documentElement, document.body ] ) {
        if ( el === null ) { continue; }
        const s = pbc.nativeStyle(el);
        if ( s === null ) { continue; }
        out[el.localName] = {
            overflow: s.overflow,
            overflowY: s.overflowY,
            position: s.position,
            pointerEvents: s.pointerEvents,
            filter: s.filter,
            userSelect: s.userSelect,
        };
    }
    return out;
};

pbc.isScrollLocked = function() {
    const st = pbc.pageLockState();
    return [ 'html', 'body' ].some(k => {
        const s = st[k];
        return s && (s.overflowY === 'hidden' || s.overflow === 'hidden' || s.pointerEvents === 'none');
    });
};

pbc.unlockPage = function() {
    for ( const el of [ document.documentElement, document.body ] ) {
        if ( el === null ) { continue; }
        const s = pbc.nativeStyle(el);
        if ( s === null ) { continue; }
        if ( s.overflowY === 'hidden' || s.overflow === 'hidden' ) {
            el.style.setProperty('overflow', 'auto', 'important');
            el.style.setProperty('overflow-y', 'auto', 'important');
        }
        if ( s.position === 'fixed' && el === document.body ) {
            el.style.setProperty('position', 'static', 'important');
        }
        if ( s.pointerEvents === 'none' ) {
            el.style.setProperty('pointer-events', 'auto', 'important');
        }
        if ( /blur/.test(s.filter) ) {
            el.style.setProperty('filter', 'none', 'important');
        }
    }
    if ( document.body ) {
        for ( const child of document.body.children ) {
            const s = pbc.nativeStyle(child);
            if ( s && /blur/.test(s.filter) ) {
                child.style.setProperty('filter', 'none', 'important');
            }
        }
    }
};

/******************************************************************************/

// Ask the MAIN-world probe which page globals exist.
pbc.probeGlobals = function(names, timeout = 300) {
    return new Promise(resolve => {
        const ch = pbc.channel;
        let done = false;
        const onResult = ev => {
            if ( done ) { return; }
            done = true;
            document.removeEventListener(`${ch}:r`, onResult);
            let found = [];
            try { found = JSON.parse(ev.detail); } catch { }
            resolve(Array.isArray(found) ? found : []);
        };
        document.addEventListener(`${ch}:r`, onResult);
        document.dispatchEvent(new CustomEvent(`${ch}:q`, { detail: JSON.stringify(names) }));
        setTimeout(( ) => {
            if ( done ) { return; }
            done = true;
            document.removeEventListener(`${ch}:r`, onResult);
            resolve(null); // probe not available
        }, timeout);
    });
};

root.pbc = pbc;

})(self);
