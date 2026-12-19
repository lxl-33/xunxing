import { language } from './i18n.js';
const order = ['follow', 'speed', 'graphics', 'tools'];
const symbols = {
    follow: 'M19.5 12a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM12 2v4m0 12v4M2 12h4m12 0h4',
    speed: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 6.8V12l3.8 2.2',
    graphics: 'M2.5 7.5 12 3l9.5 4.5L12 12 2.5 7.5ZM2.5 12l9.5 4.5 9.5-4.5M2.5 16.5 12 21l9.5-4.5',
    tools: 'M3 6h3m4 0h11M3 12h10m4 0h4M3 18h5m4 0h9M10 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM17 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM12 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z'
};
export const iconKey = (el) => el.id.replace(/-menu$/, '');
export function homeDock(items, layout, bounds, save) {
    const main = bounds.parentElement;
    const dock = document.createElement('div');
    dock.id = 'home-dock';
    main.append(dock);
    const toggle = document.getElementById('dock-toggle');
    const options = document.getElementById('dock-options');
    const tools = toggle.closest('details');
    const modeLabel = document.getElementById('dock-mode');
    const choices = Array.from(options.querySelectorAll('[data-icon-layout]'));
    const mode = () => layout.iconLayout ?? 'bottom';
    const isVertical = (value) => value === 'left' || value === 'right';
    const { tag } = language([document.documentElement.lang]);
    const zh = tag.startsWith('zh');
    const labels = zh ? ['跟随', '时间', '图层', '工具'] : ['Follow', 'Time', 'Layers', 'Tools'];
    const keys = [...new Set([...(layout.iconOrder ?? []), ...order])].filter((key) => order.includes(key));
    const original = new Map();
    for (const item of items) {
        original.set(item, item.style.cssText);
        const key = iconKey(item);
        const handle = item.querySelector('summary') ?? item;
        handle.classList.add('home-action');
        const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        icon.setAttribute('viewBox', '0 0 24 24');
        icon.setAttribute('aria-hidden', 'true');
        const path = document.createElementNS(icon.namespaceURI, 'path');
        path.setAttribute('d', symbols[key]);
        icon.append(path);
        if (key === 'follow') {
            const center = document.createElementNS(icon.namespaceURI, 'circle');
            center.setAttribute('cx', '12');
            center.setAttribute('cy', '12');
            center.setAttribute('r', '2');
            icon.append(center);
            handle.dataset.tracking = zh ? '跟随中' : 'Tracking';
        }
        handle.querySelector('svg')?.remove();
        if (item.matches('button'))
            handle.replaceChildren();
        handle.append(icon);
        handle.dataset.caption = labels[order.indexOf(key)];
    }
    const members = () => items.filter(item => !item.hidden && !item.hasAttribute('data-ai-hidden')).sort((a, b) => keys.indexOf(iconKey(a)) - keys.indexOf(iconKey(b)));
    function arrange() {
        const current = mode(), vertical = isVertical(current);
        const active = members();
        main.dataset.iconLayout = current;
        dock.hidden = current === 'free' || !active.length;
        for (const choice of choices) {
            const selected = choice.dataset.iconLayout === current;
            choice.setAttribute('aria-pressed', String(selected));
            if (selected)
                modeLabel.textContent = choice.textContent;
        }
        if (dock.hidden)
            return;
        const area = bounds.getBoundingClientRect(), surface = main.getBoundingClientRect();
        const span = vertical ? area.height : area.width;
        const length = Math.min((vertical ? 62 : 70) * active.length + 12, Math.max(0, span - 24));
        const along = (span - length) / 2;
        const left = area.left - surface.left;
        const top = area.top - surface.top;
        const x = left + (vertical ? (current === 'left' ? 10 : area.width - 76) : along);
        const y = top + (vertical ? area.height - length - 10 : current === 'top' ? 10 : area.height - 76);
        Object.assign(dock.style, {
            left: x + 'px', top: y + 'px', width: (vertical ? 66 : length) + 'px', height: (vertical ? length : 66) + 'px'
        });
        active.forEach((item, index) => {
            const center = 6 + (length - 12) * (index + .5) / active.length;
            item.style.left = x + (vertical ? 33 : center) - 22 + 'px';
            item.style.top = y + (vertical ? center : 33) - 26 + 'px';
            item.style.bottom = 'auto';
        });
    }
    function refresh() {
        arrange();
        for (const item of items)
            item.dispatchEvent(new Event('skyLayout'));
    }
    function reorder(item, x, y) {
        const active = members(), vertical = isVertical(mode());
        const rect = dock.getBoundingClientRect();
        const position = vertical ? y - rect.top : x - rect.left;
        const length = vertical ? rect.height : rect.width;
        const dest = active[Math.min(active.length - 1, Math.max(0, Math.floor((position - 6) / Math.max(1, length - 12) * active.length)))];
        if (!dest || dest === item)
            return;
        const from = keys.indexOf(iconKey(item)), to = keys.indexOf(iconKey(dest));
        keys.splice(from, 1);
        keys.splice(to, 0, iconKey(item));
        layout.iconOrder = [...keys];
        refresh();
    }
    function orderFromPositions(next) {
        const vertical = isVertical(next);
        const centers = members().map(item => {
            const rect = (item.querySelector('summary') ?? item).getBoundingClientRect();
            return { key: iconKey(item), x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
        });
        centers.sort((a, b) => vertical ? a.y - b.y || a.x - b.x : a.x - b.x || a.y - b.y);
        const visible = new Set(centers.map(item => item.key));
        let index = 0;
        keys.forEach((key, slot) => {
            if (visible.has(key))
                keys[slot] = centers[index++].key;
        });
        layout.iconOrder = [...keys];
    }
    function showChoices(open) {
        options.hidden = !open;
        toggle.setAttribute('aria-expanded', String(open));
    }
    toggle.onclick = () => showChoices(options.hasAttribute('hidden'));
    tools?.addEventListener('toggle', () => {
        if (!tools.open)
            showChoices(false);
    });
    for (const choice of choices)
        choice.onclick = () => {
            const next = choice.dataset.iconLayout;
            const changed = next !== mode();
            if (changed) {
                if (mode() === 'free')
                    orderFromPositions(next);
                layout.iconLayout = next;
                for (const item of items)
                    item.style.cssText = original.get(item);
                refresh();
            }
            showChoices(false);
            if (tools?.open) {
                tools.open = false;
                tools.querySelector('summary')?.focus();
            }
            if (changed)
                save();
        };
    new ResizeObserver(refresh).observe(bounds);
    main.addEventListener('skyDock', refresh);
    arrange();
    return { mode, reorder };
}
