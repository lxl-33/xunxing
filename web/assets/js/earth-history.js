export function yearLabel(year, zh) {
    if (year <= 0)
        return zh ? '公元前 ' + (1 - year) + ' 年' : (1 - year) + ' BCE';
    return zh ? (year < 1000 ? '公元 ' : '') + year + ' 年' : year + (year < 1000 ? ' CE' : '');
}
export function annualEvents(data, year, zh) {
    return (data.events[year] ?? []).slice(0, 5).map(e => e[zh ? 'zh' : 'en']);
}
// Prefer a specific undertaking over a dynasty-wide account. Never borrow a dated
// event from a neighbouring year or present the background as a same-year record.
export function eraStories(data, year, zh) {
    return (data.periods ?? []).filter(e => e.from <= year && year <= e.to)
        .sort((a, b) => (a.to - a.from) - (b.to - b.from))
        .slice(0, 2).map(e => e[zh ? 'zh' : 'en']);
}
