import { localFrame, rad } from './sky.js';
import { solarDirections } from './solar.js';
const sampleMinutes = 5, step = sampleMinutes * 60000, day = 86400000;
const iso = (ms) => new Date(ms).toISOString();
const degrees = (n) => Math.round(n * 100) / 100;
function dailyEvents(star, site, startMs, sunBelow, cache) {
    const [id, ra, dec] = star, endMs = startMs + day;
    function sample(ms) {
        const solar = solarDirections(site, ms, id);
        const { alt, az } = solar.get(id) ?? localFrame(site, ms)(ra, dec);
        return { ms, alt, az, sun: solar.get('Sun').alt };
    }
    const grid = Array.from({ length: day / step + 1 }, (_, i) => {
        const ms = startMs + i * step;
        if (!cache)
            return sample(ms);
        const minute = Math.floor(ms / 60000);
        const slot = ((minute % cache.length) + cache.length) % cache.length;
        if (cache[slot]?.ms !== ms)
            cache[slot] = sample(ms);
        return cache[slot];
    });
    const points = grid.slice();
    // Include daily extrema between samples, even when the target just grazes
    // the horizon. Fit sin(altitude) so a zenith crossing stays smooth.
    for (let i = 1; i < grid.length - 1; i++) {
        for (const key of ['alt', 'sun']) {
            const a = grid[i - 1][key], b = grid[i][key], c = grid[i + 1][key];
            // At either end the peak may lie closer to the endpoint than to b.
            if (i > 1 && i < grid.length - 2 && (b - a) * (c - b) > 0)
                continue;
            const x = Math.sin(a * rad), y = Math.sin(b * rad), z = Math.sin(c * rad);
            const offset = (x - z) / (2 * (x - 2 * y + z));
            if (Math.abs(offset) <= 1 && offset !== 0)
                points.push(sample(grid[i].ms + Math.round(offset * step)));
        }
    }
    points.sort((a, b) => a.ms - b.ms);
    const rises = [], sets = [], cuts = [startMs, endMs];
    // The card needs the same extrema for identical bisection intervals,
    // but can skip the separate search for twilight crossings.
    const thresholds = { alt: 0, sun: sunBelow === null ? null : -sunBelow };
    // Find horizon and twilight crossings independently. Both can occur in the
    // same sample interval, leaving only a short overlap.
    for (let i = 1; i < points.length; i++) {
        for (const key of ['alt', 'sun']) {
            const threshold = thresholds[key];
            if (threshold === null)
                continue;
            const above = points[i - 1][key] > threshold;
            if (above === (points[i][key] > threshold))
                continue;
            let lo = points[i - 1].ms, hi = points[i].ms;
            while (hi - lo > 1000) {
                const mid = Math.floor((lo + hi) / 2);
                if ((sample(mid)[key] > threshold) === above)
                    lo = mid;
                else
                    hi = mid;
            }
            const crossing = Math.round((lo + hi) / 2);
            cuts.push(crossing);
            if (key === 'alt')
                (above ? sets : rises).push(iso(crossing));
        }
    }
    function highest(start, end) {
        let peak = sample(start);
        for (const p of points)
            if (p.ms > start && p.ms < end && p.alt > peak.alt)
                peak = p;
        const last = sample(end);
        if (last.alt > peak.alt)
            peak = last;
        return { time: iso(peak.ms), altitude: degrees(peak.alt), azimuth: degrees(peak.az) % 360 };
    }
    const horizon = rises.length || sets.length ? 'crosses' : grid[0].alt > 0 ? 'always_above' : 'always_below';
    return { horizon, rises, sets, highest, cuts, sample, endMs };
}
// At 300× the open card moves forward one minute every 200 ms. Keep a
// bounded ring for its five overlapping grid phases, scoped to one star
// and site. Exact timestamps handle reversals and arbitrarily large jumps.
export function starHorizon(star, site) {
    const cache = new Array(day / 60000 + 1);
    return (startMs) => {
        const { horizon, rises, sets } = dailyEvents(star, site, startMs, null, cache);
        return { horizon, rises, sets };
    };
}
// A geometric estimate for the next 24 hours of simulation time. No refraction,
// terrain, weather or sky brightness model is applied to these windows.
export function observationPlan(star, site, startMs, sunBelow) {
    const { horizon, rises, sets, highest, cuts, sample, endMs } = dailyEvents(star, site, startMs, sunBelow);
    cuts.sort((a, b) => a - b);
    const windows = [];
    for (let i = 1; i < cuts.length; i++) {
        const start = cuts[i - 1], end = cuts[i];
        if (start === end)
            continue;
        const mid = sample((start + end) / 2);
        if (mid.alt > 0 && mid.sun < -sunBelow)
            windows.push({ start: iso(start), end: iso(end), highest: highest(start, end) });
    }
    return { id: star[0], start: iso(startMs), end: iso(endMs), sunBelow, estimated: true, sampleMinutes,
        horizon, rises, sets, highest: highest(startMs, endMs), windows };
}
