/*******************************************************************************

    Power Block - anti-adblock defuser (MAIN world, document_start)
    Copyright (C) 2026-present Power Block contributors
    License: GPLv3

    Injected ONLY on hostnames the user explicitly neutralized (button
    "Neutralizar"). Works without the "user scripts" permission, so it is the
    safety net when uBO-style scriptlets can not run.

    What it does:
      1. Fake FuckAdBlock / BlockAdBlock / SniffAdBlock that always report
         "no adblock", locked against overwrite.
      2. Bait elements (class/id like "adsbox", "ad-banner"...) hidden by our
         cosmetic filters report normal sizes/styles to page scripts.
      3. Bait network requests (ads.js, adsbygoogle...) that we block resolve
         as successful for the page (fetch, XHR, <script>/<img> onerror).
      4. Common "canRunAds"-style flags are pre-set.
      5. alert()/confirm() nags about ad blockers are swallowed.
      6. AntiAdBlockCore's rotating first-party fallback loader never loads.
    Everything is wrapped so Function.prototype.toString still looks native.

*******************************************************************************/

(function pbDefuser() {
'use strict';

const W = self;
const { defineProperty, getOwnPropertyDescriptor } = Object;
const Reflect_apply = Reflect.apply;
const ch = 'PB_CHANNEL_TOKEN';

const BAIT_RE = /(?:^|[\s_-])(?:ads?|adv|advert\w*|adsbox|ad-?banner|ad-?unit|adsbygoogle|pub_\d+x\d+|textads?|banner-?ads?|sponsor\w*|ad-?container|ad-?slot|ad-?placeholder|adblock\w*|afs_ads|bait|doubleclick|ad-?zone)(?:[\s_-]|$)/i;
const AD_URL_RE = /googlesyndication\.com|doubleclick\.net|googletagservices\.com|googletagmanager\.com\/gtag\/js\?id=AW|adservice\.google\.|amazon-adsystem\.com|adnxs\.com|criteo\.(?:com|net)|taboola\.com|outbrain\.com|popads\.net|propellerads|exoclick|juicyads|adsterra|\/ads?\.js(?:\?|$)|\/adsbygoogle|\/advert(?:s|isement|ising)?[\/._-]|\/prebid|\/pagead\/|\/ad[-_]?(?:frame|banner|script|loader|block|manager)[\/._-]|[?&](?:ad_?unit|ad_?slot)=|\/(?:fuck|block|sniff)adblock|\/banners?\.js|\/adframe|\/adsense|antiadblockcore|btloader\.com|fundingchoicesmessages|adservice\.google|\/integrator\.js|\/r\/(?:ads|pagead|adframe)\/[a-z]{2}[0-9a-f]{8,14}\.js/i;
const NAG_RE = /ad[\s-]?block|bloqueador|bloqueur|werbeblocker|blocco annunci|disable.+blocker|whitelist/i;

/******************************************************************************/
// toString cloaking

const cloaked = new WeakMap();
const fnToString = Function.prototype.toString;
const toStringProxy = new Proxy(fnToString, {
    apply(target, thisArg, args) {
        const orig = cloaked.get(thisArg);
        return Reflect_apply(target, orig !== undefined ? orig : thisArg, args);
    },
});
cloaked.set(toStringProxy, fnToString);
defineProperty(Function.prototype, 'toString', { value: toStringProxy, writable: true, configurable: true });

const cloak = (fake, orig) => { cloaked.set(fake, orig); return fake; };

const report = (kind, detail) => {
    try {
        document.dispatchEvent(new CustomEvent(`${ch}:defuser`, { detail: JSON.stringify({ kind, detail: String(detail).slice(0, 200) }) }));
    } catch { }
};

/******************************************************************************/
// 1. FuckAdBlock family

function makeAdBlockLib(name) {
    function Lib() {
        this._options = { checkOnLoad: false, resetOnEnd: false };
        this._var = { event: { notDetected: [], detected: [] } };
    }
    const p = Lib.prototype;
    p.setOption = function() { return this; };
    p.check = function() { this.emitEvent(false); return true; };
    p.emitEvent = function(detected) {
        if ( detected === false ) {
            for ( const fn of this._var.event.notDetected ) {
                setTimeout(( ) => { try { fn(); } catch { } }, 1);
            }
        }
        return this;
    };
    p.clearEvent = function() { this._var.event = { notDetected: [], detected: [] }; return this; };
    p.on = function(detected, fn) {
        if ( typeof fn !== 'function' ) { return this; }
        if ( detected ) { this._var.event.detected.push(fn); return this; }
        this._var.event.notDetected.push(fn);
        setTimeout(( ) => { try { fn(); } catch { } }, 1);
        return this;
    };
    p.onDetected = function(fn) { return this.on(true, fn); };
    p.onNotDetected = function(fn) { return this.on(false, fn); };
    defineProperty(Lib, 'name', { value: name });
    return Lib;
}

const lockGlobal = (prop, value) => {
    try {
        const d = getOwnPropertyDescriptor(W, prop);
        if ( d && d.configurable === false ) { return; }
        defineProperty(W, prop, {
            get: cloak(function() { return value; }, function get() {}),
            set: cloak(function() { report('blocked-overwrite', prop); }, function set() {}),
            configurable: false,
        });
    } catch { }
};

for ( const [ ctor, inst ] of [ [ 'FuckAdBlock', 'fuckAdBlock' ], [ 'BlockAdBlock', 'blockAdBlock' ], [ 'SniffAdBlock', 'sniffAdBlock' ] ] ) {
    const Lib = makeAdBlockLib(ctor);
    lockGlobal(ctor, Lib);
    lockGlobal(inst, new Lib());
}

/******************************************************************************/
// 4. Flags used by "ads.js" bait detectors

const softSet = (prop, value) => {
    try {
        if ( prop in W ) { return; }
        defineProperty(W, prop, { value, writable: true, configurable: true });
    } catch { }
};
// AntiAdBlockCore: its inline bootstrap does `if (__tlm || __tlx) return`
// before loading the fallback copy from a rotating first-party path.
lockGlobal('__tlx', true);
softSet('canRunAds', true);
softSet('canShowAds', true);
softSet('isAdBlockActive', false);
softSet('adblockDetected', false);
softSet('adBlockDetected', false);
softSet('adsBlocked', false);
try {
    if ( W.adsbygoogle === undefined ) {
        const a = [];
        a.loaded = true;
        a.push = cloak(function() { return 1; }, Array.prototype.push);
        W.adsbygoogle = a;
    }
} catch { }

/******************************************************************************/
// 2. Bait elements

const isBait = el => {
    try {
        const cls = typeof el.className === 'string' ? el.className : (el.getAttribute && el.getAttribute('class')) || '';
        return BAIT_RE.test(cls) || BAIT_RE.test(el.id || '');
    } catch { return false; }
};

const hookGetter = (proto, prop, spoof) => {
    const d = getOwnPropertyDescriptor(proto, prop);
    if ( d === undefined || typeof d.get !== 'function' ) { return; }
    const orig = d.get;
    const fake = cloak(function() {
        const v = Reflect_apply(orig, this, []);
        if ( v !== 0 && v !== null ) { return v; }
        if ( isBait(this) === false ) { return v; }
        report('bait-spoofed', `${prop} on ${this.localName}.${this.className || this.id}`);
        return spoof(this);
    }, orig);
    defineProperty(proto, prop, { ...d, get: fake });
};

const HE = W.HTMLElement && W.HTMLElement.prototype;
const EP = W.Element && W.Element.prototype;
if ( HE ) {
    hookGetter(HE, 'offsetHeight', ( ) => 10);
    hookGetter(HE, 'offsetWidth', ( ) => 10);
    hookGetter(HE, 'offsetParent', ( ) => document.body);
}
if ( EP ) {
    hookGetter(EP, 'clientHeight', ( ) => 10);
    hookGetter(EP, 'clientWidth', ( ) => 10);
    const gbcr = EP.getBoundingClientRect;
    if ( typeof gbcr === 'function' ) {
        EP.getBoundingClientRect = cloak(function() {
            const r = Reflect_apply(gbcr, this, arguments);
            if ( r.width !== 0 || r.height !== 0 || isBait(this) === false ) { return r; }
            return new DOMRect(r.x, r.y, 10, 10);
        }, gbcr);
    }
}

const gcs = W.getComputedStyle;
if ( typeof gcs === 'function' ) {
    const spoofed = { display: 'block', visibility: 'visible', opacity: '1', height: '10px', width: '10px', '-moz-binding': 'none' };
    W.getComputedStyle = cloak(function getComputedStyle(el) {
        const style = Reflect_apply(gcs, this, arguments);
        if ( el instanceof Element === false || isBait(el) === false ) { return style; }
        if ( style.display !== 'none' && style.visibility !== 'hidden' ) { return style; }
        report('bait-spoofed', `getComputedStyle on ${el.localName}.${el.className || el.id}`);
        return new Proxy(style, {
            get(target, prop) {
                if ( prop === 'getPropertyValue' ) {
                    return name => Object.hasOwn(spoofed, name) ? spoofed[name] : target.getPropertyValue(name);
                }
                if ( typeof prop === 'string' && Object.hasOwn(spoofed, prop) ) { return spoofed[prop]; }
                const v = Reflect.get(target, prop, target);
                return typeof v === 'function' ? v.bind(target) : v;
            },
        });
    }, gcs);
}

/******************************************************************************/
// 3. Bait network requests

const urlOf = input => {
    try {
        if ( typeof input === 'string' ) { return input; }
        if ( input instanceof W.Request ) { return input.url; }
        return String(input);
    } catch { return ''; }
};

const fetchOrig = W.fetch;
if ( typeof fetchOrig === 'function' ) {
    W.fetch = cloak(function fetch(input) {
        const p = Reflect_apply(fetchOrig, this, arguments);
        const url = urlOf(input);
        if ( AD_URL_RE.test(url) === false ) { return p; }
        return p.catch(( ) => {
            report('fetch-spoofed', url);
            return new Response('', { status: 200, statusText: 'OK', headers: { 'content-type': 'text/javascript' } });
        });
    }, fetchOrig);
}

const XHR = W.XMLHttpRequest;
if ( XHR ) {
    const xp = XHR.prototype;
    const openOrig = xp.open, sendOrig = xp.send;
    const urls = new WeakMap();
    xp.open = cloak(function open(method, url) {
        urls.set(this, urlOf(url));
        return Reflect_apply(openOrig, this, arguments);
    }, openOrig);
    xp.send = cloak(function send() {
        const url = urls.get(this) || '';
        if ( AD_URL_RE.test(url) === false ) { return Reflect_apply(sendOrig, this, arguments); }
        report('xhr-spoofed', url);
        const xhr = this;
        const props = { readyState: 4, status: 200, statusText: 'OK', responseText: '', response: '', responseURL: url };
        for ( const [ k, v ] of Object.entries(props) ) {
            try { defineProperty(xhr, k, { value: v, configurable: true }); } catch { }
        }
        setTimeout(( ) => {
            for ( const type of [ 'readystatechange', 'load', 'loadend' ] ) {
                try { xhr.dispatchEvent(new Event(type)); } catch { }
            }
        }, 1);
    }, sendOrig);
}

// Element error events for blocked bait resources: turn them into "load"
W.addEventListener('error', ev => {
    const t = ev.target;
    if ( t === W || t instanceof Element === false ) { return; }
    const tag = t.localName;
    if ( tag !== 'script' && tag !== 'img' && tag !== 'link' && tag !== 'iframe' ) { return; }
    const url = t.src || t.href || '';
    if ( AD_URL_RE.test(url) === false && isBait(t) === false ) { return; }
    ev.stopImmediatePropagation();
    report('error-to-load', url);
    setTimeout(( ) => { try { t.dispatchEvent(new Event('load')); } catch { } }, 1);
}, true);

/******************************************************************************/
// 6. AntiAdBlockCore rotating first-party fallback loader
//    (/i3mn68/chunk.<16hex>.js?ver=6.5.0 and its daily-changing variants).
//    Newer bootstraps no longer honour window.__tlx, so the fallback is
//    stopped by URL: the script fails to load, the bootstrap tries its other
//    candidates, gives up and remembers that for a while.

const FALLBACK_RE = /^\/[a-z0-9][0-9][a-z0-9]{2}[0-9][a-z0-9]\/[^\/?]*[0-9a-f]{16}[^\/?]*\?(?:ver|version|src)=/;
const isFallbackLoader = value => {
    let u;
    try { u = new URL(String(value), document.baseURI); } catch { return false; }
    const page = location.hostname.replace(/^www\./, '');
    if ( u.hostname !== page && u.hostname.endsWith(`.${page}`) === false && u.hostname !== location.hostname ) { return false; }
    return FALLBACK_RE.test(u.pathname + u.search);
};
const DEAD_SRC = 'about:invalid#pb-blocked';

//    Since 2026-12-29 the fallback also hides behind ordinary looking
//    WordPress paths (/wp-includes/js/dist/…/panel-settings.min.js?ver=…),
//    so no URL pattern can tell it apart. Two answers:
//    a) Bootstrap and loader both stop when <html> carries a 7-character
//       `_xxxxxx` expando equal to location.href ("already running here").
//       Dropped by the 2026-12-31 bootstrap, whose key is a salted hash.
const markRunning = ( ) => {
    const root = document.documentElement;
    if ( root === null ) { return false; }
    const key = '_' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0');
    try {
        defineProperty(root, key, { get: ( ) => location.href, enumerable: true, configurable: true });
    } catch { }
    return true;
};
if ( markRunning() === false ) {
    const mo = new MutationObserver(( ) => { if ( markRunning() ) { mo.disconnect(); } });
    mo.observe(document, { childList: true });
}

//    b) The bootstrap scrambles its candidate paths (`/${`w`}p${`-`}…`, since
//       2026-12-31 (('/w')+('p-')+…)). A script URL that an inline script
//       contains only in such a form is the fallback loader.
const SCRAMBLE_RE = /\$\{\s*[`'"]|[`'"][\s)]*\+[\s(]*[`'"]/g;
const unscrambled = new WeakMap();
const isScrambledCandidate = u => {
    const path = u.pathname + u.search;
    for ( const s of document.scripts ) {
        if ( s.hasAttribute('src') ) { continue; }
        let entry = unscrambled.get(s);
        if ( entry === undefined ) {
            const raw = s.text;
            const hits = raw.length < 200000 ? raw.match(SCRAMBLE_RE) : null;
            entry = hits !== null && hits.length >= 40
                ? { raw, plain: raw.replace(/[`'"${}()+\s]/g, '') }
                : null;
            // text may still be streaming in while the parser is at work
            if ( entry !== null || document.readyState !== 'loading' ) { unscrambled.set(s, entry); }
        }
        if ( entry && entry.plain.includes(path) && entry.raw.includes(path) === false ) { return true; }
    }
    return false;
};

//    c) Whatever the scrambling: on AntiAdBlockCore pages, a same-site script
//       requested by the page's own inline code whose file name is nowhere to
//       be read in the page is being hidden on purpose. Ordinary inline code
//       has the file name in a string or in a data- attribute, and scripts
//       requested by external files (bundlers, plugins) are left alone.
const selfURL = ((new Error().stack || '').match(/[\w-]+:\/\/[^\s)]+?(?=:\d+:\d+)/) || [])[0];
const calledByInlineCode = ( ) => {
    const pageURL = location.href.replace(/#.*$/, '');
    const limit = Error.stackTraceLimit;
    let stack = '';
    try {
        Error.stackTraceLimit = 50;
        stack = String(new Error().stack || '');
    } catch { }
    try { Error.stackTraceLimit = limit; } catch { }
    const urls = (stack.match(/[\w-]+:\/\/[^\s)]+?(?=:\d+(?::\d+)?)/g) || [])
        .map(v => v.replace(/#.*$/, ''))
        .filter(v => v !== selfURL && /^https?:/.test(v));
    return urls.length !== 0 && urls.every(v => v === pageURL);
};
const isHiddenCandidate = u => {
    if ( document.querySelector('meta[name="antiadblockcore-verification" i]') === null ) { return false; }
    // Without extension: `name + '.js'` is common in honest code
    const name = u.pathname.slice(u.pathname.lastIndexOf('/') + 1).replace(/(.)\..*$/, '$1');
    if ( name === '' || calledByInlineCode() === false ) { return false; }
    const root = document.documentElement;
    return root !== null && root.outerHTML.includes(name) === false;
};

const isLoader = value => {
    if ( isFallbackLoader(value) ) { return true; }
    try {
        const u = new URL(String(value), document.baseURI);
        const page = location.hostname.replace(/^www\./, '');
        if ( u.hostname !== page && u.hostname.endsWith(`.${page}`) === false ) { return false; }
        if ( u.pathname.length < 8 ) { return false; }
        return isScrambledCandidate(u) || isHiddenCandidate(u);
    } catch { }
    return false;
};
try {
    const proto = HTMLScriptElement.prototype;
    const desc = getOwnPropertyDescriptor(proto, 'src');
    if ( desc && desc.set ) {
        defineProperty(proto, 'src', {
            ...desc,
            set: cloak(function(v) {
                if ( isLoader(v) ) { report('fallback-loader-blocked', v); v = DEAD_SRC; }
                return Reflect_apply(desc.set, this, [ v ]);
            }, desc.set),
        });
    }
    const setAttr = Element.prototype.setAttribute;
    Element.prototype.setAttribute = cloak(function(name, value) {
        if ( this instanceof HTMLScriptElement && String(name).toLowerCase() === 'src' && isLoader(value) ) {
            report('fallback-loader-blocked', value);
            value = DEAD_SRC;
        }
        return Reflect_apply(setAttr, this, [ name, value ]);
    }, setAttr);
} catch { }

/******************************************************************************/
// 5. Nag dialogs

for ( const name of [ 'alert', 'confirm' ] ) {
    const orig = W[name];
    if ( typeof orig !== 'function' ) { continue; }
    W[name] = cloak(function(msg) {
        if ( NAG_RE.test(String(msg)) ) {
            report('dialog-blocked', msg);
            return name === 'confirm' ? false : undefined;
        }
        return Reflect_apply(orig, this, arguments);
    }, orig);
}

})();
