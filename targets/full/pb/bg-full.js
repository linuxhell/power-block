/*  Power Block (full, MV2) - background entry point. GPLv3.
    Loaded by background.html right after uBlock Origin's start.js. */

import { createCore } from './bg-core.js';
import { adapter } from './adapter-full.js';

const core = createCore(adapter);
adapter.setDirectivesProvider(core.computeDirectives);
adapter.refreshInjections();

browser.commands.onCommand.addListener((command, tab) => {
    if ( command === 'pb-open-logger' ) { core.openLogger(tab?.id); }
});
