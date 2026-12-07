/*  Power Block Lite - service worker entry point. GPLv3.
    Loads the untouched uBO Lite background, then the Power Block core. */

import '/js/background.js';
import { createCore } from './bg-core.js';
import { adapter } from './adapter-lite.js';
import { registerContentScripts } from '/js/scripting-manager.js';
import { initLang, t } from './i18n.js';

const core = createCore(adapter);

// Hook called by uBOL's registerContentScripts() (see tools/patches-lite.mjs)
globalThis.pbContentScripts = async context => {
    try {
        context.toAdd.push(...await core.computeDirectives());
    } catch (e) {
        core.logEvent({ src: 'ext', level: 'error', msg: `pbContentScripts: ${e}` });
    }
};

// "Meus filtros" edited by hand in the dashboard: resync defusers
chrome.storage.onChanged.addListener((changes, area) => {
    if ( area !== 'local' ) { return; }
    if ( changes.sandboxFilters === undefined ) { return; }
    registerContentScripts();
});

/******************************************************************************/
// Context menu: picker works even where sites disable right click via
// keyboard shortcut; this entry is a second door.

const PICKER_FILES = [
    '/js/scripting/css-procedural-api.js',
    '/js/scripting/tool-overlay.js',
    '/js/scripting/picker.js',
];

async function setupMenus() {
    await initLang();
    chrome.contextMenus.removeAll(( ) => {
        chrome.contextMenus.create({ id: 'pb-picker', title: t('m.picker'), contexts: [ 'all' ], documentUrlPatterns: [ 'http://*/*', 'https://*/*' ] });
        chrome.contextMenus.create({ id: 'pb-zapper', title: t('m.zapper'), contexts: [ 'all' ], documentUrlPatterns: [ 'http://*/*', 'https://*/*' ] });
        chrome.contextMenus.create({ id: 'pb-logger', title: t('m.collector'), contexts: [ 'action', 'all' ] });
    });
}
adapter.onLangChanged = setupMenus;
chrome.runtime.onInstalled.addListener(setupMenus);
chrome.runtime.onStartup.addListener(setupMenus);

chrome.contextMenus.onClicked.addListener((info, tab) => {
    if ( tab?.id === undefined ) { return; }
    switch ( info.menuItemId ) {
    case 'pb-picker':
        chrome.scripting.executeScript({ files: PICKER_FILES, target: { tabId: tab.id } });
        break;
    case 'pb-zapper':
        chrome.scripting.executeScript({
            files: [ '/js/scripting/tool-overlay.js', '/js/scripting/zapper.js' ],
            target: { tabId: tab.id },
        });
        break;
    case 'pb-logger':
        core.openLogger(tab.id);
        break;
    }
});

chrome.commands.onCommand.addListener((command, tab) => {
    if ( command === 'pb-open-logger' ) { core.openLogger(tab?.id); }
});
