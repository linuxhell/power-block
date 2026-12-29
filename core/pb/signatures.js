/*******************************************************************************

    Power Block - anti-adblock signature database
    Copyright (C) 2026-present Power Block contributors
    License: GPLv3 (see LICENSE)

    Each signature describes how to RECOGNIZE an anti-adblock system and how
    to NEUTRALIZE it. Signatures are shared by:
      - the content-side detector (isolated world, never visible to the page)
      - the background (to build the "Neutralizar" rules)

    Fields:
      id, name, vendor, url        identification shown to the user
      meta     : CSS selectors for <meta> verification tags
      scriptSrc: regex sources tested against <script src> and resource URLs
      inline   : regex sources tested against inline <script> text
      babLike  : token list scored like uBO's prevent-bab heuristic
      globals  : window properties checked in the page (MAIN world)
      dom      : CSS selectors whose presence is strong evidence
      weight   : how strong each evidence kind is (0..1)
      neutralize:
        network   : uBO-syntax network filters (domain= is appended)
        scriptlets: uBO scriptlet calls, become `host##+js(...)`
        cosmetic  : CSS selectors hidden on the host
        hard      : true when the vendor is known to be hard to defeat

*******************************************************************************/

(function(root) {

if ( root.pbSignatures ) { return; }

const signatures = [
    {
        id: 'antiadblockcore',
        name: 'AntiAdBlockCore',
        vendor: 'antiadblockcore.com',
        url: 'https://antiadblockcore.com/',
        meta: [ 'meta[name="antiadblockcore-verification" i]' ],
        // First-party delivery seen on filecatchers.com / fcportables.com:
        //   https://qbp5y.filecatchers.com/e27011346afc2e5b.min.js?ver=3.7.1
        //   https://z9snqc.fcportables.com/4245c2/4b7ea0/main.fb71facc6f58dac3.min.js
        // with baits on the same host: /r/ads/sq….js, /r/pagead/sw….js, /r/adframe/wl….js
        scriptSrc: [ 'antiadblockcore\\.com', '/aabc[-_.]?(?:loader|core|detect)', 'antiadblockcore' ],
        // Only counted when served from a random-looking subdomain of the
        // site itself (avoids matching ordinary hashed CDN bundles)
        scriptSrcFirstParty: [
            '^https?://[a-z0-9]{4,8}\\.[^/]+/[0-9a-f]{6}/[0-9a-f]{6}/main\\.[0-9a-f]{16}\\.mjs(?:[?#]|$)',
            '^https?://[a-z0-9]{4,8}\\.[^/]+/(?:[0-9a-f]{6}/[0-9a-f]{6}/main\\.)?[0-9a-f]{16}\\.min\\.js',
            '^https?://[a-z0-9]{4,8}\\.[^/]+/r/(?:ads|pagead|adframe)/[a-z]{2}[0-9a-f]{8,14}\\.js',
        ],
        inline: [ 'antiadblockcore', 'AntiAdBlockCore', '\\baabc(?:Config|_cfg|Detect)' ],
        globals: [ 'AntiAdBlockCore', 'antiAdBlockCore', 'aabcConfig', '__aabc', '__tlm', '__tlx' ],
        // Wall host: <C40B-CD6AB data-c40bcd6ab-h> appended to <html>, closed shadow root
        customDom: 'aabcHost',
        dom: [ '[id^="aabc-" i]', '[class*="aabc-" i]', '[id*="antiadblockcore" i]' ],
        neutralize: {
            network: [
                '||antiadblockcore.com^',
                // Rotating first-party fallback loader (changes daily), e.g.
                // /i3mn68/chunk.f60206d74150649e.js?ver=6.5.0
                // /n7nv6s/polyfill.<16hex>.js?ver=5.9.2
                // /<6>/main-<16hex>.min.js, /<6>/<16hex>_Bundle.js?version=,
                // /<6>/core.<16hex>.mjs?src=/cdn-cgi/…, /<6>/<16hex>?ver=
                '/^https?:\\/\\/[^\\/]+\\/[a-z0-9][0-9][a-z0-9]{2}[0-9][a-z0-9]\\/[^\\/?]*[0-9a-f]{16}[^\\/?]*\\?(?:ver|version|src)=/$script',
            ],
            // block the site's own CNAME'd loader host found as evidence
            blockScriptHosts: true,
            // The inline bootstrap re-loads AntiAdBlockCore from a rotating
            // first-party path when the CNAME loader is blocked (which uBO's
            // own lists already do) — that fallback is why uBO "fails" on
            // filecatchers/fcportables. Old bootstraps bail out when
            // window.__tlx exists; newer ones (2026-12-21) only trust an
            // expando set by the loader on its own <script>, so the fallback
            // is also blocked by URL (network rule above + defuser hook).
            // Since 2026-12-29 (fcportables.com) the fallback poses as normal
            // WordPress files, so the defuser stops the bootstrap itself.
            scriptlets: [
                'set-constant, __tlx, true',
                'abort-current-script, document.createElement, antiadblockcore',
            ],
            cosmetic: [ '[id^="aabc-"]', '[class^="aabc-"]' ],
        },
    },
    {
        id: 'fuckadblock',
        name: 'FuckAdBlock',
        vendor: 'sitexw/FuckAdBlock',
        url: 'https://github.com/sitexw/FuckAdBlock',
        scriptSrc: [ 'fuckadblock' ],
        inline: [ 'fuckAdBlock', 'FuckAdBlock' ],
        globals: [ 'fuckAdBlock', 'FuckAdBlock' ],
        neutralize: {
            network: [ '/fuckadblock$script,redirect=nofab.js' ],
            scriptlets: [ 'set-constant, fuckAdBlock._options.checkOnLoad, false' ],
        },
    },
    {
        id: 'blockadblock',
        name: 'BlockAdBlock',
        vendor: 'sitexw/BlockAdBlock',
        url: 'https://github.com/sitexw/BlockAdBlock',
        scriptSrc: [ 'blockadblock' ],
        inline: [ 'blockAdBlock', 'BlockAdBlock', 'babasbm', "getItem\\('babn'\\)" ],
        babLike: [
            'getElementById', 'String.fromCharCode',
            'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
            'charAt', 'DOMContentLoaded', 'AdBlock', 'addEventListener',
            'doScroll', 'fromCharCode', '<<2|r>>4', 'sessionStorage',
            'clientWidth', 'localStorage', 'Math', 'random',
        ],
        globals: [ 'blockAdBlock', 'BlockAdBlock' ],
        dom: [ '#babasbmsgx' ],
        neutralize: {
            network: [ '/blockadblock$script,redirect=nobab2.js' ],
            scriptlets: [ 'prevent-bab' ],
            cosmetic: [ '#babasbmsgx' ],
        },
    },
    {
        id: 'sniffadblock',
        name: 'SniffAdBlock',
        vendor: 'SniffAdBlock',
        scriptSrc: [ 'sniffadblock' ],
        globals: [ 'sniffAdBlock', 'SniffAdBlock' ],
        neutralize: {
            scriptlets: [ 'set-constant, sniffAdBlock, undefined' ],
        },
    },
    {
        id: 'admiral',
        name: 'Admiral',
        vendor: 'getadmiral.com',
        url: 'https://www.getadmiral.com/',
        scriptSrc: [ 'getadmiral\\.com', 'admiral(?:cdn)?\\.' ],
        inline: [ 'window\\.admiral\\s*=', 'admiral\\(\\s*["\']' , 'getadmiral' ],
        globals: [ 'admiral' ],
        dom: [ '[class*="admiral-" i]', 'div[aria-label="Admiral"]' ],
        neutralize: {
            scriptlets: [
                'abort-current-script, document.createElement, admiral',
                'abort-on-property-write, admiral',
            ],
        },
    },
    {
        id: 'google-fc',
        name: 'Google Funding Choices (Ad Blocking Recovery)',
        vendor: 'Google',
        url: 'https://support.google.com/adsense/answer/9902853',
        scriptSrc: [ 'fundingchoicesmessages\\.google\\.com', '/fc/abm' ],
        inline: [ 'googlefc', 'fundingchoicesmessages' ],
        globals: [ 'googlefc', '__googlefc' ],
        dom: [ '.fc-ab-root', '.fc-dialog-container', 'div.fc-ab-dialog', '.fc-monetization-dialog', '.fc-message-root' ],
        neutralize: {
            network: [ '||fundingchoicesmessages.google.com^$script' ],
            cosmetic: [ '.fc-ab-root', '.fc-dialog-container', '.fc-message-root' ],
        },
    },
    {
        id: 'sourcepoint',
        name: 'Sourcepoint (Ad Block Recovery)',
        vendor: 'sourcepoint.com',
        url: 'https://www.sourcepoint.com/',
        scriptSrc: [ 'sourcepoint\\.com', 'privacy-mgmt\\.com', 'wrapperMessagingWithoutDetection', 'sp-prod\\.net' ],
        inline: [ '_sp_\\s*=', '_sp_queue', 'sourcepoint' ],
        globals: [ '_sp_', '_sp_queue' ],
        dom: [ 'div[id^="sp_message_container_"]' ],
        neutralize: {
            scriptlets: [ 'set-constant, _sp_.config.isAdblockRecovery, false' ],
            cosmetic: [ 'div[id^="sp_message_container_"]' ],
        },
    },
    {
        id: 'blockthrough',
        name: 'Blockthrough (AdBlock Recovery)',
        vendor: 'blockthrough.com',
        url: 'https://blockthrough.com/',
        scriptSrc: [ 'btloader\\.com', 'blockthrough' ],
        inline: [ 'btloader\\.com', 'blockthrough' ],
        globals: [ '__bt_intrnl', 'blockthrough' ],
        neutralize: {
            network: [ '||btloader.com^' ],
        },
    },
    {
        id: 'ad-shield',
        name: 'Ad-Shield',
        vendor: 'ad-shield.io',
        url: 'https://ad-shield.io/',
        scriptSrc: [ 'ad-shield\\.io', 'html-load\\.com', 'content-loader\\.com', 'error-report\\.com', 'css-load\\.com' ],
        inline: [ 'ad-shield', 'html-load\\.com', 'content-loader\\.com' ],
        neutralize: {
            network: [ '||html-load.com^', '||content-loader.com^', '||css-load.com^' ],
            hard: true,
        },
    },
    {
        id: 'pagefair',
        name: 'PageFair',
        vendor: 'pagefair.com',
        scriptSrc: [ 'pagefair' ],
        inline: [ 'pagefair' ],
        globals: [ 'pf_notify', 'PageFair' ],
        neutralize: { network: [ '||pagefair.com^', '||pagefair.net^' ] },
    },
    {
        id: 'detect-adblock-lib',
        name: 'just-detect-adblock / detectAdBlock',
        vendor: 'open source',
        scriptSrc: [ 'just-detect-adblock', 'detect-?adblock(?:er)?\\.(?:min\\.)?js', 'adblock-?detect(?:or|ion)?\\.(?:min\\.)?js' ],
        globals: [ 'justDetectAdblock', 'detectAdBlock', 'adblockDetector' ],
        neutralize: {
            scriptlets: [ 'set-constant, justDetectAdblock.detectAnyAdblocker, noopFunc' ],
        },
    },
    {
        id: 'deblocker',
        name: 'DeBlocker (WordPress)',
        vendor: 'Merkulove DeBlocker',
        scriptSrc: [ 'deblocker' ],
        inline: [ 'deblocker' ],
        globals: [ 'deblocker' ],
        dom: [ '[id^="deblocker" i]', '[class*="deblocker" i]' ],
        neutralize: {
            scriptlets: [ 'abort-current-script, document.getElementById, deblocker' ],
            cosmetic: [ '[id^="deblocker"]', '[class*="deblocker"]' ],
        },
    },
    {
        id: 'chp-adblock',
        name: 'CHP Ads Block Detector (WordPress)',
        vendor: 'CHP',
        scriptSrc: [ 'chp-ads-block-detector', 'chp_ads_block' ],
        inline: [ 'chp_ads_block', 'chpadb' ],
        dom: [ '#chp_ads_blocker-modal', '.chp_ads_blocker-overlay', '[id^="chp_ads_block" i]' ],
        neutralize: {
            cosmetic: [ '#chp_ads_blocker-modal', '.chp_ads_blocker-overlay' ],
            scriptlets: [ 'abort-current-script, document.getElementById, chp_ads_block' ],
        },
    },
    {
        id: 'ad-blocking-detector',
        name: 'Ad Blocking Detector (WordPress)',
        vendor: 'ABD',
        scriptSrc: [ 'ad-blocking-detector', 'abd-frontend' ],
        inline: [ 'ABD_display', 'abd_data' ],
        dom: [ '.ABD_display', '[class*="ABD_display_"]' ],
        neutralize: { cosmetic: [ '.ABD_display' ] },
    },
    {
        id: 'adblock-notify',
        name: 'Adblock Notify (WordPress)',
        vendor: 'b*web',
        scriptSrc: [ 'adblock-notify', 'an-scripts' ],
        dom: [ '#an-Modal', '.an-alternative' ],
        neutralize: { cosmetic: [ '#an-Modal', '.an-alternative' ] },
    },
    {
        id: 'ad-inserter',
        name: 'Ad Inserter – detecção de adblock',
        vendor: 'Ad Inserter (WordPress)',
        inline: [ 'ai_adb', 'ai-adb-' ],
        dom: [ '#ai-adb-message', '.ai-adb-overlay', '[id^="ai-adb" i]' ],
        neutralize: {
            cosmetic: [ '#ai-adb-message', '.ai-adb-overlay' ],
            scriptlets: [ 'set-constant, ai_adb_active, false' ],
        },
    },
    {
        id: 'addefend',
        name: 'AdDefend',
        vendor: 'addefend.com',
        inline: [ 'addefend', 'uabInject', 'uabpd' ],
        globals: [ 'uabInject', 'uabpd' ],
        neutralize: {
            scriptlets: [ 'abort-current-script, document.createElement, uabInject' ],
            hard: true,
        },
    },
    {
        id: 'uponit',
        name: 'Uponit',
        vendor: 'uponit.com',
        scriptSrc: [ 'uponit' ],
        inline: [ 'uponit' ],
        neutralize: { network: [ '||uponit.com^' ] },
    },
    {
        id: 'adunblock',
        name: 'AdUnblock',
        vendor: 'ad-unblock',
        scriptSrc: [ 'ad-?unblock' ],
        inline: [ 'adunblock' ],
        neutralize: {},
    },
    {
        id: 'bait-script',
        name: 'Detector por script-isca (canRunAds / ads.js)',
        vendor: 'genérico',
        inline: [
            'canRunAds', 'isAdBlockActive', 'adBlockEnabled', 'adblockDetected',
            'adBlockDetected', 'adsBlocked', 'isAdsBlocked', 'adblockEnabled',
        ],
        neutralize: {
            scriptlets: [
                'set-constant, canRunAds, true',
                'set-constant, isAdBlockActive, false',
            ],
        },
    },
    {
        id: 'generic',
        name: 'Anti-adblock genérico (não catalogado)',
        vendor: 'desconhecido',
        inline: [
            'ad[_-]?block(?:er)?[_-]?(?:detect|detected|enabled|active|check|warning|notice)',
            'detect[_-]?ad[_-]?block', 'anti[_-]?ad[_-]?block',
        ],
        scriptSrc: [ 'anti[_-]?ad[_-]?block', 'adblock[_-]?(?:detect|check|notice|warning)' ],
        neutralize: {
            scriptlets: [ 'no-setTimeout-if, /adblock|blocker/i' ],
        },
    },
];

// Multi-language text that anti-adblock walls use. Matched only against
// elements that look like overlays/modals, never against article text.
const wallText = new RegExp([
    'ad[\\s-]?block(?:er|ers|ing)?',
    'blocking ads',
    'bloqueando (?:os )?an[úu]ncios',
    'bloqueador(?:es)? de (?:an[úu]ncios|publicidade|propaganda|anuncios)',
    'desativ\\w* (?:o |seu |o seu )?bloqueador',
    'desactiv\\w* (?:tu |el |su )?bloqueador',
    'bloqueur(?:s)? de pub',
    'd[ée]sactiv\\w* (?:votre |le )?bloqueur',
    'werbe-?blocker',
    'blocco (?:degli )?annunci',
    'blocker? (?:de )?anuncios',
    'блокировщик\\w* реклам',
    'whitelist (?:us|this site|our site)',
    'allow(?:list)? (?:ads|us)',
    'disable (?:your )?(?:ad|content) ?blocker',
    'permit\\w* an[úu]ncios',
    'lista de permiss',
].join('|'), 'i');

root.pbSignatures = {
    list: signatures,
    byId: new Map(signatures.map(s => [ s.id, s ])),
    wallText,
    // uBO-style "bait" class/id names that detectors create
    baitNames: /(?:^|[\s_-])(?:ads?|adv|advert\w*|adsbox|ad-?banner|ad-?unit|adsbygoogle|pub_\d+x\d+|textads?|banner-?ads?|sponsor\w*|ad-?container|ad-?slot|ad-?placeholder|adblock\w*|afs_ads|bait)(?:[\s_-]|$)/i,
};

})(self);
