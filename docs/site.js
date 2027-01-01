/* Power Block — site behaviour: language, live demo, rules chooser,
   latest-release links, donation helpers. No dependencies. */
(() => {
'use strict';

const REPO = 'linuxhell/power-block';

/* English lives in the HTML itself; this is the Portuguese (Brasil) side. */
const PT = {
    'skip': 'Pular para o conteúdo',
    'nav.features': 'O que faz',
    'nav.rules': 'Regras',
    'nav.install': 'Instalar',
    'nav.donate': 'Doar',
    'hero.title': 'O bloqueador que derruba o aviso “desative seu bloqueador de anúncios”.',
    'hero.lede': 'O Power Block é o uBlock Origin com uma segunda função: ele reconhece o script anti-adblock que o site usa, mostra o nome dele e o remove com um clique. Tudo o que ele faz fica visível, explicado e pode ser desfeito.',
    'cta.lite': 'Baixar para Chrome, Edge, Brave',
    'cta.latest': 'versão mais recente',
    'cta.full': 'Baixar para Firefox',
    'cta.soon': 'em breve',
    'hero.fine': 'Grátis e de código aberto (GPLv3). Sem conta, sem telemetria, sem “anúncios aceitáveis”.',
    'demo.wallTitle': 'Bloqueador de anúncios detectado',
    'demo.wallText': 'Desative seu bloqueador de anúncios para continuar lendo este site.',
    'demo.wallBtn': 'Já desativei',
    'demo.blocking': 'Está bloqueando a página agora.',
    'demo.neutralize': 'Neutralizar',
    'f.title': 'O que ele faz que o uBlock Origin não faz',
    'f1.h': 'Dá nome ao anti-adblock e depois o neutraliza',
    'f1.p': 'O Power Block reconhece AntiAdBlockCore, Admiral, BlockAdBlock, FuckAdBlock, Google Funding Choices, Sourcepoint, Blockthrough, Ad-Shield e outros, mesmo quando se escondem atrás do próprio domínio do site. Um clique em “Neutralizar” cria uma regra que você vê e pode desfazer, e liga um motor que engana o detector em vez de brigar com ele.',
    'f1.n': 'Testado nos avisos reais de filecatchers.com e fcportables.com, onde o uBlock Origin perde.',
    'f2.h': 'O Coletor: tudo o que o site carregou, à vista',
    'f2.p': 'Uma linha por requisição. Bloqueado em vermelho-escuro, permitido em verde, redirecionado em âmbar, cada uma com a regra e a lista que decidiram. O uBlock Origin Lite não tem registro nenhum; o Power Block Lite tem este.',
    'f3.h': 'Teste a regra na página real antes de mantê-la',
    'f3.p': '“Testar no site” aplica a regra temporariamente, leva você até a página e recarrega sem cache. Uma barra na própria página pergunta se você quer manter ou descartar.',
    'f4.h': 'Um seletor de elementos que funciona em sites hostis',
    'f4.p': 'O seletor do uBlock abre por baixo dos avisos anti-adblock, seleciona camadas invisíveis e falha em qualquer página http:// simples. O seletor do Power Block fica acima de tudo, enxerga através de camadas transparentes e volta se o site tentar removê-lo.',
    'm1.h': 'Diagnóstico em .zip.',
    'm1.p': 'Quando um site ainda vence, um botão grava o que ele faz e escreve um relatório com conclusões automáticas.',
    'm2.h': 'Atualiza sozinho.',
    'm2.p': 'As listas novas do uBlock Origin são recompiladas, testadas num navegador de verdade e publicadas a cada poucas horas.',
    'm3.h': 'Três idiomas.',
    'm3.p': 'English, Português (Brasil) e 简体中文 em toda a extensão.',
    'm4.h': 'Clique direito de volta.',
    'm4.p': 'Restaura clique direito, seleção de texto e copiar em sites que bloqueiam.',
    'r.title': 'Regras em palavras simples',
    'r.p': 'No uBlock Origin você escreve <code>||ads.example.net^$script,domain=site.com</code>. No Power Block você clica em “Criar regra” na linha que incomoda e escolhe uma frase. A regra é escrita para você e aparece em Minhas regras, com um botão de desfazer.',
    'r.q': 'O que você quer fazer com <b>ads.example.net</b>?',
    'r.legend': 'Escolha uma ação',
    'r.o0': 'Bloquear tudo dele só neste site',
    'r.o1': 'Bloquear só os scripts dele neste site',
    'r.o2': 'Bloquear em todos os sites',
    'r.o3': 'Permitir neste site (se o bloqueio quebrou algo)',
    'r.out': 'Regra que o Power Block escreve',
    'i.title': 'Instalar',
    'i.lite': 'Chrome, Edge, Brave, Vivaldi, Opera',
    'i.liteSub': 'Power Block Lite (Manifest V3), baseado no uBO Lite.',
    'i.l1': 'Baixe o .zip mais recente e descompacte numa pasta que você vai manter.',
    'i.l2': 'Abra a página de extensões (chrome://extensions ou edge://extensions) e ative o Modo do desenvolvedor.',
    'i.l3': 'Clique em “Carregar sem compactação” e escolha a pasta.',
    'i.l4': 'Opcional: nos detalhes da extensão, ative “Permitir scripts de usuário” para as regras de script também funcionarem.',
    'i.full': 'Firefox',
    'i.fullSub': 'Power Block (completo, Manifest V2), baseado no uBlock Origin.',
    'i.f1': 'Baixe o arquivo .xpi assinado.',
    'i.f2': 'Abra com o Firefox e confirme a instalação.',
    'i.f3': 'A partir daí o Firefox o mantém atualizado.',
    'i.why': 'Por que não na Chrome Web Store? A revisão da loja é lenta, e o Power Block publica correções no mesmo dia em que um site muda o anti-adblock.',
    'c.title': 'Lado a lado com o uBO Lite',
    'c.r1': 'Mesmas listas de filtros do uBlock Origin',
    'c.r2': 'Mostra o nome do anti-adblock da página',
    'c.r3': 'Neutralização em um clique, reversível',
    'c.r4': 'Registro de requisições (Coletor)',
    'c.r5': 'Criar regras sem sintaxe, com prévia ao vivo',
    'c.r6': 'Seletor de elementos em páginas http:// e sob avisos',
    'c.r7': 'Relatório de diagnóstico do site (.zip)',
    'd.title': 'Mantenha o Power Block independente',
    'd.p': 'O Power Block não tem anúncios, rastreadores nem listas de permissão patrocinadas. Os anti-adblocks mudam toda semana; as doações pagam o tempo de acompanhar.',
    'd.btn': 'Doar com PayPal',
    'd.or': 'E-mail do PayPal:',
    'd.copy': 'Copiar',
    'foot.p1': 'O Power Block é software livre sob a GNU GPLv3, construído sobre o uBlock Origin e o uBO Lite de Raymond Hill e colaboradores. As listas de filtros pertencem aos seus autores. Relate problemas do Power Block no nosso GitHub, não à equipe do uBlock Origin.',
    'foot.src': 'Código-fonte',
    'foot.issues': 'Relatar um problema',
    'foot.rel': 'Todas as versões',
};

const ZH = {
    'skip': '跳到正文',
    'nav.features': '功能',
    'nav.rules': '规则',
    'nav.install': '安装',
    'nav.donate': '捐赠',
    'hero.title': '能拆掉“请关闭广告拦截器”遮挡层的广告拦截器。',
    'hero.lede': 'Power Block 是多了一项本领的 uBlock Origin：它能识别网站使用的反广告拦截脚本，告诉你它的名字，并一键移除。它做的每件事都可见、有说明、可撤销。',
    'cta.lite': '下载 Chrome、Edge、Brave 版',
    'cta.latest': '最新版本',
    'cta.full': '下载 Firefox 版',
    'cta.soon': '即将推出',
    'hero.fine': '免费开源（GPLv3）。无需账号，无遥测，没有“可接受广告”。',
    'demo.wallTitle': '检测到广告拦截器',
    'demo.wallText': '请关闭广告拦截器以继续阅读本网站。',
    'demo.wallBtn': '我已关闭',
    'demo.blocking': '正在遮挡页面。',
    'demo.neutralize': '中和',
    'f.title': '它能做到而 uBlock Origin 做不到的事',
    'f1.h': '先叫出反广告拦截的名字，再中和它',
    'f1.p': 'Power Block 能识别 AntiAdBlockCore、Admiral、BlockAdBlock、FuckAdBlock、Google Funding Choices、Sourcepoint、Blockthrough、Ad-Shield 等，即使它们藏在网站自己的域名后面。点击一次“中和”，就会写入一条你看得见、可撤销的规则，并启用一个欺骗检测脚本而不是与之硬碰的引擎。',
    'f1.n': '已在 filecatchers.com 和 fcportables.com 的真实遮挡层上测试，uBlock Origin 在这两个网站上失效。',
    'f2.h': '收集器：网站加载的一切，一目了然',
    'f2.p': '每个请求一行。被拦截的显示深红色，允许的显示绿色，重定向的显示琥珀色，并注明起作用的规则和列表。uBlock Origin Lite 完全没有记录器；Power Block Lite 有。',
    'f3.h': '保留规则前，先在真实页面上测试',
    'f3.p': '“在网站上测试”会临时应用规则，带你回到页面并跳过缓存重新加载。页面上会出现一个提示条，问你保留还是放弃。',
    'f4.h': '在恶意网站上也能用的元素选择器',
    'f4.p': 'uBlock 的选择器会在反广告拦截遮挡层下方打开，会选中看不见的覆盖层，而且在任何普通 http:// 页面上都会失效。Power Block 的选择器位于最上层，能穿透透明的点击拦截层，网站试图移除它时还会自动恢复。',
    'm1.h': '诊断打包成 .zip。',
    'm1.p': '网站仍然得逞时，一个按钮就能记录它的行为，并生成带自动分析的报告。',
    'm2.h': '自动更新。',
    'm2.p': 'uBlock Origin 的新过滤列表每隔几小时重新构建、在真实浏览器中测试并发布。',
    'm3.h': '三种语言。',
    'm3.p': '整个扩展支持 English、Português (Brasil) 和简体中文。',
    'm4.h': '找回右键。',
    'm4.p': '在禁用右键的网站上恢复右键、文字选择和复制。',
    'r.title': '用大白话写规则',
    'r.p': '在 uBlock Origin 里你要写 <code>||ads.example.net^$script,domain=site.com</code>。在 Power Block 里，你只需在碍事的那一行点击“创建规则”，再选一句话。规则会自动写好，出现在“我的规则”中，并带有撤销按钮。',
    'r.q': '你想对 <b>ads.example.net</b> 做什么？',
    'r.legend': '选择一个操作',
    'r.o0': '仅在此网站拦截它的全部内容',
    'r.o1': '仅在此网站拦截它的脚本',
    'r.o2': '在所有网站拦截它',
    'r.o3': '在此网站允许它（如果拦截导致问题）',
    'r.out': 'Power Block 写出的规则',
    'i.title': '安装',
    'i.lite': 'Chrome、Edge、Brave、Vivaldi、Opera',
    'i.liteSub': 'Power Block Lite（Manifest V3），基于 uBO Lite。',
    'i.l1': '下载最新的 .zip，并解压到一个会长期保留的文件夹。',
    'i.l2': '打开扩展页面（chrome://extensions 或 edge://extensions），开启开发者模式。',
    'i.l3': '点击“加载已解压的扩展程序”，选择该文件夹。',
    'i.l4': '可选：在扩展详情中开启“允许用户脚本”，让脚本规则也能生效。',
    'i.full': 'Firefox',
    'i.fullSub': 'Power Block（完整版，Manifest V2），基于 uBlock Origin。',
    'i.f1': '下载已签名的 .xpi 文件。',
    'i.f2': '用 Firefox 打开并确认安装。',
    'i.f3': '之后 Firefox 会自动保持更新。',
    'i.why': '为什么不上架 Chrome 网上应用店？商店审核很慢，而 Power Block 会在网站更换反广告拦截的当天发布修复。',
    'c.title': '与 uBO Lite 对比',
    'c.r1': '与 uBlock Origin 相同的过滤列表',
    'c.r2': '显示页面上反广告拦截的名称',
    'c.r3': '一键中和，可撤销',
    'c.r4': '记录器（收集器）',
    'c.r5': '无需语法创建规则，并可实时预览',
    'c.r6': '在 http:// 页面和遮挡层下使用元素选择器',
    'c.r7': '网站诊断报告（.zip）',
    'd.title': '让 Power Block 保持独立',
    'd.p': 'Power Block 没有广告、追踪器，也没有付费白名单。反广告拦截厂商每周都在变化；捐赠用来支付跟进所需的时间。',
    'd.btn': '通过 PayPal 捐赠',
    'd.or': 'PayPal 邮箱：',
    'd.copy': '复制',
    'foot.p1': 'Power Block 是基于 GNU GPLv3 的自由软件，构建于 Raymond Hill 及贡献者的 uBlock Origin 和 uBO Lite 之上。过滤列表归各自作者所有。Power Block 的问题请在我们的 GitHub 上报告，不要提交给 uBlock Origin 团队。',
    'foot.src': '源代码',
    'foot.issues': '报告问题',
    'foot.rel': '所有版本',
};
const DICT = { pt: PT, zh: ZH };

/* Strings only used from script. */
const JS = {
    en: {
        neutralized: 'Neutralized. Rule saved in My rules.',
        undo: 'Undo neutralization',
        copied: 'Copied',
        version: v => `version ${v}`,
        title: 'Power Block — the ad blocker that names and removes anti-adblock walls',
        log: [
            ['blocked', 'qbp5y.site.com/e27011346a.min.js', 'AntiAdBlockCore loader'],
            ['blocked', 'site.com/r/ads/kx9f3a.js', 'bait'],
            ['blocked', 'site.com/n7nv6s/polyfill.js', 'fallback loader'],
            ['allowed', 'site.com/article.css', ''],
        ],
    },
    pt: {
        neutralized: 'Neutralizado. Regra salva em Minhas regras.',
        undo: 'Desfazer neutralização',
        copied: 'Copiado',
        version: v => `versão ${v}`,
        title: 'Power Block — o bloqueador que identifica e remove avisos anti-adblock',
        desc: 'Power Block é um bloqueador de anúncios grátis e de código aberto baseado no uBlock Origin. Detecta avisos anti-adblock, neutraliza com um clique e cria regras sem precisar aprender sintaxe de filtros.',
        log: [
            ['blocked', 'qbp5y.site.com/e27011346a.min.js', 'carregador AntiAdBlockCore'],
            ['blocked', 'site.com/r/ads/kx9f3a.js', 'isca'],
            ['blocked', 'site.com/n7nv6s/polyfill.js', 'carregador reserva'],
            ['allowed', 'site.com/article.css', ''],
        ],
    },
    zh: {
        neutralized: '已中和。规则已保存到“我的规则”。',
        undo: '撤销中和',
        copied: '已复制',
        version: v => `版本 ${v}`,
        title: 'Power Block — 能识别并移除反广告拦截遮挡层的广告拦截器',
        desc: 'Power Block 是基于 uBlock Origin 的免费开源广告拦截器。它能检测反广告拦截遮挡层，一键中和，并且无需学习过滤语法即可创建规则。',
        log: [
            ['blocked', 'qbp5y.site.com/e27011346a.min.js', 'AntiAdBlockCore 加载器'],
            ['blocked', 'site.com/r/ads/kx9f3a.js', '诱饵'],
            ['blocked', 'site.com/n7nv6s/polyfill.js', '备用加载器'],
            ['allowed', 'site.com/article.css', ''],
        ],
    },
};
const LOGWORD = { en: { blocked: 'blocked', allowed: 'allowed' }, pt: { blocked: 'bloqueado', allowed: 'permitido' }, zh: { blocked: '已拦截', allowed: '已允许' } };

/* ---------- language ---------- */
const EN = {};
const nodes = [...document.querySelectorAll('[data-i18n]')];
for (const el of nodes) { EN[el.dataset.i18n] = el.innerHTML; }

let lang = 'en';
const DESC_EN = document.querySelector('meta[name="description"]')?.content || '';
const bundledRelease = id => {
    const link = document.getElementById(id);
    return { url: link.href, version: link.dataset.version };
};
const release = { lite: bundledRelease('dl-lite'), full: bundledRelease('dl-full') };

const LANGS = ['en', 'pt', 'zh'];
const tx = k => (DICT[lang] && DICT[lang][k] !== undefined ? DICT[lang][k] : EN[k]);

function store(k, v) { try { localStorage.setItem(k, v); } catch { } }
function load(k) { try { return localStorage.getItem(k); } catch { return null; } }

function pickInitialLang() {
    const q = new URLSearchParams(location.search).get('lang');
    if (LANGS.includes(q)) { return q; }
    const saved = load('pb.site.lang');
    if (LANGS.includes(saved)) { return saved; }
    for (const l of navigator.languages || [navigator.language || 'en']) {
        if (/^pt\b/i.test(l)) { return 'pt'; }
        if (/^zh\b/i.test(l)) { return 'zh'; }
        if (/^en\b/i.test(l)) { return 'en'; }
    }
    return 'en';
}

function applyLang(next) {
    lang = next;
    document.documentElement.lang = { en: 'en', pt: 'pt-BR', zh: 'zh-CN' }[lang];
    for (const el of nodes) {
        const k = el.dataset.i18n;
        el.innerHTML = tx(k);
    }
    document.title = JS[lang].title;
    const desc = document.querySelector('meta[name="description"]');
    if (desc) { desc.content = JS[lang].desc || DESC_EN; }
    const canon = document.querySelector('link[rel="canonical"]');
    if (canon) { canon.href = 'https://linuxhell.github.io/power-block/' + (lang === 'en' ? '' : `?lang=${lang}`); }
    for (const b of document.querySelectorAll('.lang button')) {
        b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
    }
    const paypal = document.getElementById('paypal');
    if (paypal) {
        const u = new URL(paypal.href);
        u.searchParams.set('currency_code', { pt: 'BRL', zh: 'CNY' }[lang] || 'USD');
        paypal.href = u.toString();
    }
    renderDemo();
    renderRule();
    renderRelease();
}

for (const b of document.querySelectorAll('.lang button')) {
    b.addEventListener('click', () => { store('pb.site.lang', b.dataset.lang); applyLang(b.dataset.lang); });
}

/* ---------- demo ---------- */
const wall = document.getElementById('demoWall');
const status = document.getElementById('demoStatus');
const statusText = document.getElementById('demoStatusText');
const demoBtn = document.getElementById('demoBtn');
const demoLog = document.getElementById('demoLog');
let neutralized = false;
let logTimers = [];

function renderLog(animated) {
    logTimers.forEach(clearTimeout); logTimers = [];
    demoLog.textContent = '';
    if (!neutralized) { return; }
    JS[lang].log.forEach((row, i) => {
        const add = () => {
            const li = document.createElement('li');
            li.className = row[0];
            const tag = document.createElement('i');
            tag.textContent = LOGWORD[lang][row[0]];
            const url = document.createElement('span');
            url.textContent = row[2] ? `${row[1]}  ·  ${row[2]}` : row[1];
            li.append(tag, url);
            demoLog.append(li);
        };
        if (animated) { logTimers.push(setTimeout(add, 180 * i)); } else { add(); }
    });
}

function renderDemo(animated = false) {
    if (!wall) { return; }
    wall.classList.toggle('down', neutralized);
    wall.setAttribute('aria-hidden', String(neutralized));
    status.classList.toggle('done', neutralized);
    statusText.textContent = neutralized ? JS[lang].neutralized : tx('demo.blocking');
    demoBtn.textContent = neutralized ? JS[lang].undo : tx('demo.neutralize');
    demoBtn.classList.toggle('undo', neutralized);
    renderLog(animated);
}

demoBtn?.addEventListener('click', () => { neutralized = !neutralized; renderDemo(true); });

/* ---------- rules chooser ---------- */
const RULES = [
    '||ads.example.net^$domain=site.com',
    '||ads.example.net^$script,domain=site.com',
    '||ads.example.net^',
    '@@||ads.example.net^$domain=site.com',
];
const rpRule = document.getElementById('rpRule');
function renderRule() {
    const sel = document.querySelector('input[name="rp"]:checked');
    const i = sel ? Number(sel.value) : 0;
    rpRule.textContent = RULES[i] || RULES[0];
    rpRule.classList.toggle('allow', i === 3);
}
for (const r of document.querySelectorAll('input[name="rp"]')) { r.addEventListener('change', renderRule); }

/* ---------- releases ---------- */
const dlLite = document.getElementById('dl-lite');
const dlLiteVer = document.getElementById('dl-lite-ver');
const dlFull = document.getElementById('dl-full');
const dlFullVer = document.getElementById('dl-full-ver');

function renderRelease() {
    if (release.lite) {
        dlLite.href = release.lite.url;
        dlLiteVer.textContent = JS[lang].version(release.lite.version);
    }
    if (release.full) {
        dlFull.href = release.full.url;
        dlFull.removeAttribute('aria-disabled');
        dlFull.removeAttribute('tabindex');
        dlFullVer.textContent = JS[lang].version(release.full.version);
    } else {
        dlFull.setAttribute('aria-disabled', 'true');
        dlFull.setAttribute('tabindex', '-1');
    }
}

async function fetchReleases() {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=30`, {
        headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) { return; }
    const list = await res.json();
    for (const rel of list) {
        if (rel.draft || rel.prerelease) { continue; }
        /* One release holds the packages of every browser: go by file name */
        for (const { name, browser_download_url: url } of rel.assets) {
            const match = /^power-block(-lite)?_(\d+(?:\.\d+){3})\.(chromium\.zip|firefox\.signed\.xpi)$/i.exec(name);
            if (!match || Boolean(match[1]) !== /^chromium/i.test(match[3])) { continue; }
            const kind = match[1] ? 'lite' : 'full', version = match[2];
            if (version.localeCompare(release[kind].version, 'en', { numeric: true }) < 0) { continue; }
            release[kind] = { url, version };
        }
    }
    renderRelease();
}

/* ---------- donation ---------- */
document.getElementById('copyMail')?.addEventListener('click', async ev => {
    const btn = ev.currentTarget;
    try {
        await navigator.clipboard.writeText(document.getElementById('mail').textContent.trim());
        btn.textContent = JS[lang].copied;
        setTimeout(() => { btn.textContent = tx('d.copy'); }, 1600);
    } catch { }
});

applyLang(pickInitialLang());
fetchReleases().catch(() => { });
})();
