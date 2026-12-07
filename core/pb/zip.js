/*  Power Block - tiny ZIP writer (deflate via CompressionStream). GPLv3.
    Usage: const blob = await makeZip([ { name: 'a.txt', data: 'text' | Uint8Array | Blob } ]) */

const crcTable = (( ) => {
    const t = new Uint32Array(256);
    for ( let n = 0; n < 256; n++ ) {
        let c = n;
        for ( let k = 0; k < 8; k++ ) { c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; }
        t[n] = c >>> 0;
    }
    return t;
})();

function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for ( let i = 0; i < bytes.length; i++ ) { c = crcTable[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8); }
    return (c ^ 0xFFFFFFFF) >>> 0;
}

async function toBytes(data) {
    if ( data instanceof Uint8Array ) { return data; }
    if ( data instanceof ArrayBuffer ) { return new Uint8Array(data); }
    if ( data instanceof Blob ) { return new Uint8Array(await data.arrayBuffer()); }
    if ( typeof data !== 'string' ) { data = JSON.stringify(data, null, 2); }
    return new TextEncoder().encode(data);
}

async function deflate(bytes) {
    if ( typeof CompressionStream !== 'function' ) { return null; }
    try {
        const cs = new CompressionStream('deflate-raw');
        const out = new Blob([ bytes ]).stream().pipeThrough(cs);
        return new Uint8Array(await new Response(out).arrayBuffer());
    } catch { return null; }
}

function dosDateTime(d) {
    const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    return { time, date };
}

export async function makeZip(files) {
    const chunks = [];
    const central = [];
    let offset = 0;
    const { time, date } = dosDateTime(new Date());
    const enc = new TextEncoder();
    for ( const file of files ) {
        const name = enc.encode(file.name);
        const raw = await toBytes(file.data);
        const crc = crc32(raw);
        let body = raw, method = 0;
        if ( raw.length > 64 ) {
            const z = await deflate(raw);
            if ( z !== null && z.length < raw.length ) { body = z; method = 8; }
        }
        const local = new DataView(new ArrayBuffer(30));
        local.setUint32(0, 0x04034b50, true);
        local.setUint16(4, 20, true);
        local.setUint16(6, 0x0800, true); // UTF-8 names
        local.setUint16(8, method, true);
        local.setUint16(10, time, true);
        local.setUint16(12, date, true);
        local.setUint32(14, crc, true);
        local.setUint32(18, body.length, true);
        local.setUint32(22, raw.length, true);
        local.setUint16(26, name.length, true);
        local.setUint16(28, 0, true);
        chunks.push(new Uint8Array(local.buffer), name, body);
        const cd = new DataView(new ArrayBuffer(46));
        cd.setUint32(0, 0x02014b50, true);
        cd.setUint16(4, 20, true);
        cd.setUint16(6, 20, true);
        cd.setUint16(8, 0x0800, true);
        cd.setUint16(10, method, true);
        cd.setUint16(12, time, true);
        cd.setUint16(14, date, true);
        cd.setUint32(16, crc, true);
        cd.setUint32(20, body.length, true);
        cd.setUint32(24, raw.length, true);
        cd.setUint16(28, name.length, true);
        cd.setUint32(42, offset, true);
        central.push(new Uint8Array(cd.buffer), name);
        offset += 30 + name.length + body.length;
    }
    const cdSize = central.reduce((n, c) => n + c.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, cdSize, true);
    end.setUint32(16, offset, true);
    return new Blob([ ...chunks, ...central, new Uint8Array(end.buffer) ], { type: 'application/zip' });
}
