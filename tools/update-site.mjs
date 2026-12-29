/* Power Block - keeps the fallback download links of docs/index.html fresh.
   GPLv3. Run by release.yml after a release:  node tools/update-site.mjs
   The page asks GitHub for the latest release by itself; the links written
   here are what visitors get when that request fails.
   Versions come from updates/: Firefox uses full-updates.json, which only
   ever points to a signed .xpi. */
import fs from 'node:fs';

const REPO = 'linuxhell/power-block';
const PAGE = 'docs/index.html';
const lite = JSON.parse(fs.readFileSync('updates/latest.json', 'utf8')).lite;
const full = JSON.parse(fs.readFileSync('updates/full-updates.json', 'utf8'))
    .addons['power-block@linuxhell'].updates[0];

const links = {
    lite: { version: lite, url: `https://github.com/${REPO}/releases/download/lite-v${lite}/power-block-lite_${lite}.chromium.zip` },
    full: { version: full.version, url: full.update_link },
};
for ( const { version, url } of Object.values(links) ) {
    if ( /^\d+(\.\d+){3}$/.test(version) === false || /^https:\/\/[\w./-]+$/.test(url) === false ) {
        throw new Error(`unexpected version or link: ${version} ${url}`);
    }
}

let html = fs.readFileSync(PAGE, 'utf8');
const replace = (what, re, fn) => {
    if ( (html.match(new RegExp(re, 'g')) || []).length !== 1 ) { throw new Error(`${PAGE}: ${what} not found exactly once`); }
    html = html.replace(re, fn);
};
for ( const [ kind, { version, url } ] of Object.entries(links) ) {
    replace(`dl-${kind}`, new RegExp(`(id="dl-${kind}" data-version=")[^"]*(" href=")[^"]*(")`), (_, a, b, c) => `${a}${version}${b}${url}${c}`);
    replace(`dl-${kind}-ver`, new RegExp(`(id="dl-${kind}-ver">)[^<]*(<)`), (_, a, b) => `${a}v${version}${b}`);
}
replace('downloadUrl', /"downloadUrl":\[[^\]]*\]/, ( ) => `"downloadUrl":${JSON.stringify([ links.lite.url, links.full.url ])}`);
fs.writeFileSync(PAGE, html);
console.log(`${PAGE}: lite ${links.lite.version}, full ${links.full.version}`);
