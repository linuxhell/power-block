/*******************************************************************************

    Power Block - diagnostic recorder (MAIN world, document_start)
    Copyright (C) 2026-present Power Block contributors
    License: GPLv3

    Only injected while a diagnosis is running for a hostname. Records what
    the page does that is relevant to adblock detection, so a bug report
    contains the exact mechanism instead of a guess:

      - console.error / console.warn, uncaught errors, unhandled rejections
      - CSP violations, resource load errors (blocked scripts/images/frames)
      - fetch / XHR failures
      - bait checks: size/style reads on ad-like elements returning "hidden"
      - timers / eval whose code mentions adblock
      - scripts inserted at runtime (src, or snippet when adblock-related)
      - alert / confirm / prompt calls

*******************************************************************************/

(function pbRecorder() {
'use strict';

const W = self;
const ch = 'PB_CHANNEL_TOKEN';
const Reflect_apply = Reflect.apply;
const { defineProperty, getOwnPropertyDescriptor } = Object;
const KEY_RE = /ad[\s_-]?block|adsbox|adsbygoogle|blocker|bait|fuckadblock|blockadblock|canRunAds|detect/i;
const BAIT_RE = /(?:^|[\s_-])(?:ads?|adv|advert\w*|adsbox|ad-?banner|ad-?unit|adsbygoogle|pub_\d+x\d+|textads?|banner-?ads?|sponsor\w*|ad-?container|ad-?slot|adblock\w*|bait)(?:[\s_-]|$)/i;
let budget = 2000;

const safeStr = v => {
    try {
        if ( typeof v === 'string' ) { return v; }
        if ( v instanceof Error ) { return `${v.name}: ${v.message}\n${(v.stack || '').split('\n').slice(0, 4).join('\n')}`; }
        return JSON.stringify(v)?.slice(0, 500) ?? String(v);
    } catch { return String(v); }
};

const stackHint = ( ) => {
    try {
        const s = new Error().stack.split('\n').slice(3, 6).map(l => l.trim()).join(' | ');
        return s.slice(0, 400);
    } catch { return ''; }
};

const emit = (kind, detail, extra = {}) => {
    if ( budget <= 0 ) { return; }
    budget -= 1;
    try {
        document.dispatchEvent(new CustomEvent(`${ch}:rec`, {
            detail: JSON.stringify({ kind, detail: String(detail).slice(0, 1500), t: Math.round(performance.now()), ...extra }),
        }));
    } catch { }
};

const cloaked = new WeakMap();
const fnToString = Function.prototype.toString;
defineProperty(Function.prototype, 'toString', {
    value: new Proxy(fnToString, {
        apply(target, thisArg, args) {
            const o = cloaked.get(thisArg);
            return Reflect_apply(target, o !== undefined ? o : thisArg, args);
        },
    }),
    writable: true, configurable: true,
});
const wrap = (obj, name, before) => {
    const orig = obj && obj[name];
    if ( typeof orig !== 'function' ) { return; }
    const fake = function() {
        try { before.call(this, arguments); } catch { }
        return Reflect_apply(orig, this, arguments);
    };
    cloaked.set(fake, orig);
    try { obj[name] = fake; } catch { }
};

/******************************************************************************/

wrap(W.console, 'error', args => emit('console.error', Array.from(args).map(safeStr).join(' ')));
wrap(W.console, 'warn', args => emit('console.warn', Array.from(args).map(safeStr).join(' ')));

W.addEventListener('error', ev => {
    const t = ev.target;
    if ( t && t !== W && t.localName ) {
        emit('resource-error', `${t.localName} ${t.src || t.href || ''}`, { bait: BAIT_RE.test(`${t.className} ${t.id}`) });
        return;
    }
    emit('js-error', `${ev.message} @ ${ev.filename}:${ev.lineno}:${ev.colno}`);
}, true);

W.addEventListener('unhandledrejection', ev => emit('unhandled-rejection', safeStr(ev.reason)));

document.addEventListener('securitypolicyviolation', ev => {
    emit('csp-violation', `${ev.violatedDirective} blocked ${ev.blockedURI} (${ev.sourceFile}:${ev.lineNumber})`);
});

for ( const name of [ 'alert', 'confirm', 'prompt' ] ) {
    wrap(W, name, args => emit(`dialog.${name}`, safeStr(args[0]), { stack: stackHint() }));
}

const fetchOrig = W.fetch;
if ( typeof fetchOrig === 'function' ) {
    const fake = function(input) {
        const p = Reflect_apply(fetchOrig, this, arguments);
        let url = '';
        try { url = typeof input === 'string' ? input : input.url; } catch { }
        p.then(r => {
            if ( r.ok === false && r.type !== 'opaque' ) { emit('fetch-status', `${r.status} ${url}`); }
        }, e => emit('fetch-failed', `${url} → ${safeStr(e)}`, { stack: stackHint() }));
        return p;
    };
    cloaked.set(fake, fetchOrig);
    W.fetch = fake;
}

const XP = W.XMLHttpRequest && W.XMLHttpRequest.prototype;
if ( XP ) {
    const urls = new WeakMap();
    wrap(XP, 'open', function(args) { urls.set(this, String(args[1])); });
    wrap(XP, 'send', function() {
        const url = urls.get(this);
        this.addEventListener('error', ( ) => emit('xhr-failed', url));
    });
}

for ( const name of [ 'setTimeout', 'setInterval' ] ) {
    wrap(W, name, args => {
        const fn = args[0];
        let src = '';
        try { src = typeof fn === 'function' ? fnToString.call(fn) : String(fn); } catch { }
        if ( KEY_RE.test(src) ) {
            emit(`timer.${name}`, `${args[1] || 0}ms: ${src.slice(0, 600)}`, { stack: stackHint() });
        }
    });
}

wrap(W, 'eval', args => {
    const s = String(args[0]);
    if ( KEY_RE.test(s) ) { emit('eval', s.slice(0, 800)); }
});

// Bait checks
const hookRead = (proto, prop) => {
    const d = proto && getOwnPropertyDescriptor(proto, prop);
    if ( d === undefined || typeof d.get !== 'function' ) { return; }
    const orig = d.get;
    let n = 0;
    const fake = function() {
        const v = Reflect_apply(orig, this, []);
        if ( n < 60 && (v === 0 || v === null) ) {
            const cls = `${typeof this.className === 'string' ? this.className : ''} ${this.id || ''}`;
            if ( BAIT_RE.test(cls) ) {
                n += 1;
                emit('bait-check', `${prop} = ${v} on <${this.localName} class="${cls.trim()}">`, { stack: stackHint() });
            }
        }
        return v;
    };
    cloaked.set(fake, orig);
    defineProperty(proto, prop, { ...d, get: fake });
};
hookRead(W.HTMLElement?.prototype, 'offsetHeight');
hookRead(W.HTMLElement?.prototype, 'offsetWidth');
hookRead(W.HTMLElement?.prototype, 'offsetParent');
hookRead(W.Element?.prototype, 'clientHeight');

const gcs = W.getComputedStyle;
if ( typeof gcs === 'function' ) {
    let n = 0;
    const fake = function(el) {
        const s = Reflect_apply(gcs, this, arguments);
        try {
            if ( n < 60 && el && (s.display === 'none' || s.visibility === 'hidden') ) {
                const cls = `${typeof el.className === 'string' ? el.className : ''} ${el.id || ''}`;
                if ( BAIT_RE.test(cls) ) {
                    n += 1;
                    emit('bait-check', `getComputedStyle display=${s.display} on <${el.localName} class="${cls.trim()}">`, { stack: stackHint() });
                }
            }
        } catch { }
        return s;
    };
    cloaked.set(fake, gcs);
    W.getComputedStyle = fake;
}

// Runtime-inserted scripts
const mo = new MutationObserver(records => {
    for ( const r of records ) {
        for ( const n of r.addedNodes ) {
            if ( n.localName !== 'script' ) { continue; }
            if ( n.src ) {
                emit('script-inserted', n.src);
            } else if ( KEY_RE.test(n.textContent || '') ) {
                emit('script-inline-adblock', (n.textContent || '').slice(0, 800));
            }
        }
    }
});
mo.observe(document, { childList: true, subtree: true });
setTimeout(( ) => mo.disconnect(), 30000);

emit('recorder-ready', location.href);

})();
