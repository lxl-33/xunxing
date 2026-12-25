import { discover, customId, marker } from './discovery.js';
import { searchTargets } from './sky.js';
import { minRate, maxRate } from './clock.js';
import { observe } from './sky-observations.js';
function parameters(properties) {
    return { type: 'object', properties, required: Object.keys(properties), additionalProperties: false };
}
function tool(name, description, properties = {}) {
    return { type: 'function', name, description, strict: true, parameters: parameters(properties) };
}
const choice = (...values) => ({ type: 'string', enum: values });
const tourFields = {
    title: { type: 'string', maxLength: 40 },
    stops: { type: 'array', minItems: 2, maxItems: 12, items: parameters({ target: { type: 'string', maxLength: 100 }, intro: { type: 'string', maxLength: 200 } }) }
};
const savedTour = parameters({ id: { type: 'string', maxLength: 40 }, ...tourFields });
export function validTour(value) { return matches(savedTour, value); }
export const skyTools = [
    tool('sky_discover', '只读特殊天体资料。传最大、最远、孤独、名称或 * 列出全部。返回候选、依据和 J2000 度数。带路用 sky_center。', { query: { type: 'string' } }),
    tool('sky_locate', '仅按用户提供的 J2000 赤经、赤纬（十进制度）居中并标记，不猜坐标，不改变观测地点。', { ra: { type: 'number', minimum: 0, maximum: 360 }, dec: { type: 'number', minimum: -90, maximum: 90 }, label: { type: 'string' } }),
    tool('sky_state', '读取当前视角、视场范围、选择、观测时间和倍速。未设置地点时不可推断当地可见性。'),
    tool('sky_cities', '列出可离线定位的城市。'),
    tool('sky_city', '按中英文城市名更改观测地。未知地点先询问用户，不猜坐标。', { city: { type: 'string' } }),
    tool('sky_coordinates', '仅按用户明确提供的经纬度修改观测地。北纬东经为正。', { lat: { type: 'number', minimum: -90, maximum: 90 }, lon: { type: 'number', minimum: -180, maximum: 180 } }),
    tool('sky_gps', '仅当用户要求使用手机当前位置时请求 GPS 定位。需要系统权限。'),
    tool('sky_weather', '向 Open-Meteo 查询实时天气和未来七天合适的观星时段。city 填城市名或 current（现有观测地），不会改定位。', { city: { type: 'string' } }),
    tool('sky_time', '按设备本地时间设置观测日期时间，格式 YYYY-MM-DDTHH:mm，保留当前倍速。', { localTime: { type: 'string' } }),
    tool('sky_shift', '相对星图时刻前进或后退指定分钟数，负数后退，保留当前倍速和暂停状态。', { minutes: { type: 'integer' } }),
    tool('sky_theme', '按 sky_state 返回的主题键切换星座插画。内置 classical 古典、moonlight 写实、glass 玻璃、line 线描。', { theme: { type: 'string' } }),
    tool('sky_home', '临时显示或隐藏首页按钮。all 作用于全部普通控件，保留 AI。轻触星空可恢复。', { icon: choice('all', 'speed', 'follow', 'tools', 'graphics', 'readout'), show: { type: 'boolean' } }),
    tool('sky_layer', '设置星座名称、连线、插画或边界的显示范围。', { layer: choice('names', 'lines', 'art', 'boundaries'), mode: choice('off', 'center', 'all') }),
    tool('sky_adjust', '调整天空亮度 brightness 0–100、最暗可见星等 magnitude 1–6、插画不透明度 artOpacity 0–1、面板不透明度 opacity 0–1 或模糊 blur 0–24 像素。', { setting: choice('brightness', 'magnitude', 'artOpacity', 'opacity', 'blur'), value: { type: 'number' } }),
    tool('sky_accent', '改变界面强调色，传 #RRGGBB 六位颜色。默认 #e4c592。', { color: { type: 'string' } }),
    tool('sky_dock', '开启时从自由排版切换到底部横排，关闭时切换到自由排版。', { on: { type: 'boolean' } }),
    tool('sky_layout', '设置首页按钮排版。bottom 底部横排，top 顶部横排，left 左侧竖排居中，right 右侧竖排居中，free 恢复各按钮的自由位置。', { mode: choice('bottom', 'top', 'left', 'right', 'free') }),
    tool('sky_move', '切换到自由布局并移动首页按钮。x、y 是从左、上起的百分比，不能相互遮挡。', { icon: choice('speed', 'follow', 'tools', 'graphics'), x: { type: 'number', minimum: 0, maximum: 100 }, y: { type: 'number', minimum: 0, maximum: 100 } }),
    tool('sky_switch', '切换音乐、举机跟随、方位标记、黄道线、恒星名称、大气、地景、银河和彩色星点。', { feature: choice('music', 'follow', 'directions', 'ecliptic', 'starNames', 'atmosphere', 'ground', 'milkyWay', 'colorStars'), on: { type: 'boolean' } }),
    tool('sky_terrain', '更换地景为长江暮色、草原木屋、撒哈拉沙漠或樱花小镇。', { terrain: choice('yangtze', 'cabin', 'sahara', 'sakura') }),
    tool('sky_details', '用搜索返回的精确 id 选中天体并展开百科。', { id: { type: 'string' } }),
    tool('sky_read', '按精确 id 读取本地百科简介、事实、关联目标和辨星提示。只读，不打开面板。', { id: { type: 'string' } }),
    tool('sky_guides', '按中英文名称查辨星图形，例如腰带三星、冬季大三角。传 * 列出最多 12 个可点亮图形。不改变视角。', { query: { type: 'string' } }),
    tool('sky_guide', '按 sky_guides 返回的条目 id 展开百科并点亮星群。只在用户要求展示或标记时调用。', { id: { type: 'string' } }),
    tool('sky_tour', '开始逐站讲解。冬季大钻石或冬季六边形选 winter-hexagon，先展示六星全景和连线，再依次平移到南河三、天狼星等。五大行星选 planets。已保存路线用 sky_tour_list 的 id。启动后等待用户点击下一站。', { route: { type: 'string', maxLength: 40 } }),
    tool('sky_tour_list', '列出内置和本机已保存的游览，返回 id、标题和站数，不移动星图。'),
    tool('sky_tour_read', '按 sky_tour_list 返回的 id 读取完整路线和各站讲解，不移动星图。', { route: { type: 'string', maxLength: 40 } }),
    tool('sky_tour_batch', '仅在明确要求制作并保存游览时调用。一次新增 1–20 条，不启动。id 用小写字母开头，只含小写字母、数字和连字符。标题和 id 唯一。每条编排 2–12 个不同目标，target 填恒星或日月行星的准确名称或 id，intro 填各站的纯文本讲解。整批校验，重复提交同一内容不会新增。', {
        tours: { type: 'array', minItems: 1, maxItems: 20, items: savedTour }
    }),
    tool('sky_tour_custom', '一次规划 2–12 个不同天体并停在第一站。按指定顺序给出路线标题、每站的恒星或日月行星精确名称或 id（target）和简短的纯文本讲解（intro）。只问知识时不调用。', tourFields),
    tool('sky_tour_step', '仅在用户明确提出时前往下一站、上一站、重新居中或退出当前游览。', { action: choice('next', 'previous', 'recenter', 'exit') }),
    tool('sky_panel', '打开应用面板。只有用户要求打开时使用。', { panel: choice('time', 'location', 'weather', 'starVerse', 'search', 'constellations', 'graphics', 'tools') }),
    tool('sky_search', '搜索全部 88 个星座、恒星、日月行星和常见星系、星云、星团。传中英文名、别名、星座缩写、梅西耶或 NGC 编号、HIP 或完整 Gaia DR3 编号（用字符串），例如「小犬座」「七姐妹星」「M78」。无需百科条目。', { query: { type: 'string' } }),
    tool('sky_position', '按搜索得到的 id 查星图时刻的方位角（北0东90）、高度角、星座和是否在视野中。地平线上不代表肉眼可见。不会移动星图。', { id: { type: 'string' } }),
    tool('sky_visible', '列出地平线上的最亮恒星，按视星等排序，日月行星单列。view 限当前画面及星等筛选，sky 查全天。未考虑天气或天光遮蔽。', { scope: choice('view', 'sky'), limit: { type: 'integer', minimum: 1, maximum: 20 } }),
    tool('sky_separation', '测量星图时刻两个目标的球面角距（度），用搜索结果 id。星座取名称锚点。', { id: { type: 'string' }, otherId: { type: 'string' } }),
    tool('sky_plan', '从星图时刻往后 24 小时，离线估算目标升落、最高点及夜间地平线上时段。时间为 UTC，timezone 是设备时区。未计天气、地形和折射。', { id: { type: 'string' } }),
    tool('sky_center', '居中搜索结果，必须使用返回的准确 id。会退出跟随。', { id: { type: 'string' } }),
    tool('sky_track', '持续居中跟踪已选天体，或停止跟踪。开启前先选择目标。不同于跟随手机朝向。', { on: { type: 'boolean' } }),
    tool('sky_zoom', '只修改视场角（度），越小越放大，保留朝向与跟踪。范围由 sky_state 给出。', { fov: { type: 'number' } }),
    tool('sky_view', '设置方位角（北0东90）、高度角和视场角，单位为度。先读取状态以保留未指定的值。', {
        azimuth: { type: 'number', minimum: 0, maximum: 360 }, altitude: { type: 'number', minimum: -90, maximum: 90 }, fov: { type: 'number' }
    }),
    tool('sky_night', '开启或关闭红光夜视。', { on: { type: 'boolean' } }),
    tool('sky_speed', '设置整数倍速，负数后退（最低 −1101），正数前进（最高 2003），0 暂停，1 正常流逝。', { rate: { type: 'integer', minimum: minRate, maximum: maxRate } }),
    tool('sky_live', '将观测时间恢复到现在，倍速恢复为 1。')
];
function matches(schema, args) {
    return !!args && typeof args === 'object' && !Array.isArray(args) && Object.keys(args).length === schema.required.length &&
        schema.required.every(k => Object.hasOwn(args, k) && valid(schema.properties[k], args[k]));
}
function valid(field, value) {
    if (field.type === 'array')
        return Array.isArray(value) && value.length >= field.minItems && value.length <= field.maxItems &&
            Array.from(value).every(item => matches(field.items, item));
    if (field.type === 'string')
        return typeof value === 'string' && value.trim().length > 0 && value.length <= (field.maxLength ?? 100) && (!field.enum || field.enum.includes(value));
    if (field.type === 'boolean')
        return typeof value === 'boolean';
    return typeof value === 'number' && Number.isFinite(value) && (field.type !== 'integer' || Number.isInteger(value))
        && value >= (field.minimum ?? -Infinity) && value <= (field.maximum ?? Infinity);
}
export function skyController(c) {
    return (name, args) => {
        const schema = skyTools.find(t => t.name === name)?.parameters;
        if (!schema)
            return { error: 'unknown_tool' };
        if (!matches(schema, args))
            return { error: 'invalid_arguments' };
        if (name.startsWith('sky_tour')) {
            for (const feature of ['tour', 'search'])
                if (!c.enabled(feature))
                    return { error: 'feature_disabled', feature };
            return c.extra(name, args);
        }
        const feature = { sky_discover: 'discovery', sky_locate: 'discovery', sky_search: 'search', sky_center: 'search', sky_speed: 'speed', sky_live: 'time', sky_night: 'night',
            sky_position: 'search', sky_visible: 'search', sky_separation: 'search', sky_plan: 'search',
            sky_track: 'target', sky_shift: 'time', sky_guides: 'search' }[name];
        if (feature && !c.enabled(feature))
            return { error: 'feature_disabled', feature };
        switch (name) {
            case 'sky_discover':
                return { matches: discover(args.query).map(({ id, ra, dec, zh, en, sources }) => ({
                        id, ra, dec, zh, en, sources, nakedEye: false, checked: '2026-12-19'
                    })) };
            case 'sky_locate': {
                if (!c.enabled('search'))
                    return { error: 'feature_disabled', feature: 'search' };
                const star = marker(customId, Number(args.ra) % 360, Number(args.dec), String(args.label));
                c.targets.set(customId, star);
                c.center(star);
                break;
            }
            case 'sky_search': {
                const list = searchTargets(c.targets, args.query, c.findGaia);
                const result = (stars) => ({ matches: stars.map(s => {
                        const [id, , , , zh, en] = s;
                        return s.deepSky ? { id, zh, en, type: s.deepSky.kind, aliases: s[7]?.slice() } : { id, zh, en };
                    }) });
                return Array.isArray(list) ? result(list) : list.then(result);
            }
            case 'sky_position':
            case 'sky_visible':
            case 'sky_separation':
            case 'sky_plan':
                return observe(name, args, c.targets, c.scene());
            case 'sky_center': {
                const star = c.targets.get(args.id);
                if (!star)
                    return { error: 'unknown_target' };
                c.center(star);
                break;
            }
            case 'sky_track': {
                const { selected, trackingTarget } = c.state();
                if (args.on) {
                    const star = selected && c.targets.get(selected);
                    if (!star)
                        return { error: 'no_selection' };
                    if (!trackingTarget)
                        c.center(star, true);
                }
                else if (trackingTarget)
                    c.stopTracking();
                break;
            }
            case 'sky_view':
            case 'sky_zoom': {
                const { minFov, maxFov } = c.state(), fov = args.fov;
                if (fov < minFov || fov > maxFov)
                    return { error: 'invalid_fov', minFov, maxFov };
                if (name === 'sky_zoom')
                    c.zoom(fov);
                else
                    c.view(args.azimuth, args.altitude, fov);
                break;
            }
            case 'sky_night':
                c.night(args.on);
                break;
            case 'sky_speed':
                c.speed(args.rate);
                break;
            case 'sky_live':
                c.live();
                break;
            case 'sky_state': break;
            default: return c.extra(name, args);
        }
        return { state: c.state() };
    };
}
