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
        log: [
            ['blocked', 'qbp5y.site.com/e27011346a.min.js', 'carregador AntiAdBlockCore'],
            ['blocked', 'site.com/r/ads/kx9f3a.js', 'isca'],
            ['blocked', 'site.com/n7nv6s/polyfill.js', 'carregador reserva'],
            ['allowed', 'site.com/article.css', ''],
        ],
    },
};
const LOGWORD = { en: { blocked: 'blocked', allowed: 'allowed' }, pt: { blocked: 'bloqueado', allowed: 'permitido' } };

/* ---------- language ---------- */
const EN = {};
const nodes = [...document.querySelectorAll('[data-i18n]')];
for (const el of nodes) { EN[el.dataset.i18n] = el.innerHTML; }

let lang = 'en';
let release = { lite: null, full: null };

function store(k, v) { try { localStorage.setItem(k, v); } catch { } }
function load(k) { try { return localStorage.getItem(k); } catch { return null; } }

function pickInitialLang() {
    const q = new URLSearchParams(location.search).get('lang');
    if (q === 'pt' || q === 'en') { return q; }
    const saved = load('pb.site.lang');
    if (saved === 'pt' || saved === 'en') { return saved; }
    return (navigator.languages || [navigator.language || 'en'])
        .some(l => /^pt\b/i.test(l)) ? 'pt' : 'en';
}

function applyLang(next) {
    lang = next;
    document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
    for (const el of nodes) {
        const k = el.dataset.i18n;
        el.innerHTML = lang === 'pt' && PT[k] !== undefined ? PT[k] : EN[k];
    }
    document.title = JS[lang].title;
    for (const b of document.querySelectorAll('.lang button')) {
        b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
    }
    const paypal = document.getElementById('paypal');
    if (paypal) {
        const u = new URL(paypal.href);
        u.searchParams.set('currency_code', lang === 'pt' ? 'BRL' : 'USD');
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
    statusText.textContent = neutralized ? JS[lang].neutralized : (lang === 'pt' ? PT['demo.blocking'] : EN['demo.blocking']);
    demoBtn.textContent = neutralized ? JS[lang].undo : (lang === 'pt' ? PT['demo.neutralize'] : EN['demo.neutralize']);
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
        const tag = rel.tag_name || '';
        if (!release.lite && tag.startsWith('lite-v')) {
            const a = rel.assets.find(x => /\.zip$/i.test(x.name));
            if (a) { release.lite = { url: a.browser_download_url, version: tag.slice(6) }; }
        }
        if (!release.full && tag.startsWith('full-v')) {
            /* Only a Mozilla-signed build is offered: Firefox refuses unsigned ones. */
            const a = rel.assets.find(x => /\.signed\.xpi$/i.test(x.name) || /signed.*\.xpi$/i.test(x.name));
            if (a) { release.full = { url: a.browser_download_url, version: tag.slice(6) }; }
        }
        if (release.lite && release.full) { break; }
    }
    renderRelease();
}

/* ---------- donation ---------- */
document.getElementById('copyMail')?.addEventListener('click', async ev => {
    const btn = ev.currentTarget;
    try {
        await navigator.clipboard.writeText(document.getElementById('mail').textContent.trim());
        btn.textContent = JS[lang].copied;
        setTimeout(() => { btn.textContent = lang === 'pt' ? PT['d.copy'] : EN['d.copy']; }, 1600);
    } catch { }
});

applyLang(pickInitialLang());
fetchReleases().catch(() => { });
})();
