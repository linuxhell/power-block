/* fake AntiAdBlockCore loaded through the rotating first-party fallback */
(function(){ window.__tlm = { stage: 'done', detected: true, overlayShown: true, ovMode: 'fallback' };
  var s=document.createElement('script'); s.src='/wall-lib.js'; s.onload=function(){ setTimeout(function(){ window.__showAabcWall({ small: true, remount: true }); }, 800); }; document.head.appendChild(s); })();
