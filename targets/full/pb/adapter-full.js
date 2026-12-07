/*  Power Block (full, MV2) - adapter between the Power Block core and
    uBlock Origin. GPLv3. Uses uBO's own background modules (same instances
    as uBO's start.js), so "Meus filtros" are uBO's regular "My filters". */

import µb from '/js/background.js';
import { FilteringContext } from '/js/filtering-context.js';

const webext = globalThis.browser;
let directivesProvider = async ( ) => [];

export const adapter = {
    flavor: 'full',
    cosmeticInUserFilters: true,

    setDirectivesProvider(fn) { directivesProvider = fn; },

    async getUserFiltersText() {
        const details = await µb.loadUserFilters();
        return details?.content || '';
    },

    async setUserFiltersText(text) {
        await µb.saveUserFilters(text);
        if ( µb.selectedFilterLists.includes(µb.userFiltersPath) === false ) {
            await µb.applyFilterListSelection({ toSelect: [ µb.userFiltersPath ], merge: true });
        }
        await µb.loadFilterLists();
    },

    async addCosmetic() {},
    async removeCosmetic() {},

    // Power Block's own content scripts (detector, defuser, ...) are
    // registered with the scripting API; uBO itself does not use it.
    async refreshInjections() {
        const directives = [
            {
                id: 'pb-probe',
                js: [ '/pb/probe-main.js' ],
                matches: [ 'http://*/*', 'https://*/*' ],
                world: 'MAIN',
                runAt: 'document_idle',
            },
            {
                id: 'pb-detector',
                js: [ '/pb/signatures.js', '/pb/content-common.js', '/pb/detector.js' ],
                matches: [ 'http://*/*', 'https://*/*' ],
                runAt: 'document_idle',
            },
            ...await directivesProvider(),
        ];
        try {
            const current = await webext.scripting.getRegisteredContentScripts();
            const ids = current.map(s => s.id).filter(id => id.startsWith('pb-'));
            if ( ids.length ) { await webext.scripting.unregisterContentScripts({ ids }); }
            await webext.scripting.registerContentScripts(directives);
        } catch (e) {
            console.error('[Power Block] registerContentScripts', e);
        }
    },

    supportsScriptlets() {
        return true;
    },

    // Which filter blocked this request? (shown in the logger / report)
    describeBlock(d) {
        try {
            const fctxt = new FilteringContext();
            fctxt.setURL(d.url);
            fctxt.setType(d.type || '');
            fctxt.setDocOriginFromURL(d.originUrl || d.documentUrl || '');
            const snfe = µb.staticNetFilteringEngine;
            const r = snfe.matchRequest(fctxt);
            if ( r === 0 ) { return; }
            const raw = snfe.toLogData().raw;
            return { text: raw, list: 'uBlock Origin', allow: r === 2 };
        } catch {
        }
    },

    async getDiagnosticState(tabId, hostname) {
        let netSwitch = null;
        try {
            const tab = await webext.tabs.get(tabId);
            netSwitch = µb.getNetFilteringSwitch(tab.url);
        } catch { }
        let myFilters = '';
        try { myFilters = (await µb.loadUserFilters()).content; } catch { }
        const lists = {};
        for ( const key of µb.selectedFilterLists ) {
            const e = µb.availableFilterLists[key] || {};
            lists[key] = { title: e.title, entryCount: e.entryCount, entryUsedCount: e.entryUsedCount, lastUpdate: e.writeTime };
        }
        let registered = [];
        try { registered = (await webext.scripting.getRegisteredContentScripts()).map(s => s.id); } catch { }
        return {
            flavor: 'full',
            version: webext.runtime.getManifest().version,
            upstream: 'uBlock Origin',
            userAgent: navigator.userAgent,
            hostname,
            filteringEnabledOnPage: netSwitch,
            userSettings: µb.userSettings,
            hiddenSettings: µb.hiddenSettings,
            selectedFilterLists: lists,
            dynamicRules: µb.permanentFirewall?.toString?.().split('\n').slice(0, 500),
            trustedSites: µb.arrayFromWhitelist?.(µb.netWhitelist)?.slice(0, 500),
            registeredContentScripts: registered,
            myFilters,
        };
    },
};
