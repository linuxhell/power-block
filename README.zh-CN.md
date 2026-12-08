<p align="center"><img src="assets/powerblock.svg" width="96" alt="Power Block"></p>

# Power Block

[English](README.md) · [Português (Brasil)](README.pt-BR.md) · **简体中文** · [网站](https://linuxhell.github.io/power-block/)

基于 **uBlock Origin** 的内容拦截器，并提供 uBO 没有的功能：

- **反广告拦截检测。** 弹出窗口会显示网站所用反广告拦截脚本的名称（AntiAdBlockCore、Admiral、BlockAdBlock、FuckAdBlock、Google Funding Choices、Sourcepoint、Blockthrough、Ad-Shield 等），并说明它此刻是否正在遮挡页面。
- **"中和"按钮。** 点击一次即在**我的过滤规则**中写入一条规则，位于带标记的区块内，随时可以删除。同时为该网站启用反-反广告拦截引擎：伪造诱饵、让诱饵请求"成功"、FuckAdBlock/BlockAdBlock 替身以及移除遮挡层。即使没有*用户脚本*权限，该引擎也能工作。
- **收集器**（即 uBO 的*记录器*，现在 Lite 版也有）：显示网站加载的所有内容，每个请求一行。被拦截的显示为**深红色**，允许的为绿色，重定向的为琥珀色，并始终注明起作用的**规则和列表**。
- **无需语法的规则。** 收集器的每一行都有 **"创建规则"**，选项用简单的句子表达（"仅在此网站拦截来自 *x* 的全部内容"、"在此网站允许 *x*"、"隐藏此元素"……）。Power Block 会替你写出技术规则，先让你在真实页面上测试，再保存到**我的过滤规则**和**我的规则**。受你的规则影响的行会显示 **"撤销规则"**。
- **语言：** English、Português (Brasil) 和简体中文，覆盖**整个**扩展（Power Block 以及 uBO / uBO Lite 的界面）。可在弹出窗口、控制面板或收集器中选择。
- **网站诊断 .zip。** 网站会在记录器下重新加载，记录被检查的诱饵、反广告拦截的定时器和 eval、JS 与 CSP 错误、遮挡层、网络拦截、所有过滤器的状态、HTML 以及截图。`RESUMO.md` 中已包含自动分析结果。把 .zip 附在 issue 中，修复就会随新版本发布。
- **加强的元素选择器。** 可在 filecatchers.com、fcportables.com 等恶意网站上使用（见[相对 uBO 的修复](#相对-ubo-的修复)）。
- 按网站**恢复右键和复制**。
- 扩展和过滤列表**自动更新**。
- 过滤列表与 **uBlock Origin 完全相同**，更新方式也相同。

| 版本 | 浏览器 | 基于 |
|---|---|---|
| **Power Block Lite**（MV3） | Chrome、Edge、Brave、Vivaldi、Opera 及其他 Chromium 浏览器 | uBO Lite |
| **Power Block**（MV2，完整版） | Firefox 及其衍生版 | uBlock Origin |

## 安装

### Power Block Lite（Chromium）

**方式 A：原生更新（Linux，推荐）。** 浏览器会自行安装并更新 .crx，无需开发者模式：

```bash
curl -fsSLO https://raw.githubusercontent.com/linuxhell/power-block/main/tools/updater/install-chrome-policy-linux.sh
bash install-chrome-policy-linux.sh
```

**方式 B：未打包 + 更新程序（Linux、macOS、Windows）。**

1. 先运行一次更新程序，它会把最新版本下载到固定文件夹：
   - Linux/macOS：`tools/updater/pb-update.sh`（文件夹 `~/.local/share/power-block-lite`），然后运行 `pb-update.sh --install-timer`。
   - Windows：`powershell -ExecutionPolicy Bypass -File tools\updater\pb-update.ps1`，然后加上 `-InstallTask` 再运行一次。
2. 打开 `chrome://extensions`，开启**开发者模式**，点击**加载已解压的扩展程序**并选择该文件夹。
3. 之后更新程序会替换文件，Power Block 发现新版本后会**自动重新加载**。

> 若要让"我的过滤规则"中的 `##+js(...)` 规则在 Lite 版中生效，请在 `chrome://extensions` → Power Block Lite → 详情 中开启**"允许用户脚本"**。即使不开启，Power Block 的中和功能也能工作。

### Power Block（Firefox）

从 [Releases](https://github.com/linuxhell/power-block/releases) 安装已签名的 `.xpi`。它带有 `update_url`，Firefox 会自动更新。过滤列表的更新方式与 uBO 相同。

## 如何使用"中和"

1. 打开网站。如果有反广告拦截，图标会显示红色标记，弹出窗口会显示其名称。
2. 点击**中和**。页面重新加载后遮挡层就消失了。
3. 要撤销，可在弹出窗口中点击按钮，或在**控制面板 → 我的过滤规则**中删除 `! ▶ Power Block · neutralize · …` 区块。外观选择器会出现在按网站分类的列表中。
4. 如果网站仍然遮挡，点击**诊断**。生成的 .zip 会准确显示它使用的机制。

## 相对 uBO 的修复

| uBO / uBO Lite 中的问题 | Power Block 中 |
|---|---|
| 选择器和清除器**在 `http://` 网站上无法打开**，因为 `crypto.randomUUID()` 只存在于安全上下文中。uBO Lite 和完整版 uBO 都受影响。 | 改用 `getRandomValues` 生成标识符。 |
| 选择器会选中覆盖整页的**透明弹窗广告遮罩**，或者什么都选不中。 | 点击检测会穿透这些"点击拦截层"。 |
| 选择器**忽略带有 `pointer-events:none` 的元素**。 | 这些元素可以被选中。 |
| 网站**删除或隐藏选择器界面**，导致它关闭或根本不出现。 | 界面位于 *top layer*（popover）中，防止被删除，网站改动时会重新放回。 |
| 网站禁用右键，无法打开选择器。 | 提供键盘快捷键（Alt+Shift+B、Alt+Shift+Z、Alt+Shift+L）、右键菜单项和"恢复右键"开关。 |
| 在 uBO Lite 中，"报告"按钮会把问题发送到 uBO 的仓库。 | 打开 Power Block 的 .zip 诊断。 |

## 性能

Power Block 不会在后台持续运行任何东西：

- 检测器只在页面最初几秒扫描几次（每次约 1 毫秒），之后停止。
- 收集器的网络监听只在收集器窗口或诊断打开时启用。
- 中和脚本只注入到你中和过的网站。

## 构建方式

Power Block 是叠加在官方构建之上的**一层**：

- `core/pb/`：两个版本共用的 Power Block 代码（检测器、特征库、中和器、收集器、诊断、zip、更新程序、翻译）。
- `targets/lite`、`targets/full`：针对 uBO Lite 和 uBO 的适配器。
- `tools/build.mjs`：原样复制上游构建，加入 Power Block 并应用**锚定补丁**。如果上游变化导致补丁无法匹配，构建会**失败**，而不是生成损坏的版本。
- `.github/workflows/release.yml`：每 6 小时运行一次。若上游有新构建，就用最新过滤列表构建 Power Block，在真实 Chromium 中运行测试，发布 release 并更新 `updates/`（自动更新）。出错时会自动开 issue。
- `docs/`：网站，由 GitHub Pages 托管。

```bash
tools/dev.sh all --test   # 本地构建两个版本并运行端到端测试
```

新的反广告拦截特征请添加到 `core/pb/signatures.js`。

### 可选的仓库密钥

- `CRX_PRIVATE_KEY`：签名 `.crx` 并固定 ID `afjjblfgnlindlmdlmbnkfcjaedgdepl` 的 PEM 密钥。方式 A 需要它。
- `AMO_JWT_ISSUER` 和 `AMO_JWT_SECRET`：addons.mozilla.org 的 API 凭据，用于签名 `.xpi`（*unlisted* 渠道）。

## 支持项目

Power Block 没有广告、追踪器或付费白名单。如果它对你有帮助，可以通过 PayPal 向 **jv12802@gmail.com** 捐赠（[捐赠](https://www.paypal.com/donate/?business=jv12802%40gmail.com&no_recurring=0&currency_code=USD)）。

## 许可与致谢

GPLv3。Power Block 是 Raymond Hill 及贡献者的 [uBlock Origin 和 uBO Lite](https://github.com/gorhill/uBlock) 的衍生作品。过滤列表来自 uBlock Origin、EasyList、EasyPrivacy、Peter Lowe 等，版权归各自作者所有。Power Block 的问题请在**这里**报告，不要提交到 uBO 的仓库。
