/*  Power Block Lite - adapter between the Power Block core and uBO Lite.
    GPLv3. Imports uBO Lite's own modules (same module instances as its
    service worker) so every change goes through the regular uBOL pipeline. */

import {
    addCustomFilters,
    customFiltersFromHostname,
    getSandboxFilters,
    removeCustomFilters,
    setSandboxFilters,
} from '/js/filter-manager.js';
import { registerUserScripts, updateCompiledFilters } from '/js/compiled-filters.js';
import { getEnabledRulesets, getRulesetDetails, updateUserRules } from '/js/ruleset-manager.js';
import { getRegisteredContentScripts, registerContentScripts } from '/js/scripting-manager.js';
import { supportsUserScripts } from '/js/ext.js';
import { rulesetConfig } from '/js/config.js';
import { getDefaultFilteringMode, getFilteringMode } from '/js/mode-manager.js';
import { getConsoleOutput, getMatchedRules, isSideloaded } from '/js/debug.js';
import { dnr } from '/js/ext-compat.js';

// Human-readable text for a DNR rule (uBOL keeps no original filter text)
export function ruleToText(rule) {
    if ( rule instanceof Object === false ) { return '?'; }
    const c = rule.condition || {};
    const more = (list, n = 3) => list.length > n ? `${list.slice(0, n).join('|')}|…(+${list.length - n})` : list.join('|');
    let s = c.regexFilter ? `/${c.regexFilter}/`
        : c.urlFilter ? c.urlFilter
        : c.requestDomains ? more(c.requestDomains.map(d => `||${d}^`))
        : '*';
    const opts = [];
    if ( c.resourceTypes ) { opts.push(c.resourceTypes.join(',')); }
    if ( c.excludedResourceTypes ) { opts.push(c.excludedResourceTypes.map(x => `~${x}`).join(',')); }
    if ( c.domainType ) { opts.push(c.domainType === 'thirdParty' ? '3p' : '1p'); }
    if ( c.initiatorDomains ) { opts.push(`domain=${more(c.initiatorDomains)}`); }
    if ( c.excludedInitiatorDomains ) { opts.push(`domain=${more(c.excludedInitiatorDomains.map(d => `~${d}`))}`); }
    const a = rule.action || {};
    if ( a.type === 'allow' || a.type === 'allowAllRequests' ) { s = `@@${s}`; }
    if ( a.type === 'redirect' ) {
        const r = a.redirect || {};
        opts.push(`redirect=${(r.extensionPath || r.url || (r.transform ? 'transform' : '…')).split('/').pop()}`);
    }
    if ( a.type === 'modifyHeaders' ) { opts.push('modifyHeaders'); }
    if ( a.type === 'upgradeScheme' ) { opts.push('upgrade'); }
    return opts.length ? `${s}$${opts.join(',')}` : s;
}

const rulesetCache = new Map();
let rulesetNames = null;

async function loadRuleset(id) {
    if ( rulesetCache.has(id) ) { return rulesetCache.get(id); }
    const p = (async ( ) => {
        let rules = [];
        if ( id === '_dynamic' ) {
            rules = await dnr.getDynamicRules();
        } else if ( id === '_session' ) {
            rules = await dnr.getSessionRules();
        } else {
            const r = await fetch(`/rulesets/main/${id}.json`);
            rules = await r.json();
        }
        const map = new Map();
        for ( const rule of rules ) { map.set(rule.id, rule); }
        return map;
    })();
    rulesetCache.set(id, p);
    // dynamic rules change when the user creates rules: do not cache long
    if ( id === '_dynamic' || id === '_session' ) { setTimeout(( ) => rulesetCache.delete(id), 3000); }
    return p;
}

const broadcast = msg => chrome.runtime.sendMessage(msg).catch(( ) => {});

export const adapter = {
    flavor: 'lite',
    cosmeticInUserFilters: false,

    getUserFiltersText() {
        return getSandboxFilters();
    },

    async setUserFiltersText(text) {
        await setSandboxFilters(text);
        await updateCompiledFilters();
        await Promise.all([ registerUserScripts(), updateUserRules() ]);
        broadcast({ what: 'pb:filtersChanged' });
    },

    async addCosmetic(host, selectors) {
        const modified = await addCustomFilters(host, selectors);
        if ( modified ) { await registerContentScripts(); }
    },

    async removeCosmetic(host, selectors) {
        const modified = await removeCustomFilters(host, selectors);
        if ( modified ) { await registerContentScripts(); }
    },

    // uBOL re-registers every content script in one pass; Power Block's
    // scripts are added through the hook patched into scripting-manager.js
    refreshInjections() {
        return registerContentScripts();
    },

    async describeRule(rulesetId, ruleId) {
        if ( rulesetNames === null ) {
            rulesetNames = new Map();
            try {
                for ( const d of (await getRulesetDetails()).values() ) { rulesetNames.set(d.id, d.name); }
            } catch { }
        }
        const map = await loadRuleset(rulesetId);
        const rule = map.get(ruleId);
        const list = rulesetId === '_dynamic' ? 'Meus filtros / My filters'
            : rulesetId === '_session' && ruleId >= 7000000 ? 'Prévia / Preview / 预览'
            : rulesetNames.get(rulesetId) || rulesetId;
        const text = rule ? ruleToText(rule) : `${rulesetId}/${ruleId}`;
        return { text, list, id: `${rulesetId}/${ruleId}`, allow: /^@@/.test(text), mine: rulesetId === '_dynamic' };
    },

    // Free the big ruleset JSON files when nobody looks at the collector
    onLoggerStateChanged(active) {
        if ( active === false ) { rulesetCache.clear(); }
    },

    // Preview = DNR session rule: instant, no recompilation, gone on restart
    async applyTempRule(rule) {
        const id = 7000000 + Math.floor(Math.random() * 900000);
        const condition = {};
        if ( rule.url ) {
            condition.urlFilter = `|${rule.url}`;
        } else {
            condition.requestDomains = [ rule.host ];
        }
        if ( rule.site ) { condition.initiatorDomains = [ rule.site ]; }
        if ( rule.type ) { condition.resourceTypes = [ rule.type ]; }
        const action = rule.kind === 'allow' ? { type: 'allow' } : { type: 'block' };
        if ( rule.kind === 'allow' ) {
            condition.resourceTypes = condition.resourceTypes ||
                [ 'sub_frame', 'stylesheet', 'script', 'image', 'font', 'object', 'xmlhttprequest', 'ping', 'media', 'websocket', 'other' ];
        }
        await dnr.updateSessionRules({ addRules: [ { id, priority: 3000000, action, condition } ] });
        rulesetCache.delete('_session');
        return { id };
    },

    async removeTempRule(handle) {
        if ( handle?.id === undefined ) { return; }
        await dnr.updateSessionRules({ removeRuleIds: [ handle.id ] }).catch(( ) => {});
        rulesetCache.delete('_session');
    },

    supportsScriptlets() {
        return supportsUserScripts();
    },

    async getDiagnosticState(tabId, hostname) {
        const settled = async p => { try { return await p; } catch (e) { return `error: ${e}`; } };
        const [
            enabledRulesets, mode, defaultMode, scripts, dynamicRules, sessionRules,
            sandbox, custom, matched, self,
        ] = await Promise.all([
            settled(getEnabledRulesets()),
            settled(hostname ? getFilteringMode(hostname) : null),
            settled(getDefaultFilteringMode()),
            settled(getRegisteredContentScripts()),
            settled(dnr.getDynamicRules()),
            settled(dnr.getSessionRules()),
            settled(getSandboxFilters()),
            settled(hostname ? customFiltersFromHostname(hostname) : []),
            settled(typeof tabId === 'number' ? getMatchedRules(tabId) : []),
            settled(chrome.management.getSelf()),
        ]);
        let userScriptsList = [];
        try { userScriptsList = (await chrome.userScripts.getScripts()).map(s => s.id); } catch { }
        return {
            flavor: 'lite',
            version: chrome.runtime.getManifest().version,
            upstream: 'uBO Lite',
            installType: self?.installType,
            userAgent: navigator.userAgent,
            sideloaded: isSideloaded,
            config: rulesetConfig,
            enabledRulesets,
            filteringMode: { hostname, mode, defaultMode, names: [ 'nenhuma', 'básica', 'otimizada', 'completa' ] },
            userScriptsAvailable: supportsUserScripts(),
            registeredContentScripts: scripts,
            registeredUserScripts: userScriptsList,
            dynamicRules: Array.isArray(dynamicRules) ? { count: dynamicRules.length, rules: dynamicRules.slice(0, 500) } : dynamicRules,
            sessionRules: Array.isArray(sessionRules) ? { count: sessionRules.length, rules: sessionRules.slice(0, 500) } : sessionRules,
            myFilters: sandbox || '',
            customCosmeticForHost: custom,
            matchedRules: matched,
            ubolConsole: getConsoleOutput(),
        };
    },
};
