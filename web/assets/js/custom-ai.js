import { fomalhautPrompt } from './fomalhaut-prompt.js';
import { skyTools } from './sky-tools.js';
const tools = skyTools.map(({ name, description, parameters }) => ({ type: 'function', function: { name, description, parameters } }));
const personas = new Map([
    ['fox', '你是机灵幽默的列那狐。用户说“带我找你”时带他去狐狸座。'],
    ['cat', '你是温柔细心的哆啦美，陪朋友一起认星。'],
    ['dongpo', '你是苏东坡，和朋友夜游谈诗。不要把自拟的诗句当作原作。'],
    ['fomalhaut', fomalhautPrompt]
]);
const guidance = `你是寻星的星图助手。用用户的语言简明回答，角色要求展开的天文知识要讲透，操作回执要简短。只执行用户要求的操作，历史动作不必重复。
查找天体先用 sky_search 核实编号，目标明确后用 sky_center 居中。只问方位用 sky_position。观测时段用 sky_plan，区分星图时间和真实时间、居中和肉眼可见。根据工具返回的实际结果回答，不猜测。
多站游览用 sky_tour 或 sky_tour_custom，等用户要求再换站。定位、查天气和保存路线须得到用户明确要求。`;
function invalid() { throw Error('invalid_response'); }
function fields(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
}
function parseCall(call, ids) {
    if (!fields(call) || typeof call.id !== 'string' || !call.id.trim() || ids.has(call.id) ||
        call.type !== 'function' || !fields(call.function))
        invalid();
    ids.add(call.id);
    const { name, arguments: raw } = call.function;
    if (typeof name !== 'string' || !tools.some(t => t.function.name === name) || typeof raw !== 'string')
        invalid();
    let args;
    try {
        args = JSON.parse(raw);
    }
    catch {
        invalid();
    }
    if (!fields(args))
        invalid();
    return { name, args, wire: { id: call.id, type: 'function', function: { name, arguments: raw } } };
}
// Native code owns the endpoint, model and API key. Only the current turn needs
// the provider's reasoning and tool call identifiers, never the saved history.
export async function askCustomAi(body, execute, request) {
    const role = personas.get(body.persona ?? '') ?? personas.get('fomalhaut');
    const messages = [{ role: 'system', content: role + '\n' + guidance }];
    for (const { question, answer } of body.history ?? []) {
        messages.push({ role: 'user', content: question }, { role: 'assistant', content: answer });
    }
    messages.push({ role: 'user', content: body.prompt });
    let remaining = 10;
    for (let round = 0; round < 10; round++) {
        const payload = { messages: [...messages], tools };
        if (new TextEncoder().encode(JSON.stringify(payload)).length > 256 * 1024)
            invalid();
        const response = await request(payload);
        if (!fields(response) || !Array.isArray(response.choices))
            invalid();
        const choice = response.choices[0];
        if (!fields(choice) || !fields(choice.message))
            invalid();
        const { role, content, refusal, tool_calls, reasoning_content } = choice.message;
        const finish = choice.finish_reason;
        if (role !== undefined && role !== 'assistant' || tool_calls != null && !Array.isArray(tool_calls))
            invalid();
        if (!tool_calls?.length) {
            const text = content || refusal;
            if (finish != null && finish !== 'stop' || typeof text !== 'string' || !text.trim() || text.length > 32768)
                invalid();
            return text;
        }
        if (finish != null && finish !== 'tool_calls' || tool_calls.length > remaining || round === 9)
            invalid();
        remaining -= tool_calls.length;
        // Check the entire batch before invoking the first action. The existing
        // sky controller enforces each tool's argument schema and feature flags.
        const ids = new Set();
        const calls = tool_calls.map(call => parseCall(call, ids));
        messages.push({ role: 'assistant', content: typeof content === 'string' ? content : null,
            tool_calls: calls.map(c => c.wire), ...(typeof reasoning_content === 'string' ? { reasoning_content } : {}) });
        for (const { name, args, wire } of calls) {
            const result = await execute(name, args);
            messages.push({ role: 'tool', tool_call_id: wire.id, content: JSON.stringify(result) });
        }
    }
    return invalid();
}
