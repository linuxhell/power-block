/*  Power Block - restore right-click / text selection / copy (MAIN world)
    GPLv3. Injected only on hosts where the user enabled it in the popup.
    Page listeners for these events never see them: we stop propagation at
    the window capture phase (which runs first) and neutralize on* handlers. */
(function() {
const events = [ 'contextmenu', 'selectstart', 'copy', 'cut', 'dragstart', 'mousedown', 'mouseup' ];
const guard = ev => {
    // Let left clicks through untouched: only block handlers for
    // right-click (button 2) on mouse events.
    if ( (ev.type === 'mousedown' || ev.type === 'mouseup') && ev.button !== 2 ) { return; }
    ev.stopImmediatePropagation();
};
for ( const type of events ) {
    self.addEventListener(type, guard, true);
    document.addEventListener(type, guard, true);
}
const kill = ( ) => {
    for ( const el of [ document, document.documentElement, document.body ] ) {
        if ( !el ) { continue; }
        for ( const p of [ 'oncontextmenu', 'onselectstart', 'oncopy', 'oncut', 'ondragstart' ] ) {
            try { el[p] = null; } catch { }
        }
    }
    const st = document.createElement('style');
    st.textContent = '*,*::before,*::after{-webkit-user-select:text!important;user-select:text!important}';
    (document.head || document.documentElement).appendChild(st);
};
if ( document.readyState === 'loading' ) {
    document.addEventListener('DOMContentLoaded', kill, { once: true });
} else { kill(); }
})();
