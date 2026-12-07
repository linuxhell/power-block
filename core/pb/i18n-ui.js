/*  Power Block - makes uBO / uBO Lite's own UI follow the language chosen in
    Power Block (pt-BR, English, 简体中文) instead of the browser language.
    GPLv3. Imported by the patched js/i18n.js of the upstream builds. */

import { getLang } from './i18n.js';

const cache = new Map();

function loadSync(lang) {
    if ( cache.has(lang) ) { return cache.get(lang); }
    let dict = null;
    try {
        const xhr = new XMLHttpRequest();
        xhr.open('GET', `/_locales/${lang}/messages.json`, false);
        xhr.send();
        dict = JSON.parse(xhr.responseText);
    } catch {
    }
    cache.set(lang, dict);
    return dict;
}

function format(entry, subs) {
    let msg = entry.message || '';
    const list = subs === undefined ? [] : Array.isArray(subs) ? subs : [ subs ];
    if ( entry.placeholders ) {
        msg = msg.replace(/\$([A-Za-z0-9_@]+)\$/g, (m, name) => {
            const ph = entry.placeholders[name.toLowerCase()] || entry.placeholders[name];
            if ( ph === undefined ) { return m; }
            return ph.content.replace(/\$(\d)/g, (mm, i) => list[i - 1] ?? '');
        });
    }
    msg = msg.replace(/\$(\d)/g, (m, i) => list[i - 1] ?? '');
    return msg.replace(/\$\$/g, '$');
}

export function wrapNativeI18n(native) {
    if ( typeof XMLHttpRequest === 'undefined' ) { return native; }
    const lang = getLang();
    const dict = loadSync(lang);
    const fallback = lang === 'en' ? null : loadSync('en');
    if ( dict === null ) { return native; }
    return {
        getMessage(key, subs) {
            if ( typeof key !== 'string' ) { return ''; }
            if ( key === '@@ui_locale' ) { return lang; }
            if ( key.startsWith('@@') ) { return native.getMessage(key, subs); }
            const entry = dict[key] || dict[key.toLowerCase()] || fallback?.[key];
            if ( entry === undefined ) { return native.getMessage(key, subs); }
            return format(entry, subs);
        },
        getUILanguage: ( ) => lang.replace('_', '-'),
        getAcceptLanguages: (...a) => native.getAcceptLanguages(...a),
        detectLanguage: (...a) => native.detectLanguage(...a),
    };
}
