/*******************************************************************************

    Power Block - self-update
    Copyright (C) 2026-present Power Block contributors
    License: GPLv3

    Three install modes, all covered:
      - "normal"/"admin" (CRX via policy, signed XPI): the browser updates
        through `update_url`; we just ask it to check now.
      - "development" (loaded unpacked) + updater script: the script replaces
        the files on disk; we notice the newer manifest and reload ourselves.
      - "development" without script: notification + one-click download.

*******************************************************************************/

import { t } from './i18n.js';

export const REPO = 'linuxhell/power-block';
const CHECK_EVERY_MIN = 180;

const webext = globalThis.browser?.runtime ? globalThis.browser : globalThis.chrome;

export function compareVersions(a = '', b = '') {
    const pa = String(a).split('.').map(n => parseInt(n, 10) || 0);
    const pb = String(b).split('.').map(n => parseInt(n, 10) || 0);
    for ( let i = 0; i < Math.max(pa.length, pb.length); i++ ) {
        const d = (pa[i] || 0) - (pb[i] || 0);
        if ( d !== 0 ) { return d > 0 ? 1 : -1; }
    }
    return 0;
}

export function createUpdater({ flavor, store, logEvent }) {
    const running = webext.runtime.getManifest().version;
    let installType = 'unknown';
    const ready = (async ( ) => {
        try { installType = (await webext.management.getSelf()).installType; } catch { }
    })();

    async function getState() {
        await ready;
        const st = await store.get('pb.update', {});
        return {
            running,
            installType,
            latest: st.latest || null,
            available: st.latest ? compareVersions(st.latest, running) > 0 : false,
            url: st.url || `https://github.com/${REPO}/releases`,
            asset: st.asset || null,
            checkedAt: st.checkedAt || 0,
            error: st.error || null,
            auto: installType !== 'development' || st.diskUpdater === true,
        };
    }

    // The package this kind of install can actually use. A Firefox release
    // without a signed .xpi (or a Chromium one without .crx, for managed
    // installs) must not be announced: the browser would never install it.
    // One release carries the packages of every browser, so the version is read
    // from the file name and not from the tag.
    const packagesOf = rel => {
        const wanted = installType === 'development'
            ? (flavor === 'lite' ? /\.chromium\.zip$/i : /\.firefox\.(?:zip|signed\.xpi)$/i)
            : (flavor === 'lite' ? /\.crx$/i : /\.firefox\.signed\.xpi$/i);
        return (rel.assets || []).filter(a => wanted.test(a.name)).map(asset => ({
            rel, asset, version: /_(\d+(?:\.\d+){3})\./.exec(asset.name)?.[1],
        })).filter(p => p.version !== undefined);
    };

    // The system keeps notifications around after the update is done
    async function dropStaleNotice() {
        if ( (await getState()).available ) { return; }
        try { await webext.notifications.clear('pb-update'); } catch { }
    }

    async function diskCheck() {
        await ready;
        if ( installType !== 'development' ) { return false; }
        try {
            const r = await fetch(webext.runtime.getURL('/manifest.json'), { cache: 'no-store' });
            const m = await r.json();
            if ( compareVersions(m.version, running) > 0 ) {
                logEvent({ src: 'ext', level: 'info', msg: t('u.disk', m.version) });
                const st = await store.get('pb.update', {});
                st.diskUpdater = true;
                await store.set('pb.update', st);
                setTimeout(( ) => webext.runtime.reload(), 500);
                return true;
            }
        } catch { }
        return false;
    }

    async function check(force = false) {
        await ready;
        const st = await store.get('pb.update', {});
        if ( !force && st.checkedAt && Date.now() - st.checkedAt < CHECK_EVERY_MIN * 60000 / 2 ) {
            return getState();
        }
        try {
            const r = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=30`, {
                cache: 'no-store',
                headers: { Accept: 'application/vnd.github+json' },
            });
            if ( r.ok === false ) { throw new Error(`HTTP ${r.status}`); }
            const releases = await r.json();
            let best = null;
            for ( const rel of releases ) {
                if ( rel.draft || rel.prerelease ) { continue; }
                for ( const p of packagesOf(rel) ) {
                    if ( best === null || compareVersions(p.version, best.version) > 0 ) { best = p; }
                }
            }
            st.checkedAt = Date.now();
            st.error = null;
            // No usable release any more: forget the one seen before
            st.latest = best ? best.version : null;
            st.url = best ? best.rel.html_url : null;
            st.asset = best ? best.asset.browser_download_url : null;
            await store.set('pb.update', st);
        } catch (e) {
            st.checkedAt = Date.now();
            st.error = String(e);
            await store.set('pb.update', st);
        }
        const state = await getState();
        if ( state.available ) {
            logEvent({ src: 'ext', level: 'info', msg: t('u.found', state.latest, running) });
            if ( installType !== 'development' ) {
                try { await webext.runtime.requestUpdateCheck(); } catch { }
            } else if ( await diskCheck() === false ) {
                await notify(state);
            }
        } else {
            await dropStaleNotice();
        }
        return state;
    }

    async function notify(state) {
        const st = await store.get('pb.update', {});
        if ( st.notified === state.latest ) { return; }
        st.notified = state.latest;
        await store.set('pb.update', st);
        try {
            await webext.notifications.create('pb-update', {
                type: 'basic',
                iconUrl: webext.runtime.getURL('/img/icon_128.png'),
                title: t('u.title', state.latest),
                message: t('u.msg'),
            });
        } catch { }
    }

    async function apply() {
        const state = await getState();
        // e.g. a click on a notification older than the last update
        if ( state.available === false ) {
            await dropStaleNotice();
            return { ok: true, upToDate: true };
        }
        if ( installType !== 'development' ) {
            try {
                const r = await webext.runtime.requestUpdateCheck();
                return { ok: true, result: r };
            } catch (e) { return { ok: false, error: String(e) }; }
        }
        await webext.tabs.create({ url: state.asset || state.url });
        return { ok: true, opened: true };
    }

    function start() {
        try {
            webext.alarms.create('pb-update', { periodInMinutes: CHECK_EVERY_MIN, delayInMinutes: 1 });
            ready.then(( ) => {
                // Unpacked + updater script: notice new files on disk quickly
                if ( installType === 'development' ) {
                    webext.alarms.create('pb-diskcheck', { periodInMinutes: 30 });
                }
            });
            webext.alarms.onAlarm.addListener(alarm => {
                if ( alarm.name === 'pb-diskcheck' ) { diskCheck(); return; }
                if ( alarm.name !== 'pb-update' ) { return; }
                diskCheck().then(reloading => { if ( !reloading ) { check(false); } });
            });
        } catch { }
        try {
            webext.notifications?.onClicked.addListener(id => {
                if ( id === 'pb-update' ) { apply(); }
            });
        } catch { }
        try {
            webext.runtime.onUpdateAvailable?.addListener(details => {
                logEvent({ src: 'ext', level: 'info', msg: t('u.applying', details.version) });
                webext.runtime.reload();
            });
        } catch { }
        dropStaleNotice();
        setTimeout(diskCheck, 15000);
    }

    return { check, getState, apply, start, diskCheck };
}
