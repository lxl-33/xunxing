import { rangeInput } from './config.js';
export const percent = (n) => Math.round(n * 100) + '%';
export function tuningSlider(id, enabled, value, min, max, step, format, apply, save) {
    const input = document.getElementById(id);
    input.parentElement.hidden = !enabled;
    if (!enabled)
        return;
    const output = document.getElementById(id + '-value');
    rangeInput(input, { value, min, max, step }, null);
    function show() {
        const n = input.valueAsNumber;
        output.textContent = format(n);
        input.setAttribute('aria-valuetext', output.textContent);
        input.style.setProperty('--fill', (n - min) * 100 / (max - min) + '%');
    }
    show();
    input.oninput = () => { show(); apply(input.valueAsNumber); };
    input.onchange = save;
}
