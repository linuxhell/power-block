/*******************************************************************************

    Power Block - languages (pt-BR, English, 简体中文)
    Copyright (C) 2026-present Power Block contributors
    License: GPLv3

    One choice for the WHOLE extension. The preference lives in
    storage.local ('pb.lang') and is mirrored to localStorage so that pages,
    and the patched uBO/uBOL i18n.js, can read it synchronously.

*******************************************************************************/

export const LANGS = [
    [ 'auto', 'Automático / Auto / 自动' ],
    [ 'pt_BR', 'Português (Brasil)' ],
    [ 'en', 'English' ],
    [ 'zh_CN', '简体中文' ],
];

const S = {
pt_BR: {
    'lang.label': 'Idioma',
    'lang.reload': 'Idioma alterado. As telas abertas serão recarregadas.',
    'dash.tools': 'Coletor e diagnóstico do Power Block', 'dash.report': 'Relatar problema', 'dash.based': 'Baseado no uBO Lite / uBlock Origin. Os créditos e a licença originais estão abaixo.',
    // popup
    'p.label': 'Anti-adblock',
    'p.none': 'Nenhum anti-adblock detectado',
    'p.internal': 'Página interna do navegador',
    'p.notScanned': 'Ainda não analisada',
    'p.notScannedSub': 'Clique em “Analisar” ou recarregue a página.',
    'p.neutralized': 'Neutralizado: {0}',
    'p.neutralizedWall': 'A parede anti-adblock ainda aparece. Use “Diagnosticar” para gerar o relatório .zip.',
    'p.neutralizedSince': 'Regra ativa em {0} desde {1}.',
    'p.unknown': 'Anti-adblock desconhecido',
    'p.blockingNow': 'Está bloqueando a página agora.',
    'p.present': 'Presente na página (confiança {0}).',
    'p.conf.high': 'alta', 'p.conf.med': 'média', 'p.conf.low': 'baixa',
    'p.neutralize': 'Neutralizar',
    'p.hard': 'Este fornecedor costuma ser difícil. Se continuar, use “Diagnosticar”.',
    'p.undo': 'Desfazer neutralização',
    'p.userScriptsTip': 'Dica: ative “Permitir scripts de usuário” nos detalhes da extensão para que as regras de script (+js) também funcionem. O motor do Power Block já está ativo mesmo sem isso.',
    'p.evidence': 'Evidências',
    'p.wall': 'parede', 'p.backdrop': 'fundo',
    'p.scan': 'Analisar', 'p.scanTip': 'Analisar de novo',
    'p.collector': 'Coletor', 'p.collectorTip': 'Abrir o coletor: tudo o que esta página carregou',
    'p.diagnose': 'Diagnosticar', 'p.diagnoseTip': 'Diagnosticar este site e gerar .zip',
    'p.rightClick': 'Restaurar clique direito / copiar neste site',
    'p.update': 'Versão {0} disponível', 'p.updateNow': 'Atualizar agora', 'p.download': 'Baixar',
    'p.failed': 'Falhou',
    'ev.meta': 'meta', 'ev.script': 'script', 'ev.global': 'global', 'ev.dom': 'DOM', 'ev.inline': 'inline', 'ev.wall': 'parede',
    'sig.generic': 'Anti-adblock genérico (não catalogado)',
    'sig.bait-script': 'Detector por script-isca (canRunAds / ads.js)',
    'sig.ad-inserter': 'Ad Inserter – detecção de adblock',
    // collector page
    'c.title': 'Power Block — Coletor',
    'c.nav.collector': 'Coletor', 'c.nav.diag': 'Diagnosticar site', 'c.nav.rules': 'Minhas regras', 'c.nav.state': 'Estado interno',
    'c.allTabs': 'Todas as abas',
    'c.src.net': 'rede', 'c.src.detector': 'detector', 'c.src.defuser': 'neutralizador', 'c.src.cleanup': 'limpeza', 'c.src.page': 'página', 'c.src.ext': 'extensão',
    'c.show.all': 'tudo', 'c.show.blocked': 'só bloqueados', 'c.show.allowed': 'só permitidos', 'c.show.redirected': 'só redirecionados', 'c.show.scripts': 'só scripts', 'c.show.frames': 'só frames', 'c.show.thirdparty': 'só de terceiros', 'c.show.alerts': 'alertas anti-adblock', 'c.show.errors': 'erros',
    'c.filter': 'filtrar (texto ou /regex/)',
    'c.pause': 'Pausar', 'c.resume': 'Continuar', 'c.clear': 'Limpar', 'c.export': 'Exportar',
    'c.count': '{0} de {1}',
    'c.col.time': 'hora', 'c.col.rule': 'regra', 'c.col.list': 'lista', 'c.col.type': 'tipo', 'c.col.url': 'endereço',
    'c.status.blocked': 'bloqueado', 'c.status.allowed': 'permitido', 'c.status.redirected': 'redirecionado', 'c.status.ok': 'carregado', 'c.status.error': 'erro', 'c.status.pageload': 'página carregada',
    'c.noRuleInfo': 'Regras casadas só aparecem com a extensão carregada sem empacotar (modo desenvolvedor).',
    'c.createRule': 'Criar regra', 'c.undoRule': 'Desfazer regra', 'r.removed': 'Regra desfeita. Recarregue o site para ver o efeito.', 'c.details': 'Detalhes', 'c.copyUrl': 'Copiar endereço', 'c.copied': 'Copiado!',
    'c.d.url': 'Endereço', 'c.d.domain': 'Domínio', 'c.d.site': 'Site (contexto)', 'c.d.type': 'Tipo', 'c.d.status': 'Situação', 'c.d.rule': 'Regra', 'c.d.list': 'Lista', 'c.d.time': 'Hora', 'c.d.tab': 'Aba',
    'c.empty': 'Nada coletado ainda. Abra ou recarregue um site.',
    // rule wizard
    'r.title': 'Criar regra',
    'r.what': 'O que você quer fazer com {0}?',
    'r.opt.blockHostSite': 'Bloquear tudo de {0} só neste site ({1})',
    'r.opt.blockHostAll': 'Bloquear tudo de {0} em todos os sites',
    'r.opt.blockTypeSite': 'Bloquear só {2} de {0} neste site ({1})',
    'r.opt.blockUrl': 'Bloquear só este endereço exato',
    'r.opt.allowHostSite': 'Liberar {0} neste site ({1}) — use se o bloqueio quebrou algo',
    'r.opt.hideElement': 'Esconder este elemento neste site ({1})',
    'r.preview': 'Regra que será criada',
    'r.create': 'Criar regra', 'r.cancel': 'Cancelar', 'r.test': 'Testar no site', 'r.testing': 'Testando a regra no site (temporária): {0}', 'r.testHint': 'O site foi recarregado com a regra. Veja o resultado e decida:', 'r.keep': 'Manter regra', 'r.discard': 'Descartar', 'r.discarded': 'Prévia descartada. O site foi recarregado sem a regra.', 'r.goSite': 'Ver o site', 'r.noTab': 'Abra o site em uma aba para testar a regra.',
    'r.created': 'Regra criada. Recarregue o site para ver o efeito.',
    'r.reload': 'Recarregar o site',
    'r.type.script': 'scripts', 'r.type.image': 'imagens', 'r.type.sub_frame': 'frames', 'r.type.xmlhttprequest': 'conexões (XHR/fetch)', 'r.type.stylesheet': 'estilos (CSS)', 'r.type.media': 'mídia', 'r.type.font': 'fontes', 'r.type.other': 'outros',
    'mr.title': 'Minhas regras',
    'mr.intro': 'Regras criadas pelo Power Block. Todas ficam em Painel → Meus filtros e podem ser removidas aqui ou lá.',
    'mr.neutralized': 'Sites neutralizados',
    'mr.rules': 'Regras criadas no coletor',
    'mr.none': 'Nenhuma regra.',
    'mr.remove': 'Remover',
    'mr.col.site': 'site', 'mr.col.what': 'anti-adblock', 'mr.col.since': 'desde', 'mr.col.rule': 'regra', 'mr.col.desc': 'descrição',
    // diagnosis
    'd.h': 'Diagnóstico cirúrgico de um site',
    'd.p1': 'O Power Block recarrega a página com um gravador que registra tudo o que importa para anti-adblock: requisições bloqueadas e qual regra bloqueou, iscas checadas, erros de script, timers e janelas de aviso, paredes que aparecem e o estado de todos os filtros. No fim, gera um arquivo .zip para você anexar ao relatório.',
    'd.warn': 'O .zip pode conter endereços e o HTML da página. Revise antes de compartilhar se o site tiver dados pessoais.',
    'd.tab': 'Aba:', 'd.secs': 'Gravar por', 'd.s': 's',
    'd.shot': 'captura de tela', 'd.html': 'HTML da página', 'd.neutral': 'testar também com neutralização (2ª gravação)',
    'd.start': 'Iniciar diagnóstico',
    'd.rec1': 'Gravação 1', 'd.rec2': 'Gravação 2 (neutralizado)',
    'd.starting': '{0}: iniciando gravador…', 'd.reloading': '{0}: recarregando {1}…', 'd.recording': '{0}: gravando… {1}s', 'd.recorded': '{0}: {1} eventos gravados ✓', 'd.failed': '{0}: falhou ({1})',
    'd.collect': 'Coletando página e estado interno…', 'd.shotStep': 'Captura de tela…', 'd.unavailable': '(indisponível)',
    'd.applyN': 'Aplicando neutralização para a 2ª gravação…', 'd.zip': 'Gerando .zip…', 'd.done': 'Arquivo gerado ({0} KB) ✓', 'd.error': 'Erro: {0}',
    'd.readme': 'Relatório de diagnóstico do Power Block.\nAnexe este .zip em uma issue: https://github.com/linuxhell/power-block/issues/new\n\nRESUMO.md            achados automáticos (comece por aqui)\nevents.jsonl         todos os eventos: rede, regras, gravador da página, detector, neutralizador\ntab-state.json       detecção de anti-adblock desta aba\nextension-state.json configuração, listas ativas, regras dinâmicas, scripts registrados\npage.json / .html    estrutura da página no fim da gravação\nscreenshot.png       como a página estava',
    // report (RESUMO.md)
    's.title': 'Diagnóstico Power Block — {0}', 's.url': 'URL: {0}', 's.rec': 'Gravação: {0} ({1} s)', 's.ver': 'Versão: {0}',
    's.detected': 'Anti-adblock detectado', 's.noneSig': 'nenhum por assinatura',
    's.neutralized': 'neutralizado: {0}', 's.yes': 'sim', 's.no': 'não', 's.scriptlets': 'scriptlets (+js) disponíveis: {0}', 's.noUS': 'NÃO (scripts de usuário desativados)',
    's.findings': 'Achados', 's.wallSeen': 'Parede anti-adblock VISÍVEL ({0}x). Primeira em +{1}ms: {2}', 's.noWall': 'Nenhuma parede anti-adblock visível durante a gravação.',
    's.wallRemoved': 'O Power Block removeu uma parede {0}x: o anti-adblock ainda está rodando e ela pode voltar. {1}',
    's.bait': 'O site checou {0} isca(s) escondida(s) pelos filtros — detecção por ISCA (cosmética). Ex.: {1}', 's.origin': '  origem: {0}',
    's.baitNet': '{0} requisição(ões)-isca bloqueada(s) — detecção por REDE provável. Ex.: {1} (regra {2})',
    's.resBait': 'A página observou falha de carregamento de recurso de anúncio (onerror): {0}',
    's.dialogs': 'Janelas alert/confirm: {0}', 's.timers': 'Código anti-adblock executado via timer/eval/inline ({0}). Ex.: {1}',
    's.errors': '{0} erro(s) JS/CSP na página. Ex.: {1}', 's.locked': 'Rolagem/cliques da página travados (overflow hidden / pointer-events none).',
    's.noRec': 'ATENÇÃO: o gravador não registrou eventos (página não recarregou, CSP ou frame sem acesso).',
    's.net': 'Rede: {0} requisições, {1} bloqueadas, {2} redirecionadas, {3} regras casadas.',
    's.overlays': 'Overlays fixos grandes no fim: {0} (ver page.json).',
    's.blocks': 'Bloqueios (rede)', 's.suggest': 'Sugestão automática',
    's.sugNeutralize': 'Clique em “Neutralizar” no popup e repita o diagnóstico (ou marque a 2ª gravação).',
    's.sugAttach': 'A neutralização não bastou: anexe este .zip ao relatório para uma regra/versão nova.',
    's.sugBait': 'Detecção por isca: o neutralizador deveria mascarar; veja a pilha em events.jsonl.',
    's.sugException': 'Considere uma exceção/redirect para {0}',
    's.sugNothing': 'Nada bloqueando a página nesta gravação.',
    // background
    'b.noTab': 'Sem dados desta aba. Recarregue a página.', 'b.badUrl': 'Endereço inválido',
    'b.neutralized': 'Neutralizado: {0} em {1}', 'b.unneutralized': 'Neutralização removida: {0}',
    'b.blockComment': '! Criado pelo botão "Neutralizar". Apague este bloco para desfazer.',
    'b.rcOn': 'Clique direito restaurado em {0}', 'b.rcOff': 'Clique direito normal em {0}',
    'b.diagStart': 'Diagnóstico iniciado em {0}',
    'b.titleDetected': 'Power Block — anti-adblock detectado: {0}', 'b.titleNeutralized': 'Power Block — {0}: neutralizado', 'b.titleStillWall': ' (parede ainda visível!)',
    'b.ruleAdded': 'Regra criada: {0}', 'b.previewOn': 'Prévia da regra aplicada: {0}', 'b.previewOff': 'Prévia removida: {0}', 'b.ruleRemoved': 'Regra removida: {0}',
    'b.wall': 'PAREDE VISÍVEL', 'b.wallGeneric': 'parede anti-adblock',
    'b.cssApplied': 'CSS de usuário aplicado: {0}',
    'm.picker': 'Bloquear elemento… (Power Block)', 'm.zapper': 'Remover elemento temporariamente (zapper)', 'm.collector': 'Abrir o coletor do Power Block',
    'u.title': 'Power Block {0} disponível', 'u.msg': 'Clique para baixar. Com o atualizador instalado isso acontece sozinho.',
    'u.found': 'Atualização disponível: {0} (instalada: {1})', 'u.disk': 'Nova versão no disco ({0}); recarregando', 'u.applying': 'Atualização {0} baixada; aplicando',
},

en: {
    'lang.label': 'Language',
    'lang.reload': 'Language changed. Open screens will reload.',
    'dash.tools': 'Power Block logger and diagnosis', 'dash.report': 'Report a problem', 'dash.based': 'Based on uBO Lite / uBlock Origin. Original credits and license below.',
    'p.label': 'Anti-adblock',
    'p.none': 'No anti-adblock detected',
    'p.internal': 'Internal browser page',
    'p.notScanned': 'Not analyzed yet',
    'p.notScannedSub': 'Click “Analyze” or reload the page.',
    'p.neutralized': 'Neutralized: {0}',
    'p.neutralizedWall': 'The anti-adblock wall still shows. Use “Diagnose” to create the .zip report.',
    'p.neutralizedSince': 'Rule active on {0} since {1}.',
    'p.unknown': 'Unknown anti-adblock',
    'p.blockingNow': 'It is blocking the page right now.',
    'p.present': 'Present on the page (confidence: {0}).',
    'p.conf.high': 'high', 'p.conf.med': 'medium', 'p.conf.low': 'low',
    'p.neutralize': 'Neutralize',
    'p.hard': 'This vendor is usually hard to beat. If it persists, use “Diagnose”.',
    'p.undo': 'Undo neutralization',
    'p.userScriptsTip': 'Tip: enable “Allow user scripts” in the extension details so script rules (+js) also work. The Power Block engine is already active without it.',
    'p.evidence': 'Evidence',
    'p.wall': 'wall', 'p.backdrop': 'backdrop',
    'p.scan': 'Analyze', 'p.scanTip': 'Analyze again',
    'p.collector': 'Logger', 'p.collectorTip': 'Open the logger: everything this page loaded',
    'p.diagnose': 'Diagnose', 'p.diagnoseTip': 'Diagnose this site and create a .zip',
    'p.rightClick': 'Restore right click / copy on this site',
    'p.update': 'Version {0} available', 'p.updateNow': 'Update now', 'p.download': 'Download',
    'p.failed': 'Failed',
    'ev.meta': 'meta', 'ev.script': 'script', 'ev.global': 'global', 'ev.dom': 'DOM', 'ev.inline': 'inline', 'ev.wall': 'wall',
    'sig.generic': 'Generic anti-adblock (not catalogued)',
    'sig.bait-script': 'Bait-script detector (canRunAds / ads.js)',
    'sig.ad-inserter': 'Ad Inserter – adblock detection',
    'c.title': 'Power Block — Logger',
    'c.nav.collector': 'Logger', 'c.nav.diag': 'Diagnose site', 'c.nav.rules': 'My rules', 'c.nav.state': 'Internal state',
    'c.allTabs': 'All tabs',
    'c.src.net': 'network', 'c.src.detector': 'detector', 'c.src.defuser': 'neutralizer', 'c.src.cleanup': 'cleanup', 'c.src.page': 'page', 'c.src.ext': 'extension',
    'c.show.all': 'everything', 'c.show.blocked': 'blocked only', 'c.show.allowed': 'allowed only', 'c.show.redirected': 'redirected only', 'c.show.scripts': 'scripts only', 'c.show.frames': 'frames only', 'c.show.thirdparty': 'third-party only', 'c.show.alerts': 'anti-adblock alerts', 'c.show.errors': 'errors',
    'c.filter': 'filter (text or /regex/)',
    'c.pause': 'Pause', 'c.resume': 'Resume', 'c.clear': 'Clear', 'c.export': 'Export',
    'c.count': '{0} of {1}',
    'c.col.time': 'time', 'c.col.rule': 'rule', 'c.col.list': 'list', 'c.col.type': 'type', 'c.col.url': 'address',
    'c.status.blocked': 'blocked', 'c.status.allowed': 'allowed', 'c.status.redirected': 'redirected', 'c.status.ok': 'loaded', 'c.status.error': 'error', 'c.status.pageload': 'page loaded',
    'c.noRuleInfo': 'Matched rules only show when the extension is loaded unpacked (developer mode).',
    'c.createRule': 'Create rule', 'c.undoRule': 'Undo rule', 'r.removed': 'Rule undone. Reload the site to see the effect.', 'c.details': 'Details', 'c.copyUrl': 'Copy address', 'c.copied': 'Copied!',
    'c.d.url': 'Address', 'c.d.domain': 'Domain', 'c.d.site': 'Site (context)', 'c.d.type': 'Type', 'c.d.status': 'Status', 'c.d.rule': 'Rule', 'c.d.list': 'List', 'c.d.time': 'Time', 'c.d.tab': 'Tab',
    'c.empty': 'Nothing collected yet. Open or reload a site.',
    'r.title': 'Create rule',
    'r.what': 'What do you want to do with {0}?',
    'r.opt.blockHostSite': 'Block everything from {0} on this site only ({1})',
    'r.opt.blockHostAll': 'Block everything from {0} on all sites',
    'r.opt.blockTypeSite': 'Block only {2} from {0} on this site ({1})',
    'r.opt.blockUrl': 'Block only this exact address',
    'r.opt.allowHostSite': 'Allow {0} on this site ({1}) — use it if blocking broke something',
    'r.opt.hideElement': 'Hide this element on this site ({1})',
    'r.preview': 'Rule to be created',
    'r.create': 'Create rule', 'r.cancel': 'Cancel', 'r.test': 'Test on the site', 'r.testing': 'Testing the rule on the site (temporary): {0}', 'r.testHint': 'The site was reloaded with the rule. Check the result and decide:', 'r.keep': 'Keep rule', 'r.discard': 'Discard', 'r.discarded': 'Preview discarded. The site was reloaded without the rule.', 'r.goSite': 'Show the site', 'r.noTab': 'Open the site in a tab to test the rule.',
    'r.created': 'Rule created. Reload the site to see the effect.',
    'r.reload': 'Reload the site',
    'r.type.script': 'scripts', 'r.type.image': 'images', 'r.type.sub_frame': 'frames', 'r.type.xmlhttprequest': 'connections (XHR/fetch)', 'r.type.stylesheet': 'stylesheets (CSS)', 'r.type.media': 'media', 'r.type.font': 'fonts', 'r.type.other': 'other',
    'mr.title': 'My rules',
    'mr.intro': 'Rules created by Power Block. They all live in Dashboard → My filters and can be removed here or there.',
    'mr.neutralized': 'Neutralized sites',
    'mr.rules': 'Rules created in the logger',
    'mr.none': 'No rules.',
    'mr.remove': 'Remove',
    'mr.col.site': 'site', 'mr.col.what': 'anti-adblock', 'mr.col.since': 'since', 'mr.col.rule': 'rule', 'mr.col.desc': 'description',
    'd.h': 'Surgical site diagnosis',
    'd.p1': 'Power Block reloads the page with a recorder that captures everything relevant to anti-adblock: blocked requests and which rule blocked them, bait checks, script errors, timers and dialogs, walls that appear and the state of every filter. At the end it creates a .zip file for you to attach to a report.',
    'd.warn': 'The .zip may contain addresses and the page HTML. Review it before sharing if the site has personal data.',
    'd.tab': 'Tab:', 'd.secs': 'Record for', 'd.s': 's',
    'd.shot': 'screenshot', 'd.html': 'page HTML', 'd.neutral': 'also test with neutralization (2nd recording)',
    'd.start': 'Start diagnosis',
    'd.rec1': 'Recording 1', 'd.rec2': 'Recording 2 (neutralized)',
    'd.starting': '{0}: starting recorder…', 'd.reloading': '{0}: reloading {1}…', 'd.recording': '{0}: recording… {1}s', 'd.recorded': '{0}: {1} events recorded ✓', 'd.failed': '{0}: failed ({1})',
    'd.collect': 'Collecting page and internal state…', 'd.shotStep': 'Screenshot…', 'd.unavailable': '(unavailable)',
    'd.applyN': 'Applying neutralization for the 2nd recording…', 'd.zip': 'Creating .zip…', 'd.done': 'File created ({0} KB) ✓', 'd.error': 'Error: {0}',
    'd.readme': 'Power Block diagnosis report.\nAttach this .zip to an issue: https://github.com/linuxhell/power-block/issues/new\n\nRESUMO.md            automatic findings (start here)\nevents.jsonl         every event: network, rules, page recorder, detector, neutralizer\ntab-state.json       anti-adblock detection for this tab\nextension-state.json settings, enabled lists, dynamic rules, registered scripts\npage.json / .html    page structure at the end of the recording\nscreenshot.png       what the page looked like',
    's.title': 'Power Block diagnosis — {0}', 's.url': 'URL: {0}', 's.rec': 'Recording: {0} ({1} s)', 's.ver': 'Version: {0}',
    's.detected': 'Anti-adblock detected', 's.noneSig': 'none by signature',
    's.neutralized': 'neutralized: {0}', 's.yes': 'yes', 's.no': 'no', 's.scriptlets': 'scriptlets (+js) available: {0}', 's.noUS': 'NO (user scripts disabled)',
    's.findings': 'Findings', 's.wallSeen': 'Anti-adblock wall VISIBLE ({0}x). First at +{1}ms: {2}', 's.noWall': 'No anti-adblock wall visible during the recording.',
    's.wallRemoved': 'Power Block removed a wall {0}x: the anti-adblock is still running and it may come back. {1}',
    's.bait': 'The site checked {0} bait(s) hidden by filters — BAIT (cosmetic) detection. E.g.: {1}', 's.origin': '  origin: {0}',
    's.baitNet': '{0} bait request(s) blocked — NETWORK detection likely. E.g.: {1} (rule {2})',
    's.resBait': 'The page observed an ad resource failing to load (onerror): {0}',
    's.dialogs': 'alert/confirm dialogs: {0}', 's.timers': 'Anti-adblock code run via timer/eval/inline ({0}). E.g.: {1}',
    's.errors': '{0} JS/CSP error(s) on the page. E.g.: {1}', 's.locked': 'Page scrolling/clicks locked (overflow hidden / pointer-events none).',
    's.noRec': 'WARNING: the recorder captured no events (page did not reload, CSP or inaccessible frame).',
    's.net': 'Network: {0} requests, {1} blocked, {2} redirected, {3} matched rules.',
    's.overlays': 'Large fixed overlays at the end: {0} (see page.json).',
    's.blocks': 'Blocked (network)', 's.suggest': 'Automatic suggestion',
    's.sugNeutralize': 'Click “Neutralize” in the popup and run the diagnosis again (or tick the 2nd recording).',
    's.sugAttach': 'Neutralization was not enough: attach this .zip to the report for a new rule/version.',
    's.sugBait': 'Bait detection: the neutralizer should mask it; see the stack in events.jsonl.',
    's.sugException': 'Consider an exception/redirect for {0}',
    's.sugNothing': 'Nothing blocking the page in this recording.',
    'b.noTab': 'No data for this tab. Reload the page.', 'b.badUrl': 'Invalid address',
    'b.neutralized': 'Neutralized: {0} on {1}', 'b.unneutralized': 'Neutralization removed: {0}',
    'b.blockComment': '! Created by the "Neutralize" button. Delete this block to undo.',
    'b.rcOn': 'Right click restored on {0}', 'b.rcOff': 'Right click back to normal on {0}',
    'b.diagStart': 'Diagnosis started on {0}',
    'b.titleDetected': 'Power Block — anti-adblock detected: {0}', 'b.titleNeutralized': 'Power Block — {0}: neutralized', 'b.titleStillWall': ' (wall still visible!)',
    'b.ruleAdded': 'Rule created: {0}', 'b.previewOn': 'Rule preview applied: {0}', 'b.previewOff': 'Preview removed: {0}', 'b.ruleRemoved': 'Rule removed: {0}',
    'b.wall': 'WALL VISIBLE', 'b.wallGeneric': 'anti-adblock wall',
    'b.cssApplied': 'User CSS applied: {0}',
    'm.picker': 'Block element… (Power Block)', 'm.zapper': 'Remove element temporarily (zapper)', 'm.collector': 'Open the Power Block logger',
    'u.title': 'Power Block {0} available', 'u.msg': 'Click to download. With the updater installed this happens by itself.',
    'u.found': 'Update available: {0} (installed: {1})', 'u.disk': 'New version on disk ({0}); reloading', 'u.applying': 'Update {0} downloaded; applying',
},

zh_CN: {
    'lang.label': '语言',
    'lang.reload': '语言已更改，已打开的页面将重新加载。',
    'dash.tools': 'Power Block 记录器与诊断', 'dash.report': '报告问题', 'dash.based': '基于 uBO Lite / uBlock Origin。原始致谢与许可证见下文。',
    'p.label': '反广告拦截',
    'p.none': '未检测到反广告拦截',
    'p.internal': '浏览器内部页面',
    'p.notScanned': '尚未分析',
    'p.notScannedSub': '点击“分析”或重新加载页面。',
    'p.neutralized': '已中和：{0}',
    'p.neutralizedWall': '反广告拦截遮罩仍然显示。请使用“诊断”生成 .zip 报告。',
    'p.neutralizedSince': '规则自 {1} 起在 {0} 上生效。',
    'p.unknown': '未知的反广告拦截',
    'p.blockingNow': '它正在阻挡此页面。',
    'p.present': '存在于页面中（可信度：{0}）。',
    'p.conf.high': '高', 'p.conf.med': '中', 'p.conf.low': '低',
    'p.neutralize': '中和',
    'p.hard': '该供应商通常较难对付。如果仍然出现，请使用“诊断”。',
    'p.undo': '撤销中和',
    'p.userScriptsTip': '提示：在扩展详情中启用“允许用户脚本”，以便脚本规则（+js）也能生效。即使不启用，Power Block 引擎也已在运行。',
    'p.evidence': '证据',
    'p.wall': '遮罩', 'p.backdrop': '背景',
    'p.scan': '分析', 'p.scanTip': '重新分析',
    'p.collector': '记录器', 'p.collectorTip': '打开记录器：此页面加载的所有内容',
    'p.diagnose': '诊断', 'p.diagnoseTip': '诊断此网站并生成 .zip',
    'p.rightClick': '在此网站恢复右键 / 复制',
    'p.update': '版本 {0} 可用', 'p.updateNow': '立即更新', 'p.download': '下载',
    'p.failed': '失败',
    'ev.meta': 'meta', 'ev.script': '脚本', 'ev.global': '全局变量', 'ev.dom': 'DOM', 'ev.inline': '内联', 'ev.wall': '遮罩',
    'sig.generic': '通用反广告拦截（未收录）',
    'sig.bait-script': '诱饵脚本检测器（canRunAds / ads.js）',
    'sig.ad-inserter': 'Ad Inserter – 广告拦截检测',
    'c.title': 'Power Block — 记录器',
    'c.nav.collector': '记录器', 'c.nav.diag': '诊断网站', 'c.nav.rules': '我的规则', 'c.nav.state': '内部状态',
    'c.allTabs': '所有标签页',
    'c.src.net': '网络', 'c.src.detector': '检测器', 'c.src.defuser': '中和器', 'c.src.cleanup': '清理', 'c.src.page': '页面', 'c.src.ext': '扩展',
    'c.show.all': '全部', 'c.show.blocked': '仅已拦截', 'c.show.allowed': '仅已放行', 'c.show.redirected': '仅已重定向', 'c.show.scripts': '仅脚本', 'c.show.frames': '仅框架', 'c.show.thirdparty': '仅第三方', 'c.show.alerts': '反广告拦截警报', 'c.show.errors': '错误',
    'c.filter': '筛选（文本或 /正则/）',
    'c.pause': '暂停', 'c.resume': '继续', 'c.clear': '清空', 'c.export': '导出',
    'c.count': '{0} / {1}',
    'c.col.time': '时间', 'c.col.rule': '规则', 'c.col.list': '列表', 'c.col.type': '类型', 'c.col.url': '地址',
    'c.status.blocked': '已拦截', 'c.status.allowed': '已放行', 'c.status.redirected': '已重定向', 'c.status.ok': '已加载', 'c.status.error': '错误', 'c.status.pageload': '页面已加载',
    'c.noRuleInfo': '只有以“加载已解压的扩展”（开发者模式）方式加载时才会显示匹配的规则。',
    'c.createRule': '创建规则', 'c.undoRule': '撤销规则', 'r.removed': '规则已撤销。重新加载网站即可看到效果。', 'c.details': '详情', 'c.copyUrl': '复制地址', 'c.copied': '已复制！',
    'c.d.url': '地址', 'c.d.domain': '域名', 'c.d.site': '网站（上下文）', 'c.d.type': '类型', 'c.d.status': '状态', 'c.d.rule': '规则', 'c.d.list': '列表', 'c.d.time': '时间', 'c.d.tab': '标签页',
    'c.empty': '尚未收集到内容。请打开或重新加载一个网站。',
    'r.title': '创建规则',
    'r.what': '你想对 {0} 做什么？',
    'r.opt.blockHostSite': '仅在此网站（{1}）拦截来自 {0} 的所有内容',
    'r.opt.blockHostAll': '在所有网站拦截来自 {0} 的所有内容',
    'r.opt.blockTypeSite': '仅在此网站（{1}）拦截来自 {0} 的{2}',
    'r.opt.blockUrl': '仅拦截这个确切地址',
    'r.opt.allowHostSite': '在此网站（{1}）放行 {0} — 如果拦截导致网站异常请使用',
    'r.opt.hideElement': '在此网站（{1}）隐藏此元素',
    'r.preview': '将创建的规则',
    'r.create': '创建规则', 'r.cancel': '取消', 'r.test': '在网站上测试', 'r.testing': '正在网站上测试规则（临时）：{0}', 'r.testHint': '网站已使用该规则重新加载。请查看效果后决定：', 'r.keep': '保留规则', 'r.discard': '放弃', 'r.discarded': '已放弃预览。网站已在没有该规则的情况下重新加载。', 'r.goSite': '查看网站', 'r.noTab': '请在标签页中打开该网站以测试规则。',
    'r.created': '规则已创建。重新加载网站即可看到效果。',
    'r.reload': '重新加载网站',
    'r.type.script': '脚本', 'r.type.image': '图片', 'r.type.sub_frame': '框架', 'r.type.xmlhttprequest': '连接（XHR/fetch）', 'r.type.stylesheet': '样式表（CSS）', 'r.type.media': '媒体', 'r.type.font': '字体', 'r.type.other': '其他',
    'mr.title': '我的规则',
    'mr.intro': '由 Power Block 创建的规则。它们都位于 控制面板 → 我的过滤规则 中，可以在这里或那里删除。',
    'mr.neutralized': '已中和的网站',
    'mr.rules': '在记录器中创建的规则',
    'mr.none': '没有规则。',
    'mr.remove': '删除',
    'mr.col.site': '网站', 'mr.col.what': '反广告拦截', 'mr.col.since': '自', 'mr.col.rule': '规则', 'mr.col.desc': '说明',
    'd.h': '网站精准诊断',
    'd.p1': 'Power Block 会用记录器重新加载页面，记录与反广告拦截相关的一切：被拦截的请求以及拦截它的规则、诱饵检查、脚本错误、定时器和提示框、出现的遮罩以及所有过滤规则的状态。最后会生成一个 .zip 文件，供你附加到报告中。',
    'd.warn': '.zip 可能包含网址和页面 HTML。如果网站含有个人数据，请在分享前检查。',
    'd.tab': '标签页：', 'd.secs': '记录时长', 'd.s': '秒',
    'd.shot': '截图', 'd.html': '页面 HTML', 'd.neutral': '同时在中和后测试（第 2 次记录）',
    'd.start': '开始诊断',
    'd.rec1': '记录 1', 'd.rec2': '记录 2（已中和）',
    'd.starting': '{0}：正在启动记录器…', 'd.reloading': '{0}：正在重新加载 {1}…', 'd.recording': '{0}：正在记录… {1} 秒', 'd.recorded': '{0}：已记录 {1} 个事件 ✓', 'd.failed': '{0}：失败（{1}）',
    'd.collect': '正在收集页面和内部状态…', 'd.shotStep': '截图…', 'd.unavailable': '（不可用）',
    'd.applyN': '正在为第 2 次记录应用中和…', 'd.zip': '正在生成 .zip…', 'd.done': '文件已生成（{0} KB）✓', 'd.error': '错误：{0}',
    'd.readme': 'Power Block 诊断报告。\n请将此 .zip 附加到 issue：https://github.com/linuxhell/power-block/issues/new\n\nRESUMO.md            自动发现（从这里开始）\nevents.jsonl         所有事件：网络、规则、页面记录器、检测器、中和器\ntab-state.json       此标签页的反广告拦截检测\nextension-state.json 设置、已启用列表、动态规则、已注册脚本\npage.json / .html    记录结束时的页面结构\nscreenshot.png       页面当时的样子',
    's.title': 'Power Block 诊断 — {0}', 's.url': 'URL：{0}', 's.rec': '记录：{0}（{1} 秒）', 's.ver': '版本：{0}',
    's.detected': '检测到的反广告拦截', 's.noneSig': '没有匹配的特征',
    's.neutralized': '已中和：{0}', 's.yes': '是', 's.no': '否', 's.scriptlets': '脚本规则（+js）可用：{0}', 's.noUS': '否（用户脚本已禁用）',
    's.findings': '发现', 's.wallSeen': '反广告拦截遮罩可见（{0} 次）。首次出现于 +{1}ms：{2}', 's.noWall': '记录期间没有可见的反广告拦截遮罩。',
    's.wallRemoved': 'Power Block 移除了遮罩 {0} 次：反广告拦截脚本仍在运行，遮罩可能再次出现。{1}',
    's.bait': '网站检查了 {0} 个被过滤规则隐藏的诱饵 — 诱饵（外观）检测。例如：{1}', 's.origin': '  来源：{0}',
    's.baitNet': '{0} 个诱饵请求被拦截 — 可能是网络检测。例如：{1}（规则 {2}）',
    's.resBait': '页面观察到广告资源加载失败（onerror）：{0}',
    's.dialogs': 'alert/confirm 对话框：{0}', 's.timers': '通过定时器/eval/内联执行的反广告拦截代码（{0}）。例如：{1}',
    's.errors': '页面上有 {0} 个 JS/CSP 错误。例如：{1}', 's.locked': '页面滚动/点击被锁定（overflow hidden / pointer-events none）。',
    's.noRec': '警告：记录器没有记录到事件（页面未重新加载、CSP 或无法访问的框架）。',
    's.net': '网络：{0} 个请求，{1} 个被拦截，{2} 个被重定向，{3} 条规则匹配。',
    's.overlays': '结束时的大型固定遮罩：{0} 个（见 page.json）。',
    's.blocks': '拦截（网络）', 's.suggest': '自动建议',
    's.sugNeutralize': '在弹出窗口中点击“中和”，然后重新诊断（或勾选第 2 次记录）。',
    's.sugAttach': '中和不够：请将此 .zip 附加到报告，以获得新规则/新版本。',
    's.sugBait': '诱饵检测：中和器应当会屏蔽它；请查看 events.jsonl 中的调用栈。',
    's.sugException': '可以考虑为 {0} 添加例外/重定向',
    's.sugNothing': '本次记录中没有内容阻挡页面。',
    'b.noTab': '此标签页没有数据。请重新加载页面。', 'b.badUrl': '无效地址',
    'b.neutralized': '已中和：{1} 上的 {0}', 'b.unneutralized': '已移除中和：{0}',
    'b.blockComment': '! 由“中和”按钮创建。删除此区块即可撤销。',
    'b.rcOn': '已在 {0} 恢复右键', 'b.rcOff': '{0} 的右键已恢复默认',
    'b.diagStart': '已在 {0} 开始诊断',
    'b.titleDetected': 'Power Block — 检测到反广告拦截：{0}', 'b.titleNeutralized': 'Power Block — {0}：已中和', 'b.titleStillWall': '（遮罩仍可见！）',
    'b.ruleAdded': '已创建规则：{0}', 'b.previewOn': '已应用规则预览：{0}', 'b.previewOff': '已移除预览：{0}', 'b.ruleRemoved': '已删除规则：{0}',
    'b.wall': '遮罩可见', 'b.wallGeneric': '反广告拦截遮罩',
    'b.cssApplied': '已应用用户 CSS：{0}',
    'm.picker': '拦截元素…（Power Block）', 'm.zapper': '临时移除元素（zapper）', 'm.collector': '打开 Power Block 记录器',
    'u.title': 'Power Block {0} 可用', 'u.msg': '点击下载。安装更新程序后会自动完成。',
    'u.found': '有可用更新：{0}（已安装：{1}）', 'u.disk': '磁盘上有新版本（{0}）；正在重新加载', 'u.applying': '更新 {0} 已下载；正在应用',
},
};

/******************************************************************************/

let current = 'en';

export function resolveLang(pref) {
    if ( S[pref] ) { return pref; }
    const nav = (globalThis.navigator?.language || 'en').toLowerCase();
    if ( nav.startsWith('pt') ) { return 'pt_BR'; }
    if ( nav.startsWith('zh') ) { return 'zh_CN'; }
    return 'en';
}

function readPrefSync() {
    try { return globalThis.localStorage?.getItem('pb.lang') || 'auto'; } catch { return 'auto'; }
}

// Synchronous (pages): uses the localStorage mirror
current = resolveLang(readPrefSync());

const webext = ( ) => globalThis.browser?.runtime ? globalThis.browser : globalThis.chrome;

// Asynchronous (service worker, or to re-sync a page with storage.local)
export async function initLang() {
    let pref = 'auto';
    try { pref = (await webext().storage.local.get('pb.lang'))['pb.lang'] || 'auto'; } catch { }
    try {
        if ( globalThis.localStorage && globalThis.localStorage.getItem('pb.lang') !== pref ) {
            globalThis.localStorage.setItem('pb.lang', pref);
        }
    } catch { }
    current = resolveLang(pref);
    return current;
}

export async function getPref() {
    try { return (await webext().storage.local.get('pb.lang'))['pb.lang'] || 'auto'; } catch { return 'auto'; }
}

export async function setPref(pref) {
    await webext().storage.local.set({ 'pb.lang': pref });
    try { globalThis.localStorage?.setItem('pb.lang', pref); } catch { }
    current = resolveLang(pref);
}

export function getLang() { return current; }

export function t(key, ...args) {
    const s = S[current]?.[key] ?? S.en[key] ?? key;
    return args.length === 0 ? s : s.replace(/\{(\d)\}/g, (m, i) => args[i] ?? '');
}

export function sigName(sig) {
    const k = `sig.${sig.id}`;
    return S[current]?.[k] ?? S.en[k] ?? sig.name;
}

// <select> wired to the preference; reloads the page on change
export async function langSelect(onChange) {
    const sel = document.createElement('select');
    sel.className = 'pb-lang';
    sel.title = t('lang.label');
    for ( const [ v, label ] of LANGS ) { sel.append(new Option(label, v)); }
    sel.value = await getPref();
    sel.addEventListener('change', async ( ) => {
        await setPref(sel.value);
        webext().runtime.sendMessage({ what: 'pb:langChanged' }).catch(( ) => {});
        if ( onChange ) { onChange(sel.value); } else { location.reload(); }
    });
    return sel;
}
