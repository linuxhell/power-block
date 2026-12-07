/*  Power Block - diagnostic recorder bridge (isolated world). GPLv3.
    Batches MAIN-world recorder events and sends them to the background. */
(function() {
if ( self.pbRecorderLoaded ) { return; }
self.pbRecorderLoaded = true;
const { pbc } = self;
if ( pbc === undefined ) { return; }
let queue = [];
const flush = ( ) => {
    if ( queue.length === 0 ) { return; }
    const events = queue; queue = [];
    pbc.send({ what: 'pb:rec', url: location.href, frame: self === top ? 'top' : 'sub', events });
};
document.addEventListener(`${pbc.channel}:rec`, ev => {
    try { queue.push(JSON.parse(ev.detail)); } catch { }
    if ( queue.length >= 50 ) { flush(); }
});
setInterval(flush, 500);
if ( self !== top ) { return; }
const seen = new Set();
const watchWalls = ( ) => {
    let walls = [];
    try { walls = pbc.findWalls(); } catch { }
    for ( const w of walls ) {
        const k = `${w.role}|${w.selector}`;
        if ( seen.has(k) ) { continue; }
        seen.add(k);
        queue.push({ kind: 'wall-visible', detail: `${w.role} ${w.selector} :: ${w.text}`, t: Math.round(performance.now()) });
    }
    if ( pbc.isScrollLocked() && !seen.has('locked') ) {
        seen.add('locked');
        queue.push({ kind: 'page-locked', detail: JSON.stringify(pbc.pageLockState()), t: Math.round(performance.now()) });
    }
};
for ( const t of [ 500, 1500, 3000, 5000, 8000, 12000, 16000, 20000, 25000, 30000, 40000, 50000 ] ) { setTimeout(watchWalls, t); }
})();
