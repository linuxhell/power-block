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
import { getEnabledRulesets, updateUserRules } from '/js/ruleset-manager.js';
import { getRegisteredContentScripts, registerContentScripts } from '/js/scripting-manager.js';
import { supportsUserScripts } from '/js/ext.js';
import { rulesetConfig } from '/js/config.js';
import { getDefaultFilteringMode, getFilteringMode } from '/js/mode-manager.js';
import { getConsoleOutput, getMatchedRules, isSideloaded } from '/js/debug.js';
import { dnr } from '/js/ext-compat.js';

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
