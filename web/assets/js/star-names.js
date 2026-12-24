export function attachNames(stars, names) {
    if (!names.bright || !Array.isArray(names.faint) || !names.faint.every(s => Array.isArray(s) && /^Gaia \d+$/.test(s[0]) && s[3] > 6 && typeof s[4] === 'string' && Array.isArray(s[7])))
        throw Error('Invalid name index');
    for (const s of stars) {
        const labels = names.bright[s[0]];
        if (!Array.isArray(labels) || !labels.length || !labels.every(n => typeof n === 'string'))
            continue;
        s[4] || (s[4] = labels[0]);
        s[7] = labels.filter(n => n !== s[4]);
    }
    return names.faint;
}
export async function traditionalNames(stars, file) {
    if (!file)
        return [];
    try {
        const response = await fetch(file);
        if (!response.ok)
            throw Error(file);
        return attachNames(stars, await response.json());
    }
    catch (error) {
        console.warn('Chinese star names unavailable', error);
        return [];
    }
}
// Each slot is relative to the star, so dragging the sky moves the text with it.
const slots = [[1, -10], [-1, -10], [1, 10], [-1, 10], [0, -15], [0, 15], [1, 0], [-1, 0],
    [1, -18], [-1, -18], [1, 18], [-1, 18]];
// Fan out dense groups such as Orion’s belt before omitting a name.
for (const dy of [22, 29, 36, 43])
    for (const dx of [0, 1, -1, .5, -.5, 1.5, -1.5])
        slots.push([dx, -dy], [dx, dy]);
export function starLabelBox(point, width, w, h, occupied, stars) {
    const side = width / 2 + point.radius + 6;
    for (const [dx, dy] of slots) {
        const x = point.x + dx * side, y = point.y + dy + (dx ? 0 : Math.sign(dy) * point.radius);
        if (x < width / 2 + 4 || x > w - width / 2 - 4 || y < 10 || y > h - 10)
            continue;
        if (occupied.some(b => Math.abs(y - b.y) < 10 + (b.height ?? 20) / 2 && Math.abs(x - b.x) < (width + b.width) / 2 + 6))
            continue;
        if (stars.some(s => s !== point && Math.abs(y - s.y) < 13 + s.radius && Math.abs(x - s.x) < width / 2 + 5 + s.radius))
            continue;
        return { x, y, width, height: 18 };
    }
}
