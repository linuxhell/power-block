/* fake AntiAdBlockCore loaded through the first-party FALLBACK path */
(function(){ window.__tlm = { stage: 'done', detected: true, overlayShown: true, ovMode: 'fallback' };
  var s=document.createElement('script'); s.src='/wall-lib.js'; s.onload=function(){ setTimeout(window.__showAabcWall, 1500); }; document.head.appendChild(s); })();
