/*  Power Block - MAIN world probe (GPLv3)
    Answers "which of these window properties exist?" for the isolated-world
    detector. Defines nothing on the page. */
(function() {
const ch = 'PB_CHANNEL_TOKEN';
const doc = document;
const addEL = EventTarget.prototype.addEventListener;
const dispatch = EventTarget.prototype.dispatchEvent;
const CE = CustomEvent;
const parse = JSON.parse, stringify = JSON.stringify;
addEL.call(doc, `${ch}:q`, ev => {
    let names;
    try { names = parse(ev.detail); } catch { return; }
    if ( Array.isArray(names) === false ) { return; }
    const found = [];
    for ( const name of names ) {
        try {
            let v = self;
            for ( const k of String(name).split('.') ) {
                if ( v === null || v === undefined ) { break; }
                v = v[k];
            }
            if ( v !== undefined && v !== null ) { found.push([ name, typeof v ]); }
        } catch {
            found.push([ name, 'trap' ]);
        }
    }
    dispatch.call(doc, new CE(`${ch}:r`, { detail: stringify(found) }));
});
})();
