/*  Power Block - language selector injected in the dashboard settings. GPLv3 */
import { langSelect, t } from './i18n.js';

(async ( ) => {
    for ( const el of document.querySelectorAll('[data-pb-i18n]') ) {
        el.textContent = t(el.dataset.pbI18n);
    }
    const host = document.querySelector('section[data-pane="settings"]') || document.body;
    const box = document.createElement('div');
    box.className = 'pb-lang-box';
    box.style.cssText = 'margin: 0 0 1.5em 0;';
    const h = document.createElement('h3');
    h.textContent = `${t('lang.label')} — Power Block`;
    const sel = await langSelect(( ) => {
        // the whole extension follows: reload every extension page
        location.reload();
    });
    sel.style.cssText = 'font: inherit; padding: 4px 8px;';
    box.append(h, sel);
    host.prepend(box);
})();
