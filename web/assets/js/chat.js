import { tourCommand } from './tour-routes.js';
import { lightReply2026 } from './fomalhaut-prompt.js';
import { annualEvents } from './earth-history.js';
import { ChatHistory } from './chat-history.js';
import { renderReply } from './chat-markdown.js';
import { customSettings, customRequest, phoneCall } from './phone-ai.js';
import { askCustomAi } from './custom-ai.js';
async function lightReply(zh, historyPath) {
    const result = await window.fieldSkyTool?.('sky_state', {});
    if (!result?.state?.time)
        return;
    // The chart and the Earth timeline both use the device's local calendar.
    const observed = new Date(result.state.time).getFullYear();
    const year = observed - 25;
    if (year === 2001)
        return lightReply2026[zh ? 'zh' : 'en'];
    if (!historyPath || !Number.isFinite(year))
        return;
    const response = await fetch(historyPath);
    if (!response.ok)
        return;
    const event = annualEvents(await response.json(), year, zh)[0];
    if (!event?.[1] || !event[2])
        return;
    const [, title, lead] = event;
    return zh ?
        `我们相隔约 25 光年。按星图上的 ${observed} 年算，这束光大约在 ${year} 年出发。那一年，${title}。${lead}\n\n我的光走了约 25 年，恰好赶上你抬头。` :
        `We’re about 25 light-years apart. The light that reaches you in ${observed} set out around ${year}.\n\n**${title}**\n\n${lead}\n\nMy light traveled for about 25 years and arrived just as you looked up.`;
}
export function setupChat(msg, historyTurns, savedTour, sendSuggestion = true, prompts = 'chat-prompts.json', allowCustom = true, historyPath = 'encyclopedia/years.json') {
    const history = new ChatHistory(historyTurns);
    const reset = document.getElementById('chat-reset');
    const form = document.querySelector('#chat-form');
    const input = document.querySelector('#chat-input');
    // The native single-line placeholder stays available to assistive technology.
    const hint = document.createElement('span');
    hint.id = 'chat-hint';
    hint.setAttribute('aria-hidden', 'true');
    input.after(hint);
    const button = form.querySelector('button');
    const log = document.getElementById('chat-log');
    const openings = { chat: msg.chatHint, fox: msg.foxHint, cat: msg.catHint, dongpo: msg.dongpoHint };
    let key = 'chat';
    let questions = [msg.chatBright, msg.chatBelt, msg.chatMoonrise, msg.chatStory, msg.chatTwinkle, msg.chatSaturn];
    let chatQuestions = [msg.chatFind, msg.chatCompanions, msg.chatColor, msg.chatBook];
    let dongpoQuestions = [msg.dongpoRiver, msg.dongpoMoon, msg.dongpoLetter];
    let index = 0;
    function questionsFor(role) {
        return role === 'chat' ? chatQuestions : role === 'dongpo' ? dongpoQuestions : questions;
    }
    function suggest() {
        const suggestions = questionsFor(key);
        index %= suggestions.length + 1;
        hint.textContent = input.placeholder = index === 0 ? openings[key] : suggestions[index - 1];
    }
    const valid = (s) => typeof s === 'string' && !!s.trim();
    const validList = (rows) => Array.isArray(rows) && rows.length > 0 && rows.every(valid);
    input.required = !sendSuggestion;
    if (prompts)
        void fetch(prompts).then(r => r.json()).then(data => {
            const list = data[document.documentElement.lang.startsWith('zh') ? 'zh' : 'en'];
            for (const id of Object.keys(openings)) {
                if (valid(list?.[id]))
                    openings[id] = list[id];
            }
            if (validList(list?.questions))
                questions = list.questions;
            if (validList(list?.chatQuestions))
                chatQuestions = list.chatQuestions;
            else if (validList(list?.questions))
                chatQuestions = questions; // Older custom lists shared these questions.
            if (validList(list?.dongpoQuestions))
                dongpoQuestions = list.dongpoQuestions;
            suggest();
        }).catch(() => { }); // Keep built-in prompts when the optional file is unavailable.
    function limited(error, seconds) {
        if (error === 'daily_limit')
            return msg.chatDaily;
        const reason = error === 'rate_limit' ? msg.chatRate : error === 'service_limit' ? msg.chatLimit : msg.chatBusy;
        if (!seconds || !Number.isSafeInteger(seconds) || seconds < 0)
            return reason + msg.chatLater;
        const unit = seconds < 60 ? 'second' : seconds < 3600 ? 'minute' : 'hour';
        const count = Math.ceil(seconds / (unit === 'second' ? 1 : unit === 'minute' ? 60 : 3600));
        const time = new Intl.RelativeTimeFormat(document.documentElement.lang).format(count, unit);
        return reason + msg.chatRetry.replace('{time}', time);
    }
    async function ask(prompt) {
        const turn = history.begin(prompt);
        const route = tourCommand(prompt, savedTour);
        if (route && window.fieldSkyTool) {
            const result = await window.fieldSkyTool('sky_tour', { route });
            if (!result.tour)
                return msg.tourFailed;
            const reply = (result.tour.overview ? msg.tourOverview : msg.tourStarted).replace('{title}', result.tour.title).replace('{name}', result.tour.name);
            turn.record('sky_tour', { route }, result);
            turn.finish(reply);
            return reply;
        }
        const initial = key === 'chat' ? turn.body : { ...turn.body, persona: key };
        if (key === 'chat' && prompt === msg.chatHint) {
            const reply = await lightReply(document.documentElement.lang.startsWith('zh'), historyPath).catch(() => undefined);
            if (reply) {
                turn.finish(reply);
                return reply;
            }
        }
        const execute = async (name, args) => {
            if (document.hidden)
                throw Error('hidden');
            const result = await window.fieldSkyTool(name, args);
            if (name === 'sky_center' && result?.state?.selected === args.id)
                log.classList.add('show-target');
            turn.record(name, args, result);
            return result;
        };
        if (custom?.enabled) {
            try {
                const text = await askCustomAi(initial, execute, customRequest);
                turn.finish(text);
                return text;
            }
            catch (error) {
                switch (error.message) {
                    case 'hidden': return msg.chatPaused;
                    case '401':
                    case '403': return msg.customAuth;
                    case '429': return msg.chatRate + msg.chatLater;
                    case 'storage':
                    case 'changed': return msg.customStorage;
                    case '0':
                    case 'network': return msg.customNetwork;
                    default: return msg.customFailed;
                }
            }
        }
        let body = initial;
        for (let i = 0; i <= 10; i++) {
            const { status, step, error, retryAfter } = await phoneCall('chatStep', body).catch(() => ({ id: 0, status: 0 }));
            if (status === 0)
                return msg.chatOffline;
            if (error === 'clock_skew')
                return msg.chatClock;
            if (status === 401 || status === 403)
                return msg.chatAuth;
            if (status === 429 || error === 'busy' || error === 'service_limit')
                return limited(error, retryAfter);
            if (status === 503)
                return msg.chatSetup;
            if (status !== 200 || !step)
                return msg.chatFailed;
            if (typeof step.text === 'string') {
                turn.finish(step.text);
                return step.text;
            }
            if (document.hidden)
                return msg.chatPaused;
            if (i === 10 || !step.cursor || !window.fieldSkyTool)
                return msg.chatFailed;
            const result = await execute(step.name, step.args);
            body = { cursor: step.cursor, result };
        }
        return msg.chatFailed;
    }
    // Fit the latest turn to the sky, retaining earlier turns above the scroll position.
    function revealLatest() {
        const latest = log.lastElementChild;
        if (!latest || !log.clientHeight)
            return;
        log.style.height = Math.ceil(latest.getBoundingClientRect().height) + 'px';
        log.scrollTop += latest.getBoundingClientRect().top - log.getBoundingClientRect().top;
    }
    const resize = new ResizeObserver(entries => {
        if (entries.some(entry => entry.target === log.lastElementChild))
            revealLatest();
        // The keyboard can shrink the log without changing the reply itself.
        log.classList.toggle('scrollable', log.scrollHeight > log.clientHeight);
    });
    function clear() {
        history.clear();
        resize.disconnect();
        log.querySelectorAll('article').forEach(node => node.remove());
        log.classList.remove('show-target', 'scrollable');
        log.style.height = '';
        reset.hidden = true;
        input.value = '';
        index = 0;
        suggest();
    }
    const custom = customSettings(msg, allowCustom, clear, () => button.disabled);
    reset.onclick = () => {
        clear();
        input.focus();
    };
    form.onsubmit = async (event) => {
        event.preventDefault();
        const prompt = input.value.trim() || (sendSuggestion ? input.placeholder : '');
        if (!prompt || button.disabled)
            return;
        reset.disabled = button.disabled = true;
        input.value = '';
        index++;
        suggest();
        input.blur();
        log.classList.remove('show-target');
        const question = document.createElement('p'), answer = document.createElement('div');
        question.className = 'question';
        question.textContent = prompt;
        answer.className = 'answer';
        answer.textContent = msg.chatThinking;
        const turn = document.createElement('article');
        turn.append(question, answer);
        log.append(turn);
        while (log.children.length > 21)
            log.children[1].remove();
        resize.disconnect();
        resize.observe(log);
        resize.observe(turn);
        revealLatest();
        try {
            renderReply(answer, await ask(prompt));
        }
        catch {
            answer.textContent = msg.chatFailed;
        }
        finally {
            reset.hidden = false;
            reset.disabled = button.disabled = false;
            revealLatest();
        }
    };
    function setPersona(choice) {
        const next = choice === 'fox' || choice === 'cat' || choice === 'dongpo' ? choice : 'chat';
        if (questionsFor(key) !== questionsFor(next))
            index = 0;
        key = next;
        const name = msg[`${key}Name`];
        const label = key === 'chat' ? msg.aiChat : msg[`${key}Label`];
        document.querySelectorAll('[data-text="chatName"]').forEach(node => node.textContent = name);
        document.querySelector('#chat-intro p').textContent = msg[`${key}Motto`];
        document.getElementById('chat-editor').dataset.persona = key;
        input.setAttribute('aria-label', label);
        suggest();
    }
    return { setPersona, custom };
}
