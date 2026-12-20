import { homeDock, iconKey } from './dock.js';
import { clamp } from './sky.js';
export function configureMenuIcons(menus, settings, draggable, save) {
    const icons = settings.icons ?? (settings.icons = {});
    const bounds = document.createElement('div');
    bounds.className = 'menu-drag-bounds';
    menus[0].parentElement.append(bounds);
    const shortcuts = Array.from(document.querySelectorAll('button.shortcut'));
    const items = [...menus, ...shortcuts];
    const dock = homeDock(items, settings, bounds, save);
    for (const menu of items) {
        const handle = menu.querySelector('summary') ?? menu;
        const detached = menu.id === 'speed';
        const panel = detached ? document.getElementById('speed-editor') : menu.querySelector('.menu-frame');
        const id = iconKey(menu);
        const icon = icons[id] ?? (icons[id] = { visible: true });
        icon.bottomOffsetPx ?? (icon.bottomOffsetPx = { tools: 52, graphics: 0, follow: 104, speed: 208 }[id]);
        let drag;
        let suppressClick = false;
        function layout() {
            if (menu.hidden)
                return;
            if (Number.isFinite(icon.bottomOffsetPx))
                menu.style.setProperty('--icon-offset', icon.bottomOffsetPx + 'px');
            const area = bounds.getBoundingClientRect();
            const { xPercent, yPercent } = icon;
            const mode = dock.mode();
            if (mode === 'free' && typeof xPercent === 'number' && Number.isFinite(xPercent) && typeof yPercent === 'number' && Number.isFinite(yPercent)) {
                menu.style.left = area.left - bounds.parentElement.getBoundingClientRect().left + clamp(xPercent, 0, 100) / 100 * Math.max(0, area.width - handle.offsetWidth) + 'px';
                menu.style.top = area.top - bounds.parentElement.getBoundingClientRect().top + clamp(yPercent, 0, 100) / 100 * Math.max(0, area.height - handle.offsetHeight) + 'px';
                menu.style.bottom = 'auto';
            }
            if (!panel)
                return;
            const rect = handle.getBoundingClientRect();
            // The time dialog is a sibling of its button, while menus are children.
            const origin = detached ? bounds.parentElement.getBoundingClientRect() : rect;
            const gap = mode === 'free' ? 8 : 17;
            const side = mode === 'left' || mode === 'right';
            if (side) {
                const inside = mode === 'left' ? area.right - rect.right : rect.left - area.left;
                const width = Math.min(340, inside - gap - 12);
                if (width >= 180) {
                    const center = area.top + area.height / 2;
                    panel.style.translate = '0 -50%';
                    panel.style.width = width + 'px';
                    panel.style.left = (mode === 'left' ? rect.right + gap : rect.left - width - gap) - origin.left + 'px';
                    panel.style.top = center - origin.top + 'px';
                    panel.style.bottom = 'auto';
                    panel.style.maxHeight = Math.max(0, area.height - 24) + 'px';
                    return;
                }
            }
            panel.style.translate = '';
            const row = mode === 'bottom' || mode === 'top';
            const width = Math.min(row ? 420 : 340, area.width - 24);
            const left = row ? area.left + (area.width - width) / 2 : clamp(rect.left, area.left + 12, area.right - width - 12);
            panel.style.width = width + 'px';
            panel.style.left = left - origin.left + 'px';
            const above = rect.top - area.top, below = area.bottom - rect.bottom;
            panel.style.top = below >= above ? rect.bottom - origin.top + gap + 'px' : 'auto';
            panel.style.bottom = below >= above ? 'auto' : origin.bottom - rect.top + gap + 'px';
            panel.style.maxHeight = Math.max(0, Math.max(above, below) - gap - 8) + 'px';
        }
        menu.addEventListener('skyLayout', layout);
        layout();
        if (!draggable)
            continue;
        handle.classList.add('draggable-menu-handle');
        handle.addEventListener('pointerdown', event => {
            if (!event.isPrimary || event.button !== 0 || drag)
                return;
            const rect = handle.getBoundingClientRect();
            drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: rect.left, top: rect.top, moved: false };
            suppressClick = false;
            handle.setPointerCapture(event.pointerId);
        });
        handle.addEventListener('pointermove', event => {
            if (!drag || event.pointerId !== drag.id)
                return;
            const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
            if (!drag.moved && Math.hypot(dx, dy) < 6)
                return;
            drag.moved = true;
            if (dock.mode() !== 'free') {
                dock.reorder(menu, event.clientX, event.clientY);
                return;
            }
            const area = bounds.getBoundingClientRect();
            icon.xPercent = 100 * clamp((drag.left + dx - area.left) / Math.max(1, area.width - handle.offsetWidth), 0, 1);
            icon.yPercent = 100 * clamp((drag.top + dy - area.top) / Math.max(1, area.height - handle.offsetHeight), 0, 1);
            layout();
        });
        handle.addEventListener('lostpointercapture', event => {
            if (event.pointerId !== drag?.id)
                return;
            suppressClick = drag.moved;
            drag = undefined;
            if (suppressClick)
                save();
        });
        handle.addEventListener('click', event => {
            if (suppressClick && event.detail > 0) {
                event.preventDefault();
                event.stopImmediatePropagation();
            }
            suppressClick = false;
        }, true);
    }
}
