import { minRate, maxRate } from './clock.js';
export function speedPicker(clock, msg) {
    const dialog = document.getElementById('speed-editor');
    const trigger = document.getElementById('speed');
    const output = document.getElementById('speed-value');
    const wheels = document.getElementById('speed-wheels');
    const custom = document.getElementById('speed-custom');
    const precision = document.getElementById('speed-precision');
    const forward = document.getElementById('speed-forward');
    const reverse = document.getElementById('speed-reverse');
    const hint = document.querySelector('.time-scale [data-text="present"]');
    if (clock.canSwipe)
        hint.textContent = msg.speedSwipe;
    const presets = Array.from(dialog.querySelectorAll('[data-speed]'));
    function expand(open) {
        precision.hidden = !open;
        custom.setAttribute('aria-expanded', String(open));
    }
    custom.onclick = () => {
        expand(Boolean(precision.hidden));
        load(clock.rate());
        preview();
        if (!precision.hidden)
            document.getElementById('speed-ones').focus();
    };
    const digits = [0, 0, 0, 0];
    let backwards = false;
    const maximum = () => backwards ? -minRate : maxRate;
    // Only constrain a wheel while its more significant digits match the cap.
    function limit(i) {
        const cap = String(maximum());
        for (let j = 0; j < i; j++)
            if (digits[j] < Number(cap[j]))
                return 9;
        return Number(cap[i]);
    }
    const wrapDigit = (n, max) => ((n % (max + 1)) + max + 1) % (max + 1);
    const value = () => Number(digits.join('')) * (backwards ? -1 : 1);
    function preview(active = -1, offset = 0) {
        reverse.setAttribute('aria-pressed', String(backwards));
        forward.setAttribute('aria-pressed', String(!backwards));
        columns.forEach(({ wheel, rows }, i) => {
            const max = limit(i);
            wheel.setAttribute('aria-valuemax', String(max));
            wheel.setAttribute('aria-disabled', String(max === 0));
            wheel.setAttribute('aria-valuenow', String(digits[i]));
            rows.forEach((row, j) => {
                const n = digits[i] + j - 2;
                row.textContent = max === 0 && j !== 2 ? '' : String(wrapDigit(n, max));
                row.style.transform = 'translateY(' + (active === i ? offset : 0) + 'px)';
            });
        });
        for (const preset of presets)
            preset.setAttribute('aria-pressed', String(Number(preset.dataset.speed) === value()));
        output.textContent = value() === 0 ? msg.speedPause : value() + '×';
    }
    const columns = msg.speedPlaces.split(',').map((place, i) => {
        const column = document.createElement('div');
        const label = document.createElement('small');
        label.textContent = place;
        // English place names are too long for a single column.
        if (place.length > 2)
            label.textContent = '10' + '³²¹⁰'[i];
        const wheel = document.createElement('div');
        wheel.className = 'speed-wheel';
        if (i === 3)
            wheel.id = 'speed-ones';
        wheel.tabIndex = 0;
        wheel.setAttribute('role', 'spinbutton');
        wheel.setAttribute('aria-label', place);
        wheel.setAttribute('aria-valuemin', '0');
        column.append(label, wheel);
        wheels.append(column);
        const rows = Array.from({ length: 5 }, () => {
            const row = document.createElement('span');
            row.setAttribute('aria-hidden', 'true');
            wheel.append(row);
            return row;
        });
        function render(n, offset = 0) {
            const max = limit(i);
            digits[i] = wrapDigit(n, max);
            if (Math.abs(value()) > maximum())
                load(backwards ? minRate : maxRate);
            preview(i, offset);
        }
        let drag;
        wheel.onpointerdown = e => {
            if (e.button !== 0 || drag || !limit(i))
                return;
            wheel.setPointerCapture(e.pointerId);
            drag = { id: e.pointerId, y: e.clientY, start: digits[i] };
        };
        wheel.onpointermove = e => {
            if (drag?.id !== e.pointerId)
                return;
            const dy = e.clientY - drag.y;
            const step = Math.round(dy / rows[2].offsetHeight);
            render(drag.start - step, dy - step * rows[2].offsetHeight);
        };
        wheel.onpointerup = e => {
            if (drag?.id !== e.pointerId)
                return;
            const row = Math.floor((e.clientY - wheel.getBoundingClientRect().top) / rows[2].offsetHeight);
            render(digits[i] + (Math.abs(e.clientY - drag.y) < 5 ? row - 1 : 0));
            drag = undefined;
        };
        wheel.onlostpointercapture = () => { drag = undefined; render(digits[i]); };
        wheel.onwheel = e => {
            e.preventDefault();
            render(digits[i] + Math.sign(e.deltaY));
        };
        wheel.onkeydown = e => {
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown')
                render(digits[i] + (e.key === 'ArrowUp' ? 1 : -1));
            else if (/^\d$/.test(e.key))
                render(Math.min(limit(i), Number(e.key)));
            else
                return;
            e.preventDefault();
        };
        return { wheel, rows, reset: () => { drag = undefined; } };
    });
    function load(rate) {
        backwards = rate < 0;
        const current = String(Math.abs(rate)).padStart(4, '0');
        digits.forEach((_, i) => digits[i] = Number(current[i]));
    }
    function direction(negative) {
        backwards = negative;
        if (Math.abs(value()) > maximum())
            load(minRate);
        preview();
    }
    reverse.onclick = () => direction(true);
    forward.onclick = () => direction(false);
    function prepare() {
        expand(false);
        clock.refresh(true);
        columns.forEach(column => column.reset());
        load(clock.rate());
        preview();
    }
    let lastSwipe;
    function update() {
        const swipe = clock.swipeRate();
        if (swipe !== lastSwipe) {
            hint.textContent = swipe === undefined ? msg.speedSwipe : (swipe < 0 ? msg.speedReverse : msg.speedForward) + ' ' + Math.abs(swipe) + '×';
            hint.toggleAttribute('data-flick', swipe !== undefined);
            lastSwipe = swipe;
        }
        const text = clock.rate() + '×';
        if (trigger.dataset.rate === text)
            return;
        trigger.dataset.rate = text;
        load(clock.rate());
        preview();
        trigger.toggleAttribute("data-long", text.length > 4);
        const combined = dialog.contains(document.getElementById('time-panel'));
        const title = combined ? msg.time : msg.speed;
        document.getElementById('speed-title').textContent = title;
        document.querySelector('#speed-settings span').hidden = !combined;
        trigger.title = title;
        trigger.setAttribute('aria-label', title + ' ' + text);
    }
    function apply(rate) {
        clock.setRate(rate);
        dialog.close();
    }
    document.getElementById('speed-live').onclick = () => { clock.live(); dialog.close(); };
    for (const preset of presets)
        preset.onclick = () => apply(Number(preset.dataset.speed));
    document.getElementById('speed-apply').onclick = () => apply(value());
    return { prepare, update };
}
