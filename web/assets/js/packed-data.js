// Android puts an 8-byte envelope (format and original FNV-1a checksum)
// around the data. Browser files and raw Android builds have no envelope.
export const blockRows = 8192;
export function dataChecksum(bytes) {
    let hash = 0x811c9dc5;
    for (let i = 0; i < bytes.length; i++)
        hash = Math.imul(hash ^ bytes[i], 0x01000193);
    return hash >>> 0;
}
// Undo the byte-column layout in the fetched buffer. Only one block of
// scratch space is needed, never a second full catalogue.
function restoreRows(bytes, start, stride) {
    if (start > bytes.length || (bytes.length - start) % stride)
        throw Error('Invalid packed star records');
    const block = new Uint8Array(Math.min(blockRows * stride, bytes.length - start));
    for (let p = start; p < bytes.length; p += block.length) {
        const size = Math.min(block.length, bytes.length - p);
        block.set(bytes.subarray(p, p + size));
        let index = 0;
        for (let column = 0; column < stride; column++) {
            for (let out = p + column; out < p + size; out += stride)
                bytes[out] = block[index++];
        }
    }
}
export function skyBytes(buffer) {
    const header = new DataView(buffer), tag = header.getUint32(0);
    if (tag !== 0x46535032 && tag !== 0x46535a34 && tag !== 0x46534c31)
        return new Uint8Array(buffer);
    const bytes = new Uint8Array(buffer, 8), data = new DataView(buffer, 8);
    if (tag === 0x46535032) { // FSP2: original FSP1 dictionary, then 16-byte records.
        restoreRows(bytes, 12 + data.getUint32(4, true), 16);
    }
    else if (tag === 0x46535a34) { // FSZ4: put the 648 counts back in front of their tiles.
        const start = 4 + 648 * 2;
        restoreRows(bytes, start, 14);
        const counts = new DataView(buffer.slice(8 + 4, 8 + start));
        let src = start, dest = 4;
        for (let i = 0; i < 648; i++) {
            const count = counts.getUint16(i * 2, true), size = count * 14;
            if (src + size > bytes.length)
                throw Error('Invalid packed star tile');
            data.setUint16(dest, count, true);
            bytes.copyWithin(dest + 2, src, src + size);
            src += size;
            dest += size + 2;
        }
        if (src !== bytes.length)
            throw Error('Incomplete packed star tiles');
    }
    else { // FSL1: unsigned byte differences, including across row boundaries.
        if (bytes.length !== 1440 * 1440)
            throw Error('Invalid packed lunar relief');
        for (let i = 1; i < bytes.length; i++)
            bytes[i] += bytes[i - 1];
    }
    if (dataChecksum(bytes) !== header.getUint32(4))
        throw Error('Damaged packed sky data');
    return bytes;
}
