/* Test stand-in reproducing what AntiAdBlockCore does on filecatchers.com /
   fcportables.com (observed 2026-12): random custom element appended to
   <html>, CLOSED shadow root, inline `display:block !important` re-applied
   on every mutation, scroll locked on html+body. */
window.__showAabcWall = function(opts) {
  opts = opts || {};
  const a = Math.random().toString(16).slice(2, 6), b = Math.random().toString(16).slice(2, 7);
  const tag = `c${a}-${b}`.slice(0, 11);
  const [p1, p2] = tag.split('-');
  const host = document.createElement(tag);
  host.setAttribute(`data-${p1}${p2}-h`, '1');
  host.id = 'c' + Math.random().toString(36).slice(2, 8);
  const sr = host.attachShadow({ mode: 'closed' });
  // 2026-12-21 variant: small centered card, no backdrop ("Edge is blocking ads")
  if (opts.small) {
    sr.innerHTML = '<style>.c{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);background:#0f172a;color:#fff;padding:24px;width:460px;z-index:2147483647;font:15px sans-serif;border-radius:14px}</style>' +
      '<div class="c"><h2>Edge is blocking ads</h2><p>Tracking prevention in Strict mode is blocking ads on this site.</p><p>HOW TO DISABLE YOUR ADBLOCKER</p><button>I\'ve disabled it</button></div>';
  } else
  sr.innerHTML = '<style>.o{position:fixed;inset:0;background:rgba(2,8,23,.8);z-index:2147483646}.c{position:fixed;left:50%;top:20%;transform:translateX(-50%);background:#0f172a;color:#fff;padding:30px;width:420px;z-index:2147483647;font:16px sans-serif}</style>' +
    '<div class="o"></div><div class="c"><h2>Adblocker detected</h2><p>We rely on ads to keep this site free. Please disable your adblocker for this domain and continue.</p><button>I\'ve disabled it</button></div>';
  const enforce = () => {
    if (host.getAttribute('style') !== 'display: block !important; visibility: visible !important;') {
      host.setAttribute('style', 'display: block !important; visibility: visible !important;');
    }
    if (!host.isConnected) {
      if (opts.remount && !window.__aabcRemounted) { window.__aabcRemounted = 1; setTimeout(function(){ window.__showAabcWall({ small: opts.small }); }, 300); return; }
      if (!opts.remount) document.documentElement.append(host);
    }
    document.body.style.setProperty('overflow', 'hidden', 'important');
    document.documentElement.style.setProperty('overflow', 'hidden', 'important');
  };
  document.documentElement.append(host);
  enforce();
  new MutationObserver(enforce).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
  window.__tlm = { stage: 'done', detected: true, overlayShown: true };
};
