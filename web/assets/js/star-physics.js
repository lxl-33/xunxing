import { skyBytes } from './packed-data.js';
// FSP1 is sorted by the exact numeric part of the public star ID. The packer
// checks uniqueness across both namespaces, including stars with no HIP ID.
export function physicsIndex(buffer) {
    const bytes = skyBytes(buffer);
    const data = new DataView(buffer, bytes.byteOffset, bytes.byteLength);
    const offset = 12 + data.getUint32(4, true), count = data.getUint32(8, true);
    if (data.getUint32(0) !== 0x46535031 || offset + 16 * count !== data.byteLength)
        throw Error('Invalid stellar parameters');
    const spectra = new TextDecoder().decode(bytes.subarray(12, offset)).split(/\r?\n/);
    return (id) => {
        if (!/^(HIP|Gaia) \d+$/.test(id))
            return;
        const key = BigInt(id.split(' ')[1]);
        if ((key < 1000000n) !== id.startsWith('HIP '))
            return;
        let left = 0, right = count;
        while (left < right) {
            const mid = (left + right) >>> 1, p = offset + 16 * mid;
            const target = data.getBigUint64(p, true);
            if (target < key)
                left = mid + 1;
            else if (target > key)
                right = mid;
            else {
                const spectrum = spectra[data.getUint16(p + 8, true)] || null;
                const temperature = data.getUint16(p + 10, true) || null;
                const parallax = data.getUint16(p + 12, true) * .02;
                const modelPc = data.getUint16(p + 14, true) / 10;
                const ly = (parallax ? 1000 / parallax : modelPc) * 3.26156;
                return { spectrum, temperature, lightYears: ly ? Number(ly.toPrecision(3)) : null, model: !!modelPc };
            }
        }
    };
}
export function stellarParameters(file) {
    let load;
    return async (id) => {
        if (!file)
            return;
        load ?? (load = fetch(file).then(response => {
            if (!response.ok)
                throw Error(file);
            return response.arrayBuffer();
        }).then(physicsIndex).catch(error => {
            console.warn('Stellar parameters unavailable', error);
            return undefined;
        }));
        return (await load)?.(id);
    };
}
