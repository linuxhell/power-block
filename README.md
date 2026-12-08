<p align="center"><img src="assets/powerblock.svg" width="96" alt="Power Block"></p>

# Power Block

**English** · [Português (Brasil)](README.pt-BR.md) · [简体中文](README.zh-CN.md) · [Website](https://linuxhell.github.io/power-block/)

A content blocker built on **uBlock Origin**, with features uBO doesn't have:

- **Anti-adblock detection.** The popup shows the name of the site's anti-adblock (AntiAdBlockCore, Admiral, BlockAdBlock, FuckAdBlock, Google Funding Choices, Sourcepoint, Blockthrough, Ad-Shield and others) and whether it is blocking the page right now.
- **"Neutralize" button.** One click writes a rule **in My filters**, inside a marked block you can remove at any time. It also turns on an anti-anti-adblock engine for that site: fake baits, "successful" bait requests, FuckAdBlock/BlockAdBlock stubs and wall removal. The engine works even without the *user scripts* permission.
- **Collector** (uBO's *logger*, now in Lite too): everything the site loaded, one line per request. Blocked in **dark red**, allowed in green, redirected in amber, always with **the rule and the list** that acted.
- **Rules without syntax.** Every Collector line has **"Create rule"**, with options written as plain sentences ("Block everything from *x* on this site only", "Allow *x* on this site", "Hide this element"…). Power Block writes the technical rule, lets you test it on the real page first, and saves it in **My filters** and **My rules**. Lines affected by one of your rules get **"Undo rule"**.
- **Languages:** English, Português (Brasil) and 简体中文 across the **whole** extension (Power Block and the uBO / uBO Lite interface). Pick one in the popup, the dashboard or the Collector.
- **Site diagnosis in a .zip.** The site is reloaded with a recorder that logs checked baits, anti-adblock timers and eval, JS and CSP errors, walls, network blocks, the state of every filter, the HTML and a screenshot. `RESUMO.md` already contains the automatic findings. Attach the .zip to an issue so the fix ships in a new version.
- **Hardened element picker.** Works on hostile sites such as filecatchers.com and fcportables.com (see [Fixes over uBO](#fixes-over-ubo)).
- **Restore right click and copy** per site.
- **Automatic updates** of the extension and the filters.
- The filter lists are **the same as uBlock Origin's**, updated the same way.

| Flavor | Browsers | Based on |
|---|---|---|
| **Power Block Lite** (MV3) | Chrome, Edge, Brave, Vivaldi, Opera and other Chromium browsers | uBO Lite |
| **Power Block** (MV2, complete) | Firefox and derivatives | uBlock Origin |

## Install

### Power Block Lite (Chromium)

**Option A: native updates (Linux, recommended).** The browser installs and updates the .crx on its own, without developer mode:

```bash
curl -fsSLO https://raw.githubusercontent.com/linuxhell/power-block/main/tools/updater/install-chrome-policy-linux.sh
bash install-chrome-policy-linux.sh
```

**Option B: unpacked + updater (Linux, macOS, Windows).**

1. Run the updater once. It downloads the newest version into a fixed folder:
   - Linux/macOS: `tools/updater/pb-update.sh` (folder `~/.local/share/power-block-lite`). Then run `pb-update.sh --install-timer`.
   - Windows: `powershell -ExecutionPolicy Bypass -File tools\updater\pb-update.ps1`. Then run the same command with `-InstallTask`.
2. Open `chrome://extensions`, turn on **Developer mode** and use **Load unpacked** on that folder.
3. From then on the updater replaces the files, and Power Block notices the new version and **reloads itself**.

> For `##+js(...)` rules in My filters to work in Lite, enable **"Allow user scripts"** in `chrome://extensions` → Power Block Lite → Details. The Power Block neutralizer works even without it.

### Power Block (Firefox)

Install the signed `.xpi` from [Releases](https://github.com/linuxhell/power-block/releases). It carries an `update_url`, so Firefox updates it automatically. Filter lists update just like in uBO.

## Using "Neutralize"

1. Open the site. If it has an anti-adblock, the icon shows a red badge and the popup shows its name.
2. Click **Neutralize**. The page reloads without the wall.
3. To undo, use the button in the popup or delete the `! ▶ Power Block · neutralize · …` block in **Dashboard → My filters**. Cosmetic selectors appear in the per-site list.
4. If the site keeps blocking, click **Diagnose**. The generated .zip shows exactly which mechanism is being used.

## Fixes over uBO

| Problem in uBO / uBO Lite | In Power Block |
|---|---|
| The picker and zapper **don't open on `http://` sites**, because `crypto.randomUUID()` only exists in secure contexts. Affects both uBO Lite and full uBO. | The identifier is generated with `getRandomValues`. |
| The picker selects the **transparent popunder overlay** covering the whole page, or nothing at all. | The hit test goes through those click-catchers. |
| The picker **ignores elements with `pointer-events:none`**. | Those elements can be selected. |
| The site **removes or hides the picker UI**, which closes or never shows up. | The UI lives in the *top layer* (popover), is guarded against removal and put back if the site touches it. |
| The site blocks right click, so there is no way to open the picker. | Keyboard shortcuts (Alt+Shift+B, Alt+Shift+Z, Alt+Shift+L), a context menu item and the "Restore right click" switch. |
| In uBO Lite, the "Report" button sends the problem to uBO's repository. | It opens Power Block's .zip diagnosis. |

## Performance

Power Block leaves nothing running in the background:

- The detector runs a few scans during the page's first seconds (about 1 ms each) and then stops.
- Network observation for the Collector is only on while a Collector window or a diagnosis is open.
- The neutralizer is only injected into sites you neutralized.

## How it is built

Power Block is a **layer** on top of the official builds:

- `core/pb/`: Power Block code shared by both flavors (detector, signatures, neutralizer, Collector, diagnosis, zip, updater, translations).
- `targets/lite`, `targets/full`: adapters for uBO Lite and uBO.
- `tools/build.mjs`: copies the upstream build untouched, adds Power Block and applies **anchored patches**. If upstream changes and a patch no longer fits, the build **fails** instead of producing a broken version.
- `.github/workflows/release.yml`: runs every 6 hours. When there is a new upstream build, it builds Power Block with the latest filters, runs the tests in a real Chromium, publishes the release and updates `updates/` (automatic updates). If something breaks, it opens an issue.
- `docs/`: the website, served by GitHub Pages.

```bash
tools/dev.sh all --test   # local build of both flavors + E2E tests
```

New anti-adblock signatures go in `core/pb/signatures.js`.

### Optional repository secrets

- `CRX_PRIVATE_KEY`: PEM key that signs the `.crx` and pins the ID `afjjblfgnlindlmdlmbnkfcjaedgdepl`. Required for option A.
- `AMO_JWT_ISSUER` and `AMO_JWT_SECRET`: addons.mozilla.org API credentials, used to sign the `.xpi` (*unlisted* channel).

## Support the project

Power Block has no ads, trackers or sponsored allow-lists. If it helps you, you can donate via PayPal to **jv12802@gmail.com** ([donate](https://www.paypal.com/donate/?business=jv12802%40gmail.com&no_recurring=0&currency_code=USD)).

## License and credits

GPLv3. Power Block is a derivative of [uBlock Origin and uBO Lite](https://github.com/gorhill/uBlock) by Raymond Hill and contributors. Filter lists come from uBlock Origin, EasyList, EasyPrivacy, Peter Lowe and others, with their respective authors. Please report Power Block problems **here**, not in the uBO repositories.
