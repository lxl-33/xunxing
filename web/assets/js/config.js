import { parse } from './vendor/smol-toml/index.js';
import { clamp, validSite } from './sky.js';
export const defaultAccent = '#e4c592';
export async function loadConfig() {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t, _u, _v;
    const defaults = await (await fetch('xunxing.config.toml')).text();
    // Import once. The previous config may contain personalized settings.
    if (!window.Xunxing && localStorage.getItem('xunxing.config.source') === null) {
        for (const suffix of ['config.toml', 'state.toml']) {
            const old = localStorage.getItem('fieldsky.' + suffix);
            if (old !== null && localStorage.getItem('xunxing.' + suffix) === null)
                localStorage.setItem('xunxing.' + suffix, old);
        }
        localStorage.setItem('xunxing.config.source', defaults);
    }
    const stored = !window.Xunxing && localStorage.getItem('xunxing.config.source') === defaults ? localStorage.getItem('xunxing.config.toml') : null;
    if (!window.Xunxing && !stored) {
        localStorage.removeItem('xunxing.config.toml');
        localStorage.setItem('xunxing.config.source', defaults);
    }
    const c = parse(stored ?? defaults);
    // Match the previous reader default only in configurations from that release.
    const oldSize = 'readerSizePx 设置正文字号（16–28，默认 20）';
    if (c.guide?.starVerse?.includes(oldSize)) {
        if (c.features.starVerse?.readerSizePx === 20)
            c.features.starVerse.readerSizePx = 16;
        c.guide.starVerse = c.guide.starVerse.replace(oldSize, 'readerSizePx 设置正文字号（16–28，默认 16）');
    }
    // Android retains the old TOML. Migrate the shipped opacity only once.
    for (const [suffix, previous] of [['。', .24], ['，默认 0.18。', .18]]) {
        const old = 'artOpacity 是插画层不透明度' + suffix;
        if (!c.guide?.opacity?.includes(old))
            continue;
        if (c.artOpacity === previous)
            c.artOpacity = .12;
        c.guide.opacity = c.guide.opacity.replace(old, 'artOpacity 是插画层不透明度，默认 0.12。');
    }
    // Android keeps its old TOML. Replace shipped roles once, preserving later overrides.
    const ui = c.interface ?? (c.interface = {});
    const assistants = ui.assistantByStyle ?? (ui.assistantByStyle = {});
    const oldPersona = c.guide?.chatPersona;
    const dongpoDefault = oldPersona?.includes('浮光默认用 dongpo') || oldPersona?.includes('浮光默认用苏东坡');
    if (dongpoDefault || oldPersona?.includes('浮光用北落师门')) {
        if (dongpoDefault && assistants.mist === 'dongpo')
            assistants.mist = 'fomalhaut';
        if (assistants.prince === 'fox')
            assistants.prince = 'fomalhaut';
        c.guide.chatPersona = 'interface.assistantByStyle 按界面风格指定 AI。小王子和浮光默认用 fomalhaut（北落师门），Kitty 用 cat（哆啦美）。可改用 dongpo（苏东坡）或 fox（列那狐）。无效值回退到北落师门。切换角色保留对话，下一条消息使用新角色。';
    }
    assistants.mist ?? (assistants.mist = 'fomalhaut');
    assistants.prince ?? (assistants.prince = 'fomalhaut');
    if (!c.guide?.starLight && !c.features.starLight) {
        c.features.starLight = { enabled: true, spikes: 1 };
        (c.guide ?? (c.guide = {})).starLight = 'features.starLight 为恒星加发散的柔和光晕，覆盖整个可见星等范围；spikes 调节亮星十字星芒强度（0–1），0 只保留柔光。enabled = false 恢复原来的星点。';
    }
    if (c.guide?.starLight?.includes('亮于 2.5 等'))
        c.guide.starLight = c.guide.starLight.replace('亮于 2.5 等', '亮于 1.5 等');
    if (!c.guide?.discovery && !c.features.discovery) {
        c.features.discovery = { enabled: true };
        (c.guide ?? (c.guide = {})).discovery = '启用 features.discovery 后，sky_discover 离线查询最大、最远、孤独等专题。开启 search 后可手搜专题或名称、用 sky_center 显示观测图，或用 sky_locate 临时标记 J2000 坐标（度）。AI 工具另需 skyTools。';
    }
    if (!c.guide?.deepSky && !c.features.deepSky) {
        c.features.deepSky = { enabled: true, startFov: 40 };
    }
    if (c.features.deepSky && c.features.deepSky.showImages === undefined) {
        c.features.deepSky.showImages = true;
        (c.guide ?? (c.guide = {})).deepSky = 'features.deepSky 开启后，可搜星系、星云、星团、中英文名称或编号，如七姐妹星、M45、NGC 2068。showImages 默认开启，远看亮目标有微光，放大渐显离线实拍，点选自动取景。照片经过裁切和边缘淡化，色彩与肉眼所见不同，照片中的星点仅星表收录且可见的能单独点选。关闭后恢复图标。视场不大于 startFov（度）或选中时显示未分辨目标的图标，名称随恒星名称开关。详情页实拍由 objectDetails.showIllustration 控制。';
    }
    if (c.features.deepSky && c.features.deepSky.wideTint === undefined) {
        c.features.deepSky.wideTint = true;
        (c.guide ?? (c.guide = {})).wideTint = '开启 features.deepSky 和 showImages 后，wideTint 让夜间广角里的亮目标留一点微光，昴星团的亮星成簇显示，轻点可放大。暗星云和小星系随视场缩小渐显，近看按实拍范围和星表位置绘制。白天浏览时隐去照片，搜索并打开目标仍可观察。设为 false 可关闭广角染色与昴星团放大排列。';
    }
    if (!c.guide?.ecliptic && !c.features.ecliptic) {
        c.features.ecliptic = { enabled: true, initial: true };
        (c.guide ?? (c.guide = {})).ecliptic = '图层中的黄道线用金色虚线标出太阳相对恒星一年的视路径。features.ecliptic.initial 默认开启，enabled = false 停用。开关随偏好保存，独立于黄道光。';
        if (![...c.layout.top, ...c.layout.bottom, ...c.layout.readout].includes('ecliptic') &&
            !c.layout.floating?.some(item => item.id === 'ecliptic'))
            c.layout.bottom.push('ecliptic');
    }
    if (!c.guide?.skyGlow) {
        if (c.features.milkyWay && c.features.milkyWay.dustContrast === undefined)
            c.features.milkyWay.dustContrast = .8;
        if (c.features.atmosphere && c.features.atmosphere.zodiacalLight === undefined)
            c.features.atmosphere.zodiacalLight = .7;
        (c.guide ?? (c.guide = {})).skyGlow = 'features.milkyWay.dustContrast 增强银河底图暗带的局部对比，默认 0.8。features.atmosphere.zodiacalLight 控制黄道光，默认 0.7。两项均为 0–1，设为 0 关闭对应效果。黄道光随地点和时间沿黄道投影，日落后向西、日出前向东寻找，月光下减弱。亮度与范围为示意。';
    }
    if (!c.guide?.tour && !c.features.tour) {
        c.features.tour = { enabled: true };
        (c.guide ?? (c.guide = {})).tour = 'features.tour 和 features.search 开启时，搜索「星际游览」或对星图 AI 说「我要找冬季大钻石」，点下一站逐个看星。';
    }
    // Only replace zoom stops shipped by earlier builds.
    if (!c.guide?.singleStar) {
        const guide = c.guide ?? (c.guide = {});
        if (c.view.minFov === 4 || (!guide.boundedZoom && (c.view.minFov === .25 || (!guide.deepZoom && c.view.minFov === 8))))
            c.view.minFov = .001;
        delete guide.deepZoom;
        delete guide.starModel;
        const old = c.features.starModel;
        if (!old || 'fitFov' in old)
            c.features.starModel = { enabled: old?.enabled ?? true, startFov: 8, maxDiameter: .42 };
        guide.boundedZoom = '双指和滚轮直接缩放。features.zoom.pinchGain 默认 0.5，指距翻倍时画面放大约 1.41 倍。wheelGain 默认 0.0008，限制单次滚轮幅度。圆面按 B−V 近似着色，大小只用于辨星。';
    }
    if (c.features.starModel) {
        if (c.features.starModel.growthGain === undefined || c.features.starModel.tapToMax === undefined || c.features.starModel.rotationGain === undefined || !c.guide?.singleStar || c.guide.singleStar.includes('再点查看资料')) {
            (_a = c.features.starModel).growthGain ?? (_a.growthGain = 1.35);
            (_b = c.features.starModel).tapToMax ?? (_b.tapToMax = true);
            (_c = c.features.starModel).rotationGain ?? (_c.rotationGain = 1);
            (c.guide ?? (c.guide = {})).singleStar = '星图视场小于 features.starModel.startFov 后，手动放大跟住双指中点或滚轮附近的星。星体放大后单指滑动转动球面，不改变大小。双指或滚轮缩小到星点后可拖动星图。rotationGain 调节转速，默认 1。表面为离线程序模拟，并非实拍。整屏只剩同一颗星持续 180 毫秒后，继续放大可从当前星点过渡到星体。tapToMax 默认开启，点按唯一可见的星可直接放至最大并显示介绍，介绍页由 features.objectDetails 控制。边缘星也计数，暗星表未就绪时不放大。growthGain 控制星点增速（0.5–2，默认 1.35），默认指距翻倍时直径约变为 1.6 倍，上限为屏幕短边的 maxDiameter（默认 0.42）。缩小时先还原星点。视场不大于 2 度时显示计数。view.minFov 是分开紧密星对的视场下限。';
        }
        const rotation = c.features.starModel.rotationGain;
        if (!(Number.isFinite(rotation) && rotation > 0))
            throw Error('features.starModel.rotationGain');
        const growth = c.features.starModel.growthGain;
        if (!(Number.isFinite(growth) && growth >= .5 && growth <= 2))
            throw Error('features.starModel.growthGain');
        const start = (_d = c.features.starModel).startFov ?? (_d.startFov = 8);
        const diameter = (_e = c.features.starModel).maxDiameter ?? (_e.maxDiameter = .42);
        if (!(Number.isFinite(start) && start > 0 && Number.isFinite(diameter) && diameter >= 0 && diameter <= 1))
            throw Error('features.starModel');
    }
    if (c.features.zoom) {
        (_f = c.features.zoom).pinchGain ?? (_f.pinchGain = .5);
        (_g = c.features.zoom).wheelGain ?? (_g.wheelGain = .0008);
    }
    if (!c.guide?.zoomStars && !c.features.zoomStars) {
        c.features.zoomStars = { enabled: true, startFov: 56, file: 'sky/faint.bin' };
    }
    if (!c.guide?.pointSizes) {
        const guide = c.guide ?? (c.guide = {});
        const zoom = c.features.zoomStars;
        if (zoom && (zoom.pointGrowth === undefined || zoom.pointGrowth === .65))
            zoom.pointGrowth = 0;
        // Android keeps the original TOML, including the former centred constellation boost.
        const lines = c.features.constellations;
        if (lines?.starEmphasis === .9)
            lines.starEmphasis = 0;
        guide.pointSizes = '行星按估算星等筛选，主动定位时例外。features.planetModels 在视直径达到 3 CSS 像素后显示球面。星座强调不改变星核大小。柔光模式下 magnitude.contrast 只调节恒星明暗。';
        if (c.features.planetModels)
            c.features.planetModels.description = '按视直径投影行星球面。关闭或贴图不可用时显示星点。';
        guide.zoomStars = '开启 features.zoomStars 后，可见星数滑杆设置广角基准。视场小于 startFov（默认 56 度）时，每放大一倍，最暗可见星等增加 magnitudesPerDoubling（默认 1.55，范围 1–3），值越小暗星出现越晚，最深至 9 等。pointGrowth 控制星点出现后每放大一倍增加的半径（默认 0 CSS 像素，范围 0–1.5），最多增加 1 像素。file 为离线分区星表，仅在需要 6 等以外的星点时加载。加载失败仍可显示原有亮星。';
    }
    if (c.features.zoomStars) {
        (_h = c.features.zoomStars).centerGrowth ?? (_h.centerGrowth = .65);
        const guide = c.guide ?? (c.guide = {});
        guide.centerGrowth ?? (guide.centerGrowth = 'features.zoomStars.centerGrowth 控制视场小于 startFov 后中心星点的额外半径。星点出现后每放大一倍，中心处默认增加 0.65 CSS 像素，最多增加 3 像素。效果向外渐弱，距中心达到屏幕短边的四分之一时消失。可设为 0–1.5，0 关闭。');
        if (guide.pointSizes.includes('居中和星座强调'))
            guide.pointSizes = guide.pointSizes.replace('居中和星座强调', '星座强调').replace('，星点放大增量', '，全屏星点放大增量');
    }
    if (!c.guide?.aiChat && !c.features.aiChat) {
        c.features.aiChat = { enabled: true };
        (c.guide ?? (c.guide = {})).aiChat = 'features.aiChat + skyTools: Android HTTPS';
        if (!c.layout.top.includes('aiChat'))
            c.layout.top.splice(c.layout.top.indexOf('search') + 1, 0, 'aiChat');
    }
    // Android retains its TOML on upgrade. Migrate the old default only once.
    if (!c.guide?.observation) {
        if (c.interface?.accent === '#93d9d0')
            c.interface.accent = defaultAccent;
        (c.guide ?? (c.guide = {})).observation = '点击观测地点中的城市名可离线搜索，点击地景预览可切换场景。interface.accent 控制选中和确认颜色。';
    }
    if (!c.guide?.readout) {
        c.layout.readout = c.layout.readout.filter(id => id !== 'coordinates');
        (c.guide ?? (c.guide = {})).readout = 'Add coordinates to layout.readout to show azimuth and altitude.';
    }
    // Saved Android settings contain the old tracking button default.
    if (!c.guide?.targetLabel) {
        if (c.features.target)
            Object.assign(c.features.target, { trackOnTap: false, description: '显示选中天体名称，默认不响应点击。' });
        const guide = c.guide ?? (c.guide = {});
        guide.readout = '底部默认只显示所选天体的名称。如需方位和高度，在 layout.readout 中加入 coordinates。';
        guide.targetLabel = '星名默认是纯文字。将 features.target.trackOnTap 设为 true 可恢复点击星名跟踪天体。';
    }
    if (c.features.milkyWay && c.features.milkyWay.intensity === undefined) {
        c.features.milkyWay.intensity = .56;
        c.features.milkyWay.description = '离线 Gaia DR2 银河底图。intensity 设置亮度（0–1），白天随晨昏光自然淡出。';
    }
    if (c.features.target)
        (_j = c.features.target).trackOnTap ?? (_j.trackOnTap = false);
    if (c.features.ground) {
        // Android saves the entire shipped TOML. Retire its old default once.
        const ground = c.features.ground;
        const oldPan = 'keepGroundOnPan 默认开启，俯看时保留地景，定位地平线下的天体时自动淡出。设为 false 可恢复按俯角淡出，';
        if (ground.description?.includes(oldPan)) {
            ground.keepGroundOnPan = false;
            ground.description = ground.description.replace(oldPan, 'keepGroundOnPan 默认关闭，俯看时地景逐渐淡出。设为 true 可保留全景，定位地平线下的天体时仍会淡出。');
        }
        if (c.guide?.ground)
            c.guide.ground = c.guide.ground.replace('关闭后向下滑动可看地平线下的星空。', '默认俯看时地景逐渐淡出，露出地平线下的星空。');
        (_k = c.features.ground).keepGroundOnPan ?? (_k.keepGroundOnPan = false);
        (_l = c.features.ground).initial ?? (_l.initial = true);
        (_m = c.features.ground).dynamic ?? (_m.dynamic = true);
        (_o = c.features.ground).motionScale ?? (_o.motionScale = .65);
    }
    if (!c.guide?.objectDetails && !c.features.objectDetails) {
        c.features.objectDetails = { enabled: true, catalog: 'encyclopedia/index.json' };
        (c.guide ?? (c.guide = {})).objectDetails = 'features.objectDetails: catalog (assets), openOnSearch, showIllustration, showObservation, showRelated';
    }
    // Only upgrade saved configurations predating the music guide.
    if (!c.guide?.music && !c.features.music && !c.presets.music) {
        c.features.music = { enabled: true, file: 'music/cygnus.mp3', volume: 0.25 };
        (c.guide ?? (c.guide = {})).music = 'features.music: file (assets), volume (0–1)';
        if (!c.layout.top.includes('music'))
            c.layout.top.push('music');
    }
    if (c.features.music && c.features.music.catalog === undefined)
        c.features.music.catalog = 'music/tracks.json';
    if (!c.guide?.searchMenu && !c.features.weather && c.layout.top.includes('search') && !c.layout.top.includes('weather')) {
        c.features.weather = { enabled: true, maxCloud: 40, maxRain: 20, sunBelow: 12 };
        c.layout.top.splice(c.layout.top.indexOf('search') + 1, 0, 'weather');
    }
    if (!c.guide?.calendar && !c.features.calendar && !c.presets.calendar) {
        c.features.calendar = { enabled: true };
        (c.guide ?? (c.guide = {})).calendar = 'features.calendar: 2027 highlights and optional Android alerts';
        if (!c.layout.top.includes('calendar'))
            c.layout.top.push('calendar');
    }
    // Retire the old home shortcut without losing custom menu placements.
    const icons = (_p = c.layout).icons ?? (_p.icons = {});
    if (icons.search) {
        if (icons.search.visible !== false && !c.layout.top.includes('search') && !c.layout.bottom.includes('search'))
            c.layout.top.unshift('search');
        delete icons.search;
    }
    if (!c.layout.iconLayout || !['free', 'bottom', 'top', 'left', 'right'].includes(c.layout.iconLayout)) {
        c.layout.iconLayout = c.layout.iconRow === false ? 'free' : 'bottom';
        (c.guide ?? (c.guide = {})).dock = 'layout.iconLayout 选择 bottom、top、left、right 或 free。从自由排版切换时，横排从左到右排序，竖排从上到下排序。';
    }
    delete c.layout.iconRow;
    if (c.layout.iconOrder)
        c.layout.iconOrder = c.layout.iconOrder.filter(key => key !== 'search' && key !== 'aiChat');
    if (!c.guide?.searchMenu) {
        const guide = c.guide ?? (c.guide = {});
        guide.searchMenu = '工具菜单中的 search 打开天体搜索，features.search 同时控制手动和 AI 搜索。';
        guide.icons = 'layout.icons 支持 tools、graphics、follow 和 speed。visible 控制显示，xPercent 和 yPercent 设置自由布局位置。';
    }
    if (icons.aiChat) {
        const { top, bottom, readout, floating } = c.layout;
        if (icons.aiChat.visible !== false && ![...top, ...bottom, ...readout].includes('aiChat') &&
            !floating?.some(item => item.id === 'aiChat'))
            top.splice(top.indexOf('search') + 1, 0, 'aiChat');
        delete icons.aiChat;
        const guide = c.guide ?? (c.guide = {});
        guide.aiChat = '工具菜单中的 aiChat 打开星图 AI，也可双击星图打开。Android 需启用 features.aiChat 和 features.skyTools，无需配对。features.aiChat.historyTurns 设置保留的对话轮数。';
        if (typeof guide.icons === 'string')
            guide.icons = guide.icons.replace('、speed、aiChat', '、speed').replace('、时间和北落师门', '和时间');
    }
    if (!c.guide?.speed && !c.features.speed && !c.presets.speed) {
        c.features.speed = { enabled: true };
    }
    if (!c.guide?.diagnostics) {
        (_q = c.features).diagnostics ?? (_q.diagnostics = { enabled: true });
        (c.guide ?? (c.guide = {})).diagnostics = 'features.diagnostics.enabled 控制开发者模式中的性能诊断入口。';
    }
    if (!c.guide?.skyDisplay) {
        // The former layer sliders saved their last values, even in old Android installs.
        if (c.rememberPreferences && (stored || window.Xunxing)) {
            c.brightness.value = clamp(48, c.brightness.min, c.brightness.max);
            c.magnitude.value = clamp(4.5, c.magnitude.min, c.magnitude.max);
        }
        const guide = c.guide ?? (c.guide = {});
        guide.skyDisplay = '在星图同一处快速连点七下进入开发者模式，选择「星图显示」。天空亮度默认 48%，可见星数随缩放变化。';
        if (guide.zoomStars)
            guide.zoomStars = guide.zoomStars.replace('星等滑杆', '可见星数滑杆');
        if (guide.pointSizes)
            guide.pointSizes = guide.pointSizes.replace('星等滑杆', '可见星数滑杆');
    }
    if (!c.guide?.reopen) {
        // Older saved configurations used view.fov for the last gesture.
        if (stored || window.Xunxing)
            c.view.fov = clamp(80, c.view.minFov, c.view.maxFov);
        if (c.features.speed?.defaultRate === 300)
            c.features.speed.defaultRate = 1;
        const guide = c.guide ?? (c.guide = {});
        guide.reopen = '启动或从后台返回时，按 view.fov 恢复默认视场（度，默认 80），从设备当前时间按 features.speed.defaultRate 走时。手动缩放和时间偏移仅在本次使用中有效。';
        if (guide.speed)
            guide.speed = guide.speed.replace('默认 300）', '默认 1）');
    }
    // Android retains its TOML across upgrades. Migrate each former default only once.
    if (!c.guide?.nakedEye) {
        if (c.rememberPreferences && (stored || window.Xunxing)) {
            if (c.view.fov === 64)
                c.view.fov = clamp(80, c.view.minFov, c.view.maxFov);
            if (c.magnitude.value === 4)
                c.magnitude.value = clamp(4.5, c.magnitude.min, c.magnitude.max);
        }
        const guide = c.guide ?? (c.guide = {});
        guide.nakedEye = '默认视场 80°（固定投影 0.8×），广角默认显示到 4.5 等。柔光星点以 3 等为基准，亮星更大、暗星更小。可在「星图显示」按实际观测调整可见星数和星点大小。放大后按 features.zoomStars 显示更暗的星。';
        guide.reopen = guide.reopen.replace('默认 64）', '默认 80）');
        const feature = c.features.magnitude;
        if (feature?.description)
            feature.description = feature.description.replace('广角星等基准，默认 4。', '广角星等基准，默认 4.5。');
    }
    if (c.features.speed) {
        (_r = c.features.speed).defaultRate ?? (_r.defaultRate = 1);
        (_s = (c.guide ?? (c.guide = {}))).speed ?? (_s.speed = 'features.speed.defaultRate 设置启动倍速（−1101 至 2003，默认 1）。');
    }
    if (c.features.speed)
        icons.speed ?? (icons.speed = { visible: true, bottomOffsetPx: 208 });
    // Android retains the previous TOML. Only migrate former defaults once.
    if (!c.guide?.timeline && c.time.hoursEachSide === 20)
        c.time.hoursEachSide = 1;
    if (!c.guide?.speedSwipe) {
        if (c.time.glideMs === 220)
            c.time.glideMs = 850;
        const guide = c.guide ?? (c.guide = {});
        guide.timeline = 'time.hoursEachSide 控制半条时间尺对应的小时数，time.stepMinutes 控制落定步长，time.glideMs 控制减速时长（0–1600 毫秒，0 关闭）。';
        guide.speedSwipe = '向左快划快进，向右快划后退。features.speed.swipePxPerMs 为快划速度门槛（CSS 像素/毫秒，0 关闭）。';
        guide.speed = 'features.speed.defaultRate 设置启动倍速（−1101 至 2003），负数后退，0 暂停，1 正常走时。';
    }
    (_t = c.time).glideMs ?? (_t.glideMs = 850);
    if (c.features.speed) {
        const threshold = (_u = c.features.speed).swipePxPerMs ?? (_u.swipePxPerMs = 1.1);
        if (!Number.isFinite(threshold) || threshold < 0)
            throw Error('features.speed.swipePxPerMs');
    }
    if (!icons.follow && c.layout.top.includes('follow')) {
        icons.follow = { visible: true, bottomOffsetPx: 104 };
        c.layout.top = c.layout.top.filter(key => key !== 'follow');
    }
    // Keep the previous all-lines preference when upgrading a saved configuration.
    if (c.features.lines?.enabled)
        (_v = c.features).centerLines ?? (_v.centerLines = { enabled: true, initial: false, stepMs: 240 });
    c.observer ?? (c.observer = null);
    for (const entry of Object.values(c.theme.entries))
        entry.manifest ?? (entry.manifest = null);
    if (![1, 2].includes(c.version) || !['preview', 'stellarium'].includes(c.engine))
        throw Error('xunxing.config.toml: version / engine');
    if (!Object.prototype.hasOwnProperty.call(c.theme.entries, c.theme.active))
        throw Error('theme.active');
    if (c.observer !== null && !validSite(c.observer))
        throw Error('observer');
    for (const [key, r] of Object.entries({ brightness: c.brightness, magnitude: c.magnitude })) {
        if (![r.value, r.min, r.max, r.step].every(Number.isFinite) || r.step <= 0 || r.min >= r.max || r.value < r.min || r.value > r.max)
            throw Error(key);
    }
    if (!(c.time.hoursEachSide > 0 && c.time.stepMinutes > 0 && c.time.firstYear <= c.time.lastYear
        && Number.isFinite(c.time.glideMs) && c.time.glideMs >= 0 && c.time.glideMs <= 1600))
        throw Error('time');
    if (!(c.view.minFov > 0 && c.view.minFov <= c.view.fov && c.view.fov <= c.view.maxFov && c.view.maxFov < 180))
        throw Error('view.fov');
    // Older Android installations serve the saved TOML instead of the packaged one.
    if (window.Xunxing && !c.guide?.readingStyle) {
        try {
            const bundled = parse(await (await fetch('xunxing.config.toml?bundled')).text());
            if (bundled.interface?.reading && bundled.guide?.readingStyle) {
                const ui = c.interface ?? (c.interface = {});
                const guide = c.guide ?? (c.guide = {});
                const palettes = ui.reading ?? (ui.reading = {});
                for (const [theme, defaults] of Object.entries(bundled.interface.reading)) {
                    palettes[theme] = { ...defaults, ...palettes[theme] };
                }
                guide.readingColors = bundled.guide.readingColors;
                guide.readingStyle = bundled.guide.readingStyle;
            }
        }
        catch { /* Theme variables remain available without a palette. */ }
    }
    return c;
}
export function rangeInput(input, r, saved) {
    input.min = String(r.min);
    input.max = String(r.max);
    input.step = String(r.step);
    const value = saved === null ? r.value : Number(saved);
    input.value = String(Number.isFinite(value) ? clamp(value, r.min, r.max) : r.value);
    return Number(input.value);
}
export function applyLayout(c, activate) {
    var _a, _b, _c, _d;
    const ids = { aiChat: 'ai-chat', speed: 'speed', search: 'search', weather: 'weather', calendar: 'calendar', starVerse: 'verse-control', time: 'time-toggle', location: 'place', follow: 'follow', music: 'music-control',
        constellations: 'constellations', ecliptic: 'ecliptic', terrain: 'terrain-row', coordinates: 'coordinates', target: 'target' };
    if (!c.features.constellations && [...c.layout.top, ...c.layout.bottom, ...c.layout.readout, ...(c.layout.floating ?? []).map(item => item.id)].some(id => id === 'lines' || id === 'art')) {
        c.features.constellations = { enabled: true };
        (_a = c.features).centerArt ?? (_a.centerArt = { enabled: true, initial: false });
        (_b = c.features).boundaries ?? (_b.boundaries = { enabled: true, initial: false });
        const migrate = (id) => id === 'lines' || id === 'art' ? 'constellations' : id;
        for (const slot of ['top', 'bottom', 'readout'])
            c.layout[slot] = Array.from(new Set(c.layout[slot].map(migrate)));
        for (const item of c.layout.floating ?? [])
            item.id = migrate(item.id);
    }
    if (c.features.ground && !c.features.terrain && c.layout.bottom.includes('constellations') && !c.layout.bottom.includes('terrain')) {
        c.features.terrain = { enabled: true };
        c.layout.bottom.push('terrain');
    }
    if (c.features.constellations && c.features.constellationNames === undefined)
        c.features.constellationNames = { enabled: true, initial: true };
    if (c.features.constellationNames?.enabled)
        (_c = c.features).centerNames ?? (_c.centerNames = { enabled: true, initial: false });
    if (c.features.boundaries?.enabled)
        (_d = c.features).centerBoundaries ?? (_d.centerBoundaries = { enabled: true, initial: false });
    const inMenu = (id) => id !== 'brightness' && id !== 'magnitude';
    for (const slot of ['top', 'bottom', 'readout'])
        c.layout[slot] = c.layout[slot].filter(inMenu);
    if (c.layout.floating)
        c.layout.floating = c.layout.floating.filter(item => inMenu(item.id));
    const controls = new Map();
    for (const [key, id] of Object.entries(ids)) {
        const node = document.getElementById(id);
        node.hidden = true;
        if (key === 'aiChat' && (!c.features.skyTools?.enabled || !window.Xunxing?.supportsChat?.()))
            continue;
        if (c.features[key]?.enabled && (key !== 'terrain' || c.features.ground?.enabled))
            controls.set(key, node);
    }
    for (const [key, preset] of Object.entries(c.presets)) {
        if (key in ids || typeof preset.label !== 'string')
            throw Error('presets.' + key);
        const button = document.createElement('button');
        button.textContent = preset.label;
        button.onclick = () => activate(preset);
        controls.set(key, button);
    }
    const used = new Set();
    for (const id of ['speed', 'follow']) {
        const icon = c.layout.icons?.[id];
        const button = controls.get(id);
        if (!icon || !button)
            continue;
        used.add(id);
        document.querySelector('main').append(button);
        button.classList.add('shortcut');
        button.hidden = icon.visible === false;
        button.title = button.textContent;
        button.setAttribute('aria-label', button.title);
        if (id === 'follow' && !button.hidden)
            document.getElementById('view-mode').hidden = true;
    }
    // Keep the saved menu layout intact so hiding the shortcut restores the time control.
    const speed = controls.get('speed');
    if (speed?.classList.contains('shortcut') && !speed.hidden && controls.has('time') && c.layout.top.includes('time')) {
        used.add('time');
        const panel = document.getElementById('time-panel');
        document.getElementById('speed-settings').before(panel);
        panel.hidden = false;
        document.getElementById('live').hidden = true;
    }
    for (const slot of ['top', 'readout', 'bottom']) {
        const host = document.getElementById('slot-' + slot);
        for (const key of c.layout[slot]) {
            const node = controls.get(key);
            if (node && !used.has(key)) {
                host.append(node);
                node.hidden = false;
                used.add(key);
            }
        }
        if (slot === 'top')
            host.append(document.getElementById('dock-settings'));
        if (slot === 'bottom')
            host.append(document.getElementById('appearance-settings'));
    }
    for (const item of c.layout.floating ?? []) {
        const node = controls.get(item.id);
        if (!node || used.has(item.id))
            continue;
        const holder = document.createElement('div');
        holder.className = 'positioned-control';
        holder.style.left = clamp(item.xPercent, 0, 100) + '%';
        holder.style.top = clamp(item.yPercent, 0, 100) + '%';
        holder.style.transform = 'translate(' + (-clamp(item.xPercent, 0, 100)) + '%,' + (-clamp(item.yPercent, 0, 100)) + '%)';
        holder.append(node);
        document.getElementById('slot-floating').append(holder);
        node.hidden = false;
        used.add(item.id);
    }
    const timeButton = document.getElementById('time-toggle');
    if (!timeButton.hidden && timeButton.closest('.corner'))
        timeButton.after(document.getElementById('time-panel'));
    for (const menu of Array.from(document.querySelectorAll('.corner'))) {
        const icon = menu.id === 'tools-menu' ? 'tools' : 'graphics';
        menu.hidden = c.layout.icons?.[icon]?.visible === false || !menu.querySelector('.menu-frame > :not([hidden]):not(#panel):not(#time-panel)');
    }
}
