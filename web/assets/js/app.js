import { diagnostics } from './diagnostics.js';
import { percent, tuningSlider } from './developer.js';
import { setupChat } from './chat.js';
import { customSettings } from './phone-ai.js';
import { sitePicker } from './site-picker.js';
import { skyActions } from './sky-actions.js';
import { discoveries, discoveryPanel, marker, customId, discover } from './discovery.js';
import { starLens } from './star-model.js';
import { warmStarSurface } from './star-surface.js';
import { starCards } from './star-cards.js';
import { starLabelBox, traditionalNames } from './star-names.js';
import { centerGrowth, pointGrowth, starFade, zoomLimit, zoomStars } from './zoom-stars.js';
import { skyController } from './sky-tools.js';
import { skyTour } from './tour.js';
import { deepSkyLayer } from './deep-sky-layer.js';
import { deepSkyCatalog, drawDeepSky } from './deep-sky.js';
import { objectDetails } from './details.js';
import { musicPicker } from './music.js';
import { drawEcliptic } from './ecliptic.js';
import { zodiacalLight } from './zodiacal-light.js';
import { galaxyLayer, loadGalaxy } from "./galaxy.js";
import { starVerse } from './star-verse.js';
import { calendar } from './calendar.js';
import { weatherTool } from './weather.js';
import { constellationMap } from './boundaries.js';
import { importPreferences } from './preferences.js';
import { configureMenuIcons } from './menu-drag.js';
import { parse, stringify } from './vendor/smol-toml/index.js';
import { applyLayout, defaultAccent, loadConfig, rangeInput } from './config.js';
import { starStyle, starColor, starVisibility, starSpikes } from './star-style.js';
import { drawStarLines, lineReveal } from './line-reveal.js';
import { transitions } from './fade.js';
import { loadPlates } from './plates.js';
import { artLayer } from './art.js';
import { isTerrain, loadTerrain, motionResolution } from './terrain.js';
import { landscape } from './landscape.js';
import { fieldRadius, horizonShadow, shadowColor } from './horizon.js';
import { skyPalette } from './sky-palette.js';
import { speedPicker } from './speed.js';
import { observationClock } from './clock.js';
import { clamp, focalLength, localFrame, rad, rayAngle, screenProject, searchTargets, validSite, wrap } from './sky.js';
import { loadEngine, solarNames } from './engine.js';
import { discRadius, drawDisc, moonLight } from './discs.js';
import { drawPlanet, planetRadius } from './planet-model.js';
import { planetAppearance, solarDirections } from './solar.js';
import { language } from './i18n.js';
const el = (id) => document.getElementById(id);
const sky = el('sky'), overlay = el('overlay');
const pen = overlay.getContext('2d');
const field = (id) => el(id);
const report = (text) => el('status').textContent = text;
async function start() {
    var _a, _b, _c;
    const config = await loadConfig();
    const enabled = (id) => config.features[id]?.enabled === true;
    const ground = config.features.ground;
    if (ground && !Number.isFinite(ground.fadeDegrees))
        ground.fadeDegrees = 40;
    if (ground && !isTerrain(ground.terrain))
        ground.terrain = 'cabin';
    const dust = config.features.milkyWay?.dustContrast;
    let dustContrast = Number.isFinite(dust) ? clamp(dust, 0, 1) : .8;
    const zodiac = config.features.atmosphere?.zodiacalLight;
    const zodiacGain = Number.isFinite(zodiac) ? clamp(zodiac, 0, 1) : .7;
    const zodiacal = enabled('atmosphere') && zodiacGain ? zodiacalLight() : undefined;
    async function environmentFor(name) {
        const mapReady = enabled('milkyWay') ? loadGalaxy(dustContrast).catch(error => { console.warn(error); return null; }) : null;
        // Let the panorama decode alongside the Milky Way. If WebGL fails
        // first we still need the bitmap for the Canvas renderer.
        const needsRenderer = name !== null || !!(await mapReady);
        const terrainReady = needsRenderer ? loadTerrain(name, mapReady).catch(error => { console.warn(error); return null; }) : null;
        const map = await mapReady;
        try {
            const drawGround = await terrainReady;
            const fallbackGalaxy = !drawGround && map ? galaxyLayer(map) : null;
            return { drawGround, fallbackGalaxy, galaxy: !!map };
        }
        finally {
            // The GPU or the fallback sampler owns its copy after upload.
            map?.close();
        }
    }
    const intensity = config.features.milkyWay?.intensity;
    const galaxyGain = Number.isFinite(intensity) ? clamp(intensity, 0, 1) : .56;
    const initial = (id) => enabled(id) && config.features[id].initial === true;
    const bridge = window.Xunxing;
    bridge?.configure(JSON.stringify(config.native));
    let migrating = config.version === 1 || (!bridge && !localStorage.getItem('xunxing.config.toml') && !!localStorage.getItem('xunxing.state.toml'));
    if (migrating && config.rememberPreferences) {
        const legacy = bridge ? bridge.readState() : localStorage.getItem('xunxing.state.toml');
        if (legacy) {
            const saved = parse(legacy);
            delete saved.fov;
            importPreferences(config, saved);
        }
    }
    config.version = 2;
    const state = config.state ?? (config.state = {});
    delete state.offsetMinutes;
    delete state['limit-panel'];
    const root = document.documentElement.style;
    const ui = config.interface ?? (config.interface = {});
    const styles = Array.from(document.querySelectorAll('#interface-style input'));
    const natural = field('sky-natural'), tint = field('sky-tint'), red = field('night');
    let redLight = initial('night');
    const followTerrain = el('follow-terrain');
    ui.followTerrain ?? (ui.followTerrain = true);
    ui.terrainByStyle ?? (ui.terrainByStyle = { mist: 'yangtze', prince: 'sahara', kitty: 'sakura' });
    if (!config.guide?.mistTerrain) {
        if (ui.terrainByStyle.mist === undefined)
            ui.terrainByStyle.mist = 'yangtze';
        (config.guide ?? (config.guide = {})).mistTerrain = '浮光默认搭配长江暮色。可在 interface.terrainByStyle 修改 mist 对应的地景，删除该行可取消搭配。';
    }
    // Upgrade the original Prince-only table once. Keep explicit mappings and opt-outs.
    if (!config.guide?.sakuraTown) {
        (_a = ui.terrainByStyle).kitty ?? (_a.kitty = 'sakura');
        (config.guide ?? (config.guide = {})).sakuraTown = 'Kitty 默认搭配樱花小镇。可在 interface.terrainByStyle 修改 kitty 对应的地景，删除该行可取消搭配。';
    }
    function mappedTerrain() {
        const name = ui.terrainByStyle?.[ui.style];
        return enabled('ground') && enabled('terrain') && isTerrain(name) ? name : undefined;
    }
    // Keep the manual selection in the config while a theme temporarily overrides it.
    const desiredTerrain = () => ui.followTerrain && mappedTerrain() || ground?.terrain;
    ui.skyTint ?? (ui.skyTint = true);
    function showColors() {
        red.parentElement.hidden = !enabled('night');
        const selected = redLight ? red : ui.skyTint ? tint : natural;
        selected.checked = true;
    }
    let chat;
    const chatPersona = () => ui.assistantByStyle?.[ui.style] ?? (ui.style === 'prince' ? 'fox' : ui.style === 'kitty' ? 'cat' : 'fomalhaut');
    function applyStyle(choice) {
        choice.checked = true;
        document.documentElement.dataset.ui = ui.style = choice.value;
        chat?.setPersona(chatPersona());
        const palette = ui.reading?.[choice.value];
        for (const role of ['verse', 'translation', 'credit', 'heading', 'question', 'highlight', 'quote', 'page', 'text']) {
            const value = palette?.[role];
            if (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value))
                root.setProperty('--reading-' + role, value);
            else
                root.removeProperty('--reading-' + role);
        }
        for (const role of ['titleFont', 'bodyFont']) {
            const family = palette?.[role];
            const property = role === 'titleFont' ? '--literary' : '--reading-body';
            if (family === 'wenkai' || family === 'sans' || family === 'serif')
                root.setProperty(property, 'var(--' + family + ')');
            else
                root.removeProperty(property);
        }
        showColors();
        followTerrain.hidden = !mappedTerrain();
        followTerrain.setAttribute('aria-pressed', String(ui.followTerrain));
    }
    applyStyle(styles.find(choice => choice.value === ui.style) ?? styles[0]);
    let activeTerrain = desiredTerrain();
    const environmentReady = environmentFor(ground?.enabled ? activeTerrain : null).then(result => {
        if (result.drawGround || !ground?.enabled || activeTerrain === ground.terrain)
            return result;
        activeTerrain = ground.terrain;
        ui.followTerrain = false;
        followTerrain.setAttribute('aria-pressed', 'false');
        report(msg.terrainError);
        return environmentFor(activeTerrain);
    });
    ui.accent ?? (ui.accent = defaultAccent);
    ui.keyboardGapPx ?? (ui.keyboardGapPx = 12);
    if (/^#[a-f0-9]{6}$/i.test(ui.accent))
        root.setProperty('--accent', ui.accent);
    root.setProperty('--keyboard-gap', clamp(ui.keyboardGapPx, 0, 40) + 'px');
    const { toolsXPercent, toolsYPercent } = config.layout;
    if (typeof toolsXPercent === 'number' && Number.isFinite(toolsXPercent))
        root.setProperty('--tools-left', `calc(env(safe-area-inset-left) + (100vw - env(safe-area-inset-left) - env(safe-area-inset-right)) * ${clamp(toolsXPercent, 0, 100) / 100})`);
    if (typeof toolsYPercent === 'number' && Number.isFinite(toolsYPercent)) {
        root.setProperty('--tools-top', `calc(env(safe-area-inset-top) + (100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom)) * ${clamp(toolsYPercent, 0, 100) / 100})`);
        root.setProperty('--tools-bottom', 'auto');
    }
    const inset = config.layout.edgeInsetPx;
    root.setProperty('--edge-inset', clamp(typeof inset === 'number' && Number.isFinite(inset) ? inset : 28, 0, 64) + 'px');
    root.setProperty('--glass-opacity', String(clamp(config.glassOpacity, 0, 1)));
    root.setProperty('--glass-blur', clamp(config.glassBlurPx, 0, 40) + 'px');
    root.setProperty('--art-opacity', String(clamp(config.artOpacity, 0, 1)));
    const locale = language(config.language === 'auto' ? (window.Xunxing?.languages?.().split(',') ?? navigator.languages) : [config.language]);
    const msg = locale.messages;
    document.documentElement.lang = locale.tag;
    document.title = msg.appName;
    const verse = (_b = config.features).starVerse ?? (_b.starVerse = { enabled: true, verses: [] });
    if (!verse.styles && !verse.style && !config.layout.top.includes('starVerse') && !config.layout.bottom.includes('starVerse') &&
        !config.layout.readout.includes('starVerse') && !config.layout.floating?.some(item => item.id === 'starVerse'))
        config.layout.top.push('starVerse');
    // Decode the environment while independent catalogues and the opening
    // verse load. Plate registration only depends on the star catalogue.
    const labelFamily = getComputedStyle(document.documentElement).getPropertyValue('--sans').trim() || 'sans-serif';
    const names = config.features.constellationNames;
    const face = names?.font === 'sans' || names?.font === 'serif' ? names.font : 'wenkai';
    const nameFamily = getComputedStyle(document.documentElement).getPropertyValue('--' + face).trim() || labelFamily;
    const nameColor = names?.color && /^#[a-f0-9]{6}$/i.test(names.color) ? names.color : '#c6e2e1';
    const labelsReady = Promise.all([
        document.fonts.load('500 14px ' + labelFamily, '北落师门A'),
        (enabled('centerNames') || enabled('constellationNames')) && document.fonts.load('16px ' + nameFamily, '猎户座A')
    ]).catch(() => []);
    const extraImportant = config.features.starNames?.extraImportant;
    const importantStars = new Set(Array.isArray(extraImportant) ? extraImportant : ['HIP 14576']);
    const starsReady = fetch('catalog.json').then(r => r.json()).then((catalog) => {
        // Capture the hand-picked names before the traditional index adds thousands more.
        for (const star of catalog.stars)
            if (star[4])
                importantStars.add(star[0]);
        return catalog;
    });
    const [catalog, regions, figures, initialPlates, environment, namedFaint] = await Promise.all([
        starsReady, constellationMap(locale.tag, nameFamily, nameColor), fetch('art.json').then(r => r.json()),
        starsReady.then(c => loadPlates(el('plates'), c, enabled('art') ? config.theme.entries[config.theme.active].manifest : null, () => { dirty = true; })),
        environmentReady, starsReady.then(c => traditionalNames(c.stars, config.features.starNames?.catalog ?? 'sky/chinese.json')),
        starVerse(verse, locale.tag, state, msg), labelsReady
    ]);
    for (const node of Array.from(document.querySelectorAll('[data-text]'))) {
        node.textContent = msg[node.dataset.text];
    }
    sky.setAttribute('aria-label', msg.sky);
    field('query').placeholder = msg.placeholder;
    field('query').setAttribute('aria-label', msg.search);
    const dimmer = field('brightness');
    rangeInput(dimmer, config.brightness, null);
    let plates = initialPlates;
    let drawArt = artLayer(figures.filter(f => !plates.ids.has(f.id)));
    const constellationStars = new Set();
    for (const [a, b] of catalog.lines) {
        constellationStars.add('HIP ' + a);
        constellationStars.add('HIP ' + b);
    }
    const engine = config.engine === 'stellarium' ? await loadEngine(sky, catalog, constellationStars, enabled('atmosphere')) : null;
    // The optional WebGL engine owns its canvas; use the calibrated Canvas sky
    // for simulated lighting, retaining the engine's observer and ephemerides.
    const skyField = engine ? document.createElement('canvas') : sky;
    if (engine) {
        sky.before(skyField);
        skyField.style.pointerEvents = 'none';
    }
    const background = skyField.getContext('2d', { alpha: false });
    const planets = engine?.planets ?? solarNames.map(([id, cn]) => [id, 0, 0, 0, cn, id]);
    const moon = planets.find(s => s[0] === 'Moon');
    if (moon)
        moon[7] = [...moon[7] ?? [], '月亮'];
    const objects = [...planets, ...catalog.stars];
    const contrast = clamp(config.magnitude.contrast ?? 1.4, .5, 2);
    config.magnitude.contrast = contrast;
    const softStars = enabled('starLight');
    const spikes = config.features.starLight?.spikes;
    const spikeGain = Number.isFinite(spikes) ? clamp(spikes, 0, 1) : 1;
    const rays = softStars && spikeGain ? starSpikes() : null;
    const options = config.features.constellations;
    const emphasis = clamp(options?.starEmphasis ?? 0, 0, 1);
    const lineOpacity = clamp(options?.lineOpacity ?? .32, 0, 1);
    const lineFade = options?.lineFadePx;
    const lineFadePx = Number.isFinite(lineFade) ? clamp(lineFade, 0, 32) : 12;
    const artGroups = new Map();
    for (const [id, [start, count]] of Object.entries(catalog.groups)) {
        for (const hip of new Set(catalog.lines.slice(start, start + count).flat())) {
            const key = 'HIP ' + hip;
            const groups = artGroups.get(key) ?? [];
            groups.push(id);
            artGroups.set(key, groups);
        }
    }
    let site = { lat: 0, lon: 0 }, view = { az: wrap(config.view.azimuth), alt: clamp(config.view.altitude, -90, 90) }, fov = clamp(config.view.fov, config.view.minFov, config.view.maxFov);
    let selected, following = false, centerLines = initial('centerLines'), lines = initial('lines') && !centerLines, dirty = true, lastTime = 0;
    let { drawGround, fallbackGalaxy, galaxy } = environment;
    let lastShadow, lastContour = 0;
    const maxTransparency = Number.isFinite(ground?.maxTransparency) ? clamp(ground.maxTransparency, 0, 0.8) : 0.8;
    if (ground)
        ground.maxTransparency = maxTransparency;
    const fadeDegrees = clamp(ground?.fadeDegrees ?? 40, 0, 90);
    const groundFade = transitions(450);
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let landscapeTime = 0, landscapeVisible = false;
    let aimingAtTarget = false;
    const stereographic = ((_c = config.view).projection ?? (_c.projection = 'fixed')) === 'fixed';
    const shadow = horizonShadow(stereographic);
    let skyLight = clamp(Number(dimmer.value) / 100, 0, 1);
    dimmer.oninput = () => {
        skyLight = clamp(Number(dimmer.value) / 100, 0, 1);
        dirty = true;
    };
    const clock = observationClock(locale.tag, config.time, () => { lastTime = 0; dirty = true; }, enabled('speed') ? config.features.speed.swipePxPerMs : 0);
    const magnitude = field('magnitude');
    let limit = rangeInput(magnitude, config.magnitude, null);
    const zoomOptions = config.features.zoomStars;
    const growthStep = clamp(zoomOptions?.pointGrowth ?? 0, 0, 1.5);
    const centerStep = clamp(zoomOptions?.centerGrowth ?? 0, 0, 1.5);
    const setting = (v, fallback, min, max) => Number.isFinite(v) ? clamp(v, min, max) : fallback;
    let pointScale = setting(config.magnitude.pointScale, 1, .5, 2);
    let magnitudeRate = setting(zoomOptions?.magnitudesPerDoubling, 1.55, 1, 3);
    const startFov = enabled('zoomStars') ? clamp(zoomOptions.startFov ?? 56, 1, 180) : 0;
    const faint = startFov && zoomOptions.file ? zoomStars(zoomOptions.file, () => { dirty = true; }) : null;
    el('developer-diagnostics').hidden = !enabled('diagnostics');
    const recordFrame = enabled('diagnostics') ? diagnostics(msg, catalog.stars.length, faint) : null;
    const findGaia = enabled('search') && zoomOptions?.searchById !== false ? faint?.find : undefined;
    const currentLimit = () => startFov ? zoomLimit(limit, fov, startFov, magnitudeRate) : limit;
    const bucket = (depth) => depth === limit ? limit : Math.min(6, Math.ceil(depth * 4) / 4);
    let plotLimit = limit;
    for (const input of [dimmer, magnitude]) {
        const fill = () => {
            input.style.setProperty('--fill', (input.valueAsNumber - Number(input.min)) * 100 / (Number(input.max) - Number(input.min)) + '%');
            if (input === dimmer)
                el('brightness-value').textContent = input.value + '%';
        };
        input.addEventListener('input', fill);
        fill();
    }
    const skySettings = el('sky-settings'), starCount = el('visible-star-count');
    el('dimmer').hidden = !enabled('brightness');
    el('star-filter').hidden = !enabled('magnitude');
    const canSetZoom = enabled('zoom') && config.view.minFov < config.view.maxFov;
    el('default-zoom-setting').hidden = !canSetZoom;
    tuningSlider('star-size', enabled('magnitude'), pointScale, .5, 2, .05, percent, n => {
        config.magnitude.pointScale = pointScale = n;
        dirty = true;
    }, flushState);
    tuningSlider('faint-rate', !!startFov, magnitudeRate, 1, 3, .05, n => n.toFixed(2), n => {
        zoomOptions.magnitudesPerDoubling = magnitudeRate = n;
        dirty = true;
    }, flushState);
    const mapStatus = el('galaxy-update');
    let mapRevision = 0;
    tuningSlider('galaxy-contrast', enabled('milkyWay'), dustContrast, 0, 1, .01, percent, n => {
        config.features.milkyWay.dustContrast = dustContrast = n;
    }, async () => {
        flushState();
        // Rebuild only on release. Discard late decodes and keep the last usable texture.
        const revision = ++mapRevision;
        mapStatus.hidden = false;
        mapStatus.textContent = msg.mapUpdating;
        try {
            const map = await loadGalaxy(dustContrast);
            try {
                if (revision !== mapRevision)
                    return;
                if (drawGround)
                    drawGround.changeGalaxy(map);
                else
                    fallbackGalaxy = galaxyLayer(map);
                galaxy = true;
                dirty = true;
                mapStatus.hidden = true;
            }
            finally {
                map.close();
            }
        }
        catch (error) {
            if (revision === mapRevision)
                mapStatus.textContent = msg.mapFailed;
            console.warn(error);
        }
    });
    el('developer-display').hidden = !canSetZoom && !enabled('brightness') && !enabled('magnitude') && !startFov && !enabled('milkyWay');
    let entryFov = fov;
    el('developer-display').addEventListener('click', () => { entryFov = fov; dirty = true; });
    if (canSetZoom) {
        const slider = field('default-zoom'), output = el('default-zoom-value');
        const { minFov, maxFov } = config.view;
        // Right means more zoom. Store the underlying angle, including precise pinch values.
        slider.min = String(-maxFov);
        slider.max = String(-minFov);
        const span = (degrees) => stereographic ? degrees : Math.tan(degrees * rad / 2);
        function showZoom() {
            const degrees = config.view.fov;
            slider.value = String(-degrees);
            slider.style.setProperty('--fill', (maxFov - degrees) * 100 / (maxFov - minFov) + '%');
            output.textContent = Number((span(64) / span(degrees)).toFixed(2)) + '× · ' + Number(degrees.toFixed(3)) + '°';
            slider.setAttribute('aria-valuetext', output.textContent);
        }
        function applyZoom(degrees) {
            config.view.fov = clamp(degrees, minFov, maxFov);
            setZoom(config.view.fov);
            showZoom();
        }
        slider.oninput = () => {
            const degrees = -slider.valueAsNumber;
            applyZoom(degrees === maxFov || degrees === minFov ? degrees : Number(degrees.toFixed(degrees < 1 ? 3 : 1)));
        };
        slider.onchange = flushState;
        el('use-current-zoom').onclick = () => { applyZoom(entryFov); flushState(); };
        el('reset-zoom').hidden = minFov > 64 || maxFov < 64;
        el('reset-zoom').onclick = () => { applyZoom(64); flushState(); };
        showZoom();
    }
    for (const input of [dimmer, magnitude])
        input.onchange = flushState;
    const title = locale.name;
    const centerRadius = clamp(config.features.starNames?.centerRadius ?? .2, 0, .5);
    let targetName = el('target-name');
    let trackingTarget = false;
    function setTargetTracking(tracking) {
        trackingTarget = tracking;
        if (!selected)
            return;
        const name = title(selected);
        targetName.textContent = name;
        if (!(targetName instanceof HTMLButtonElement))
            return;
        targetName.title = (tracking ? msg.stopTracking : msg.trackTarget).replace('{name}', name);
        targetName.setAttribute('aria-label', targetName.title);
        targetName.setAttribute('aria-pressed', String(tracking));
    }
    let lineStars = lines || centerLines;
    let focusedStars;
    const guideStars = new Set();
    let tour;
    const highlighted = (s) => guideStars.has(s[0]) || tour?.highlights.has(s[0]);
    const included = (s, threshold) => highlighted(s) || s[3] <= threshold ||
        aimingAtTarget && selected === s && planetIds.has(s[0]);
    const lineAnchor = (s) => lineStars && (focusedStars ?? constellationStars).has(s[0]);
    const visible = (s) => included(s, currentLimit());
    // Catalogued stars are fixed in J2000. Cache only those needed at the
    // current magnitude limit and rotate their unit vectors in one basis.
    function prepare(star) {
        if (planets.includes(star))
            return { star };
        const a = star[1] * rad, d = star[2] * rad, c = Math.cos(d);
        return { star, x: c * Math.cos(a), y: c * Math.sin(a), z: Math.sin(d), style: starStyle(star[3], contrast, 0, softStars) };
    }
    const prepared = new Map();
    let plotted = [];
    const onScreen = [];
    const planetIds = new Set(planets.map(p => p[0]));
    const angularRadii = new Map();
    let appearanceMinute;
    const layer = (id) => id === 'Moon' ? 3 : id === 'Sun' ? 2 : planetIds.has(id) ? 1 : 0;
    function updateVisibility() {
        // Paint the opaque discs over the star field, with the Moon nearest.
        // Rebuild only at quarter-magnitude boundaries, not every pinch frame.
        plotLimit = bucket(currentLimit());
        // Moving planets may cross the limit between catalogue updates, even beyond magnitude 6.
        plotted = objects.filter(s => planetIds.has(s[0]) || included(s, plotLimit) || lineAnchor(s)).sort((a, b) => layer(a[0]) - layer(b[0])).map(star => {
            let item = prepared.get(star);
            if (!item) {
                item = prepare(star);
                prepared.set(star, item);
            }
            return item;
        });
        engine?.limitMagnitude(plotLimit);
        dirty = true;
    }
    let motion;
    const lens = starLens();
    let zoomTarget, zoomTime = 0, holdField = false;
    function stopMotion() {
        zoomTarget = undefined;
        holdField = false;
        lens.reset();
        motion = undefined;
        if (aimingAtTarget) {
            aimingAtTarget = false;
            dirty = true;
        }
        if (trackingTarget)
            setTargetTracking(false);
    }
    function centerOn(star, tracking = false) {
        zoomTarget = undefined;
        holdField = false;
        lens.reset();
        if (following)
            track(false);
        aimingAtTarget = true;
        setTargetTracking(tracking);
        motion = { from: { ...view }, start: performance.now(), target: star[0] };
        lastTime = 0;
    }
    if (enabled('target') && config.features.target.trackOnTap) {
        const button = document.createElement('button');
        button.id = targetName.id;
        button.type = 'button';
        button.dataset.tracking = msg.tracking;
        button.onclick = () => {
            if (trackingTarget)
                stopMotion();
            else if (selected)
                centerOn(selected, true);
        };
        targetName.replaceWith(button);
        targetName = button;
    }
    updateVisibility();
    magnitude.oninput = () => {
        limit = Number(magnitude.value);
        updateVisibility();
    };
    const directions = new Map();
    const searchEditor = el('search-editor');
    const locationEditor = el('panel');
    let keyboardTop = 0;
    window.addEventListener('keyboardTop', event => {
        keyboardTop = event.detail / devicePixelRatio;
        fitEditor();
    });
    function fitEditor() {
        const viewport = window.visualViewport;
        const height = viewport?.height ?? innerHeight;
        root.setProperty('--editor-height', Math.min(height, keyboardTop || height) + 'px');
        const bottom = (viewport?.offsetTop ?? 0) + Math.min(height, keyboardTop || height);
        root.setProperty('--editor-bottom', Math.max(0, innerHeight - bottom) + 'px');
        const active = document.activeElement;
        if (active instanceof HTMLInputElement && active.closest('.editor, #custom-ai-editor'))
            active.scrollIntoView({ block: 'nearest' });
    }
    window.visualViewport?.addEventListener('resize', fitEditor);
    window.visualViewport?.addEventListener('scroll', fitEditor);
    function bindEditor(button, dialog, input, prepare) {
        const trigger = el(button);
        trigger.onclick = () => {
            const menu = trigger.closest('details');
            if (menu)
                menu.open = false;
            fitEditor();
            prepare?.();
            dialog.showModal();
            if (input)
                el(input).focus();
        };
        dialog.querySelector('button').onclick = () => dialog.close();
        dialog.onclick = event => {
            if (event.target !== dialog)
                return;
            const rect = dialog.getBoundingClientRect();
            if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)
                dialog.close();
        };
    }
    const picker = speedPicker(clock, msg);
    const speedDialog = el('speed-editor');
    bindEditor('search', searchEditor, 'query', () => {
        if (tour || deepSky)
            void updateSearchResults();
    });
    const chatAvailable = enabled('aiChat') && enabled('skyTools') && bridge?.supportsChat?.();
    if (chatAvailable) {
        bindEditor('ai-chat', el('chat-editor'));
        const options = config.features.aiChat;
        chat = setupChat(msg, options.historyTurns, title => tour?.byTitle(title), options.sendSuggestion, options.prompts, options.allowCustom !== false, config.features.objectDetails?.history);
        chat.setPersona(chatPersona());
    }
    const settings = chat?.custom ?? customSettings(msg);
    let hasSite = false;
    const coordinateText = (axis) => hasSite ? site[axis].toFixed(4) : '';
    const location = sitePicker(locale.tag.startsWith('zh'), msg);
    bindEditor('place', locationEditor, 'city', () => location.prepare(hasSite ? site : null));
    // Keep the original fix for each coordinate the user left unchanged.
    const coordinateValue = (axis) => {
        const input = field(axis);
        return hasSite && input.value === coordinateText(axis) ? site[axis] : input.valueAsNumber;
    };
    const calendarDialog = el('calendar-panel');
    const agenda = enabled('calendar') ? calendar(locale.tag, () => hasSite ? site : null, calendarDialog) : null;
    if (agenda)
        bindEditor('calendar', calendarDialog, undefined, agenda.render);
    else
        window.Xunxing?.saveAlerts?.('', false);
    const setSite = (s) => {
        if (!validSite(s))
            return;
        site = s;
        hasSite = true;
        window.Xunxing?.setObserver(s.lat, s.lon);
        location.summary(s);
        agenda?.refresh();
        locationEditor.close();
        lastTime = 0;
        dirty = true;
    };
    const observer = config.observer;
    if (validSite(observer))
        setSite(observer);
    el('gps').hidden = !enabled('gps');
    el('location').onsubmit = e => { e.preventDefault(); setSite({ lat: coordinateValue('lat'), lon: coordinateValue('lon') }); };
    el('gps').onclick = () => { if (window.Xunxing)
        window.Xunxing.gps();
    else
        el('gpsStatus').textContent = msg.manual; };
    window.addEventListener('fix', e => { if (locationEditor.open)
        setSite(e.detail); });
    window.addEventListener('gpsStatus', e => el('gpsStatus').textContent = msg[e.detail.key] ?? msg.manual);
    const mode = el('view-mode');
    mode.disabled = !enabled('follow');
    const followOptions = config.features.follow;
    const followFov = setting(followOptions?.followFov, 48, config.view.minFov, config.view.maxFov);
    const followSunBelow = setting(followOptions?.sunBelow, 12, 0, 18);
    function nextNight(start) {
        const threshold = -followSunBelow;
        const sunAltitude = (ms) => solarDirections(site, ms, 'Sun').get('Sun')?.alt ?? 90;
        if (sunAltitude(start) <= threshold)
            return start;
        const step = 30 * 60000;
        const end = start + 48 * 3600000;
        let previous = start;
        for (let next = start + step; next <= end; next += step) {
            if (sunAltitude(next) > threshold) {
                previous = next;
                continue;
            }
            let lo = previous, hi = next;
            for (let i = 0; i < 14; i++) {
                const middle = (lo + hi) / 2;
                if (sunAltitude(middle) <= threshold)
                    hi = middle;
                else
                    lo = middle;
            }
            return hi;
        }
    }
    function prepareFollowView() {
        if (enabled('zoom') && fov > followFov)
            setZoom(followFov);
        if (!enabled('time') || !hasSite)
            return;
        const start = clock.now(), night = nextNight(start);
        if (night !== undefined && night > start + 60000)
            clock.setOffset((night - Date.now()) / 60000);
    }
    let previousPoseTime = 0, pose;
    const track = (enabled) => {
        if (enabled)
            tour?.exit();
        stopMotion();
        following = enabled && !!window.Xunxing;
        if (following)
            prepareFollowView();
        window.Xunxing?.follow(following);
        el('follow').setAttribute('aria-pressed', String(following));
        mode.textContent = following ? msg.follow : msg.freeView;
        mode.setAttribute('aria-pressed', String(following));
        previousPoseTime = 0;
        pose = undefined;
        dirty = true;
    };
    mode.onclick = el('follow').onclick = () => { track(!following); if (!window.Xunxing)
        report(msg.drag); };
    window.addEventListener('unavailable', () => { if (following) {
        track(false);
        report(msg.noSensor);
    } });
    window.addEventListener('pose', e => {
        if (!following)
            return;
        const p = e.detail;
        if (![p.az, p.alt, p.roll].every(Number.isFinite))
            return;
        if (!pose) {
            view = { az: p.az, alt: p.alt };
            previousPoseTime = performance.now();
            dirty = true;
        }
        pose = p;
        const status = p.lowAccuracy ? msg.calibrate : '';
        if (el('status').textContent !== status)
            report(status);
    });
    // Keep input sampling independent of display cadence. Interpolate across
    // the north seam between sensor packets, retaining the configured deadband.
    function followPose(now) {
        if (!pose)
            return;
        const elapsed = clamp(now - previousPoseTime, 0, 100);
        previousPoseTime = now;
        const gain = config.tracking.smoothingMs > 0 ? 1 - Math.exp(-elapsed / config.tracking.smoothingMs) : 1;
        const yaw = wrap(pose.az - view.az + 180) - 180, pitch = pose.alt - view.alt;
        if (Math.abs(yaw) > config.tracking.deadbandDegrees) {
            view.az = wrap(view.az + gain * yaw);
            dirty = true;
        }
        if (Math.abs(pitch) > config.tracking.deadbandDegrees) {
            view.alt += gain * pitch;
            dirty = true;
        }
    }
    function night(on) {
        document.body.classList.toggle('night', on);
        redLight = on;
        showColors();
        window.Xunxing?.setNightMode?.(on);
        dirty = true;
    }
    if (enabled('music')) {
        const dialog = el('music-picker');
        bindEditor('music-choose', dialog, 'music-title');
        void musicPicker(config.features.music, locale.tag.startsWith('zh'), msg.musicError, report);
    }
    night(redLight);
    applyLayout(config, p => {
        if ([p.azimuth, p.altitude].some(Number.isFinite))
            track(false);
        if (Number.isFinite(p.azimuth))
            view.az = wrap(p.azimuth);
        if (Number.isFinite(p.altitude))
            view.alt = clamp(p.altitude, -90, 90);
        if (Number.isFinite(p.fov)) {
            zoomTarget = undefined;
            fov = clamp(p.fov, config.view.minFov, config.view.maxFov);
        }
        if (enabled('time') && Number.isFinite(p.offsetMinutes))
            clock.setOffset(p.offsetMinutes);
        dirty = true;
    });
    if (enabled('weather'))
        weatherTool(locale.tag, config.features.weather, () => hasSite ? site : null);
    const terrainPicker = el('terrain-picker');
    const terrainChoices = Array.from(terrainPicker.querySelectorAll('[data-terrain]'));
    const terrainTrigger = el('terrain-control');
    const terrainStatus = el('terrain-status');
    function showTerrain(name) {
        el('terrain-name').textContent = msg[name];
        for (const item of terrainChoices)
            item.setAttribute('aria-pressed', String(item.dataset.terrain === name));
    }
    function syncTerrain() {
        const next = desiredTerrain();
        if (ground?.enabled && next && next !== activeTerrain)
            void setTerrain(next, false);
    }
    async function setTerrain(choice, manual = true) {
        if (terrainTrigger.disabled)
            return 'busy';
        const requested = desiredTerrain();
        const override = manual && !!mappedTerrain();
        terrainStatus.textContent = '';
        terrainTrigger.disabled = true;
        terrainPicker.setAttribute('aria-busy', 'true');
        for (const item of terrainChoices)
            item.disabled = true;
        try {
            if (drawGround) {
                if (choice !== activeTerrain)
                    await drawGround.changeTerrain(choice);
            }
            else {
                const retry = await environmentFor(choice);
                if (!retry.drawGround || galaxy && !retry.galaxy)
                    throw Error('Environment unavailable');
                ({ drawGround, fallbackGalaxy, galaxy } = retry);
            }
            activeTerrain = choice;
            if (manual) {
                ground.terrain = choice;
                if (override) {
                    ui.followTerrain = false;
                    followTerrain.setAttribute('aria-pressed', 'false');
                }
            }
            dirty = true;
            showTerrain(choice);
            flushState();
        }
        catch {
            if (!manual && requested === desiredTerrain() && mappedTerrain()) {
                ui.followTerrain = activeTerrain === mappedTerrain();
                followTerrain.setAttribute('aria-pressed', String(ui.followTerrain));
                flushState();
            }
            if (terrainPicker.open)
                terrainStatus.textContent = msg.terrainError;
            else
                report(msg.terrainError);
            return 'terrain_unavailable';
        }
        finally {
            terrainPicker.removeAttribute('aria-busy');
            terrainTrigger.disabled = false;
            for (const item of terrainChoices)
                item.disabled = false;
            // A second style may have been chosen during image.decode().
            if (desiredTerrain() !== requested)
                syncTerrain();
        }
    }
    if (ground?.enabled) {
        showTerrain(activeTerrain);
        bindEditor('terrain-control', terrainPicker, 'terrain-title', () => { terrainStatus.textContent = ''; });
        for (const item of terrainChoices)
            item.onclick = async () => {
                if (!await setTerrain(item.dataset.terrain)) {
                    actions.showGround(true);
                    terrainPicker.close();
                }
            };
    }
    let centerArt = initial('centerArt');
    let art = initial('art') && !centerArt;
    let centerNames = initial('centerNames');
    let constellationNames = initial('constellationNames') && !centerNames;
    let centerBoundaries = initial('centerBoundaries');
    let boundaries = initial('boundaries') && !centerBoundaries;
    function layerMode(label, allId, centerId, all, center, change) {
        const row = el(label).parentElement;
        row.hidden = !enabled(allId) && !enabled(centerId);
        for (const [id, text] of [[allId + 'Off', msg.layerOff], [centerId, msg.layerCenter], [allId, msg.layerAll]]) {
            if (id === centerId && !enabled(centerId) || id === allId && !enabled(allId))
                continue;
            const option = document.createElement('label');
            const radio = document.createElement('input');
            radio.type = 'radio';
            radio.name = allId;
            radio.id = id;
            radio.checked = id === (center ? centerId : all ? allId : allId + 'Off');
            radio.onchange = () => {
                change(id === allId, id === centerId);
                dirty = true;
            };
            const caption = document.createElement('span');
            caption.textContent = text;
            option.append(radio, caption);
            row.append(option);
        }
    }
    layerMode('names-label', 'constellationNames', 'centerNames', constellationNames, centerNames, (all, center) => { constellationNames = all; centerNames = center; });
    layerMode('lines-label', 'lines', 'centerLines', lines, centerLines, (all, center) => { lines = all; centerLines = center; });
    layerMode('art-label', 'art', 'centerArt', art, centerArt, (all, center) => { art = all; centerArt = center; });
    layerMode('boundaries-label', 'boundaries', 'centerBoundaries', boundaries, centerBoundaries, (all, center) => { boundaries = all; centerBoundaries = center; });
    // Layout may move either entry. Keep its submenu beside it in the same menu.
    for (const id of ['constellations', 'appearance-settings']) {
        const entry = el(id);
        const panel = el(entry.getAttribute('aria-controls'));
        const back = panel.querySelector('button');
        entry.after(panel);
        function show(open) {
            panel.hidden = !open;
            entry.setAttribute('aria-expanded', String(open));
            entry.parentElement.classList.toggle('show-layers', open);
            if (open)
                back.focus();
        }
        entry.onclick = () => show(true);
        back.onclick = () => { show(false); entry.focus(); };
        entry.closest('details')?.addEventListener('toggle', event => {
            if (!event.target.open)
                show(false);
        });
    }
    // Every constellation has a position, even when it has no encyclopedia entry.
    const patterns = regions.labels.map(({ id, point, cn, en }) => [id, point[0], point[1], 0, cn, en]);
    const deepSky = enabled('deepSky') ? deepSkyCatalog(patterns) : undefined;
    const deepField = config.features.deepSky?.startFov ?? 40;
    const targets = new Map([...patterns, ...objects, ...(deepSky?.targets ?? []), ...(faint ? namedFaint : [])].map(s => [s[0], s]));
    const explore = enabled('discovery') && enabled('search');
    if (explore)
        for (const d of discoveries)
            targets.set(d.id, marker(d.id, d.ra, d.dec));
    const showDiscovery = explore ? discoveryPanel(locale.tag.startsWith('zh'), () => {
        stopMotion();
        selected = undefined;
        targets.delete(customId);
        engine?.select('');
        targetName.textContent = '';
        targetName.removeAttribute('aria-label');
        targetName.removeAttribute('title');
        el('discovery').hidden = true;
        dirty = true;
    }) : null;
    const deepImages = deepSky && config.features.deepSky.showImages !== false
        ? deepSkyLayer(deepSky.targets, deepSky.entries, targets, () => { dirty = true; }, config.features.deepSky.wideTint) : undefined;
    const detailOptions = config.features.objectDetails;
    const cards = enabled('objectDetails') && detailOptions.basicStars !== false
        ? starCards(targets, s => {
            const id = regions.at(frameAt(s[1], s[2]), frameAt);
            return regions.labels.find(l => l.id === id)?.name ?? '';
        }, () => hasSite ? site : null, locale.tag.startsWith('zh'), detailOptions.parameters ?? 'sky/physics.bin') : undefined;
    const model = config.features.starModel;
    const lensEnabled = enabled('zoom') && enabled('starModel') && (model.maxDiameter ?? .42) > 0;
    const lensFov = model?.startFov ?? 8;
    if (lensEnabled)
        setTimeout(warmStarSurface, 0);
    const counter = document.createElement('output');
    counter.id = 'star-count';
    counter.hidden = true;
    const main = document.querySelector('main');
    main.append(counter);
    const details = enabled('objectDetails') && (detailOptions.catalog || cards || deepSky)
        ? await objectDetails(detailOptions, locale.tag.startsWith('zh'), id => title(targets.get(id)), id => {
            if (details?.current === id)
                centerOn(targets.get(id));
            else
                selectTarget(targets.get(id), true);
        }, guide => {
            guideStars.clear();
            for (const id of guide?.ids ?? [])
                guideStars.add(id);
            updateVisibility();
            if (!guide?.fitFov || !selected)
                return;
            // Average unit vectors, so groups crossing RA zero also centre correctly.
            let x = 0, y = 0, z = 0;
            for (const id of guide.ids) {
                const star = targets.get(id);
                if (!star)
                    return;
                const ra = star[1] * rad, dec = star[2] * rad;
                x += Math.cos(ra) * Math.cos(dec);
                y += Math.sin(ra) * Math.cos(dec);
                z += Math.sin(dec);
            }
            centerOn(selected);
            if (motion) {
                motion.guideCenter = [wrap(Math.atan2(y, x) / rad), Math.atan2(z, Math.hypot(x, y)) / rad];
                motion.fromFov = fov;
                motion.toFov = clamp(guide.fitFov, config.view.minFov, config.view.maxFov);
            }
        }, cards, deepSky?.entries).catch(error => { console.warn(error); return null; }) : null;
    for (const id of details?.storyIds ?? [])
        importantStars.add(id);
    let faintSelectable = false, opaqueGround = false;
    const hits = new Map();
    function selectTarget(s, open, withGuide = false, keepZoom = false) {
        if (open !== 'tour')
            tour?.exit();
        if (s[0] !== customId)
            targets.delete(customId);
        showDiscovery?.(s);
        // Reveal a faint search result without changing the user's magnitude slider.
        if (s[8] != null && enabled('zoom') && s[3] >= currentLimit()) {
            const needed = startFov / 2 ** ((s[3] + .35 - limit) / magnitudeRate);
            fov = clamp(needed, config.view.minFov, fov);
        }
        selected = s;
        if (keepZoom) {
            // Recentring starts a new camera motion and discards the lens.
            zoomTarget = undefined;
            holdField = true;
            setTargetTracking(trackingTarget);
            lastTime = 0;
        }
        else
            centerOn(s);
        if (s.deepSky && motion && open === true && enabled('zoom')) {
            motion.fromFov = fov;
            motion.toFov = clamp(s.deepSky.fitFov, config.view.minFov, config.view.maxFov);
        }
        engine?.select(s[0]);
        details?.show(open === true ? s[0] : '', withGuide);
        if (open === true && motion && layer(s[0]) >= 2 && enabled('zoom') && config.features.discModels?.enabled !== false) {
            const available = Math.min(sky.clientWidth, sky.clientHeight - (details?.inset ?? 0));
            if (available > 0) {
                const base = discRadius(s[0], 64, config.view.discScale);
                motion.fromFov = fov;
                motion.toFov = clamp(64 * (base / (available * .31)) ** 2, config.view.minFov, fov);
            }
        }
        dirty = true;
    }
    if (enabled('tour') && enabled('search')) {
        tour = await skyTour({ objects, name: title, zh: locale.tag.startsWith('zh'),
            allowBatch: config.features.tour.allowBatch !== false,
            winterFov: config.features.tour.winterFov,
            changed: () => { if (searchEditor.open)
                void updateSearchResults(); },
            focus: (star, field) => {
                cancelTap();
                // Carry an unfinished overview transition through a rapid Next tap.
                const toFov = field ?? motion?.toFov;
                selectTarget(star, 'tour');
                if (motion && toFov !== undefined && enabled('zoom')) {
                    motion.fromFov = fov;
                    motion.toFov = clamp(toFov, config.view.minFov, config.view.maxFov);
                }
                updateVisibility();
            }, leave: () => {
                stopMotion();
                updateVisibility();
            }
        });
    }
    let revision = 0, submitRevision = -1;
    searchEditor.addEventListener('close', () => { submitRevision = -1; });
    async function updateSearchResults() {
        const current = ++revision;
        const results = el('results');
        results.replaceChildren();
        const q = field('query').value;
        const found = searchTargets(targets, q, findGaia);
        if (!Array.isArray(found))
            results.textContent = '…';
        const matches = Array.isArray(found) ? found : await found;
        if (current !== revision || field('query').value !== q)
            return;
        results.replaceChildren();
        if (deepSky && !q.trim()) {
            const groups = document.createElement('div');
            groups.className = 'deep-sky-groups';
            for (const name of [msg.galaxies, msg.nebulae, msg.clusters]) {
                const button = document.createElement('button');
                button.textContent = name;
                button.onclick = () => {
                    field('query').value = name;
                    void updateSearchResults();
                };
                groups.append(button);
            }
            results.append(groups);
        }
        if (tour)
            for (const match of tour.find(q.trim())) {
                const b = document.createElement('button');
                b.className = 'tour-result';
                b.textContent = msg.tourName + ' · ' + match.title + ' (' + match.count + ')';
                b.onclick = () => {
                    if (tour.launch(match.route).tour) {
                        field('query').value = '';
                        results.replaceChildren();
                    }
                    else
                        results.textContent = msg.tourFailed;
                };
                results.append(b);
            }
        function result(s, label, withGuide = false) {
            const b = document.createElement('button');
            b.textContent = label;
            b.onclick = () => {
                selectTarget(s, withGuide || detailOptions?.openOnSearch !== false, withGuide);
                results.replaceChildren();
                field('query').value = '';
                field('query').blur();
                searchEditor.close();
            };
            results.append(b);
        }
        const term = q.trim().toLowerCase().replace(/\s/g, '');
        if (term.length >= 2 && detailOptions?.openOnSearch !== false)
            for (const guide of details?.guides ?? []) {
                const star = targets.get(guide.id);
                if (star && guide.names.some(n => n.toLowerCase().replace(/\s/g, '').includes(term)))
                    result(star, guide.label + ' · ' + title(star), true);
            }
        if (explore)
            for (const d of discover(q)) {
                const star = targets.get(d.id);
                if (!matches.includes(star))
                    matches.push(star);
            }
        for (const s of matches)
            result(s, title(s) + (s[0] !== title(s) && !title(s).startsWith(s[0] + ' ') ? ' · ' + s[0] : ''));
        if (q.trim() && !results.children.length)
            results.textContent = msg.noResults;
        if (submitRevision === current && searchEditor.open)
            results.querySelector('button')?.click();
    }
    field('query').oninput = updateSearchResults;
    field('query').onkeydown = event => {
        if (event.key === 'Enter' && !event.isComposing) {
            event.preventDefault();
            const first = el('results').querySelector('button');
            if (!field('query').value.trim())
                return;
            if (first)
                first.click();
            else
                submitRevision = revision;
        }
    };
    const pointers = new Map();
    const distance = () => { const [a, b] = [...pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    const pan = config.features.pan;
    const startPx = setting(pan?.startPx, 8, 0, 16);
    const jitterPx = setting(pan?.jitterPx, 1.5, 0, 4);
    const maxYawGain = setting(pan?.maxYawGain, 2, 1, 5);
    let tap;
    let pendingTap;
    function cancelTap() {
        if (pendingTap)
            window.clearTimeout(pendingTap.timer);
        pendingTap = undefined;
    }
    let anchor;
    let panning = false, panMoved = false;
    const resolutionFor = motionResolution(setting(ground?.motionScale, .65, .5, 1));
    let resolution = 1;
    let pinchGain = setting(config.features.zoom?.pinchGain, .5, .1, 1);
    let dragGain = setting(pan?.dragGain, 1, .25, 2);
    el('developer-gestures').hidden = !canSetZoom && !enabled('pan');
    tuningSlider('pinch-gain', canSetZoom, pinchGain, .1, 1, .025, n => percent(n / .5), n => {
        config.features.zoom.pinchGain = pinchGain = n;
    }, flushState);
    tuningSlider('drag-gain', enabled('pan'), dragGain, .25, 2, .05, percent, n => {
        pan.dragGain = dragGain = n;
    }, flushState);
    el('reset-gestures').onclick = () => {
        for (const [id, value] of [['pinch-gain', .5], ['drag-gain', 1]]) {
            const input = field(id);
            if (input.parentElement.hidden)
                continue;
            input.valueAsNumber = value;
            input.dispatchEvent(new Event('input'));
        }
        flushState();
    };
    const wheelGain = setting(config.features.zoom?.wheelGain, .0008, .0001, .003);
    function zoomSky(factor) {
        holdField = lensEnabled;
        // Keep moving the sky during confirmation and while a disc would
        // be clipped. Once isolated, only new input can grow the star.
        const frameStar = factor < 1 && lens.nearEdge && fov > config.view.minFov && !trackingTarget;
        if (!frameStar && lens.adjust(factor, performance.now())) {
            zoomTarget = undefined;
            dirty = true;
            return;
        }
        const target = clamp((zoomTarget ?? fov) * factor, config.view.minFov, config.view.maxFov);
        if (zoomTarget === undefined)
            zoomTime = performance.now();
        zoomTarget = target;
        if (motion && 'toFov' in motion)
            motion.toFov = undefined;
        dirty = true;
    }
    function startGesture(e) {
        e.currentTarget.setPointerCapture(e.pointerId);
        const point = { x: e.clientX, y: e.clientY };
        tap = !pointers.size && e.button === 0 ? point : undefined;
        if (!tap)
            cancelTap();
        pointers.set(e.pointerId, point);
        if (lensEnabled && pointers.size === 2) {
            const [a, b] = pointers.values();
            lens.pointAt((a.x + b.x) / 2, (a.y + b.y) / 2);
        }
        anchor = point;
        panning = false;
    }
    const developerShortcut = document.createElement('button');
    developerShortcut.id = 'developer-shortcut';
    developerShortcut.type = 'button';
    developerShortcut.textContent = msg.developerMode;
    developerShortcut.hidden = state.developerUnlocked !== true || !settings.available;
    el('dock-settings').before(developerShortcut);
    function openDeveloper() {
        el('tools-menu').open = false;
        fitEditor();
        settings.open();
        dirty = true;
    }
    developerShortcut.onclick = openDeveloper;
    sky.onpointerup = e => {
        if (!tap || Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 8)
            return;
        tap = undefined;
        if (speedDialog.open) {
            speedDialog.close();
            return;
        }
        const x = e.clientX, y = e.clientY;
        const previous = pendingTap;
        cancelTap();
        if (previous && Math.hypot(x - previous.x, y - previous.y) <= 32) {
            // Give a double tap time to become a seven-tap sequence. Never
            // replay taps 3–6 as either a selection or a chat command.
            if (!settings.available) {
                if (chatAvailable)
                    el('ai-chat').click();
                return;
            }
            const count = previous.count + 1;
            if (count === 7) {
                if (state.developerUnlocked !== true) {
                    state.developerUnlocked = true;
                    developerShortcut.hidden = false;
                    flushState();
                }
                openDeveloper();
                return;
            }
            pendingTap = { ...previous, count, handled: true, timer: window.setTimeout(() => {
                    pendingTap = undefined;
                    if (count === 2 && chatAvailable)
                        el('ai-chat').click();
                }, count === 2 ? 300 : 420) };
            return;
        }
        if (previous && !previous.handled)
            selectAt(previous.x, previous.y);
        // Apply direct star taps on pointer-up, even when a second tap
        // might open chat. Never replay that selection after the timeout.
        // Double taps use viewport coordinates. Projected hits use the
        // local canvas origin, which moves when the introduction opens.
        const bounds = sky.getBoundingClientRect();
        const direct = !discAt(x - bounds.left, y - bounds.top) && model?.tapToMax !== false ? lens.tap(x - bounds.left, y - bounds.top) : undefined;
        if (direct) {
            const star = targets.get(direct[0]) ?? direct;
            targets.set(star[0], star);
            selectTarget(star, true, false, true);
        }
        const handled = !!direct || !chatAvailable;
        if (!chatAvailable && !direct)
            selectAt(x, y);
        pendingTap = { x, y, count: 1, handled, timer: window.setTimeout(() => {
                pendingTap = undefined;
                if (!handled)
                    selectAt(x, y);
            }, 300) };
    };
    function discAt(x, y) {
        for (const id of ['Moon', 'Sun']) {
            const b = hits.get(id)?.[0];
            if (b && Math.hypot(x - b.x, y - b.y) <= b.width / 2)
                return targets.get(id);
        }
    }
    function selectAt(x, y, open = true) {
        if (tour?.active || actions.restoreHome())
            return;
        const bounds = sky.getBoundingClientRect();
        x -= bounds.left;
        y -= bounds.top;
        const disc = discAt(x, y);
        if (disc) {
            selectTarget(disc, open);
            return;
        }
        // Choose the closest point, independently of catalogue draw order.
        let nearest, label, extended, best = 15;
        for (const [id, boxes] of hits) {
            const star = targets.get(id);
            for (const b of boxes) {
                const dx = Math.abs(x - b.x), dy = Math.abs(y - b.y);
                if (b === boxes[0] && !patterns.includes(star)) {
                    const distance = Math.hypot(dx, dy);
                    const radius = deepImages?.radii.get(star);
                    if (radius && distance <= radius) {
                        // A compact cluster is a single touch target. Resolve
                        // individual stars first as soon as they spread apart.
                        if (radius <= 15 && star.deepSky?.kind === 'cluster' && !planetIds.has(nearest?.[0] ?? '')) {
                            nearest = star;
                            best = 0;
                        }
                        extended = star;
                    }
                    if (planetIds.has(id) && distance <= b.width / 2) {
                        best = 0;
                        nearest = star;
                    }
                    if (distance < best) {
                        best = distance;
                        nearest = star;
                    }
                }
                else if (dx <= b.width / 2 + 5 && dy <= 12)
                    label = star;
            }
        }
        const dim = faintSelectable ? faint?.pick(x, y, Math.min(best, 10), s => !opaqueGround || frameAt(s[1], s[2]).alt >= 0) : undefined;
        if (dim)
            nearest = targets.get(dim[0]) ?? dim;
        const magnified = cards && details ? lens.hit(x, y) : undefined;
        const target = magnified ?? (dim || best <= 5 ? nearest : label ?? nearest ?? extended);
        if (target) {
            if (!targets.has(target[0]))
                targets.set(target[0], target);
            selectTarget(target, open);
        }
    }
    function moveGesture(e) {
        if (!pointers.has(e.pointerId))
            return;
        if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 8) {
            tap = undefined;
            cancelTap();
        }
        const before = pointers.size === 2 ? distance() : 0;
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (before > 0 && enabled('zoom'))
            zoomSky((Math.max(24, before) / Math.max(24, distance())) ** pinchGain);
        else if (pointers.size === 1 && anchor && enabled('pan')) {
            // A touch move can arrive before native scrolling cancels the pointer.
            if (e.target === chatLog && e.pointerType !== 'mouse' && chatLog.classList.contains('scrollable'))
                return;
            // Keep raw pointers for pinch. Move the pan anchor only outside the jitter band.
            let dx = e.clientX - anchor.x, dy = e.clientY - anchor.y;
            if (!panning) {
                const length = Math.hypot(dx, dy);
                const threshold = lens.enlarged ? Math.min(4, startPx) : startPx;
                if (length <= threshold)
                    return;
                panning = true;
                const scale = 1 - threshold / length;
                anchor = { x: e.clientX - jitterPx * dx / length, y: e.clientY - jitterPx * dy / length };
                dx *= scale;
                dy *= scale;
            }
            else {
                dx -= clamp(dx, -jitterPx, jitterPx);
                dy -= clamp(dy, -jitterPx, jitterPx);
                if (!dx && !dy)
                    return;
                anchor.x += dx;
                anchor.y += dy;
            }
            tap = undefined;
            if (lens.rotate(dx, dy, model?.rotationGain)) {
                zoomTarget = undefined;
                dirty = true;
                return;
            }
            stopMotion();
            if (following)
                track(false);
            const unit = dragGain * fov / Math.min(sky.clientWidth, sky.clientHeight);
            view = { az: wrap(view.az - dx * unit / Math.max(1 / maxYawGain, Math.cos(view.alt * rad))), alt: clamp(view.alt + dy * unit, -90, 90) };
            panMoved = true;
        }
        dirty = true;
    }
    function endGesture(e) {
        if (!pointers.delete(e.pointerId))
            return;
        // The last finger of a pinch can slide as it lifts. A fresh press
        // starts a deliberate drag to rotate the star or pan the sky.
        anchor = lens.enlarged ? undefined : pointers.values().next().value;
        panning = false;
        tap = undefined;
    }
    sky.onpointercancel = cancelTap;
    sky.onpointerdown = startGesture;
    sky.onpointermove = moveGesture;
    sky.onlostpointercapture = endGesture;
    const chatLog = el('chat-log');
    chatLog.onpointerdown = e => {
        e.preventDefault();
        startGesture(e);
    };
    chatLog.onwheel = e => {
        if (e.ctrlKey || chatLog.scrollHeight <= chatLog.clientHeight)
            zoomAtPointer(e);
    };
    // Modal backdrops receive events on the dialog itself, even over the sky.
    for (const id of ['speed-editor', 'chat-editor']) {
        const dialog = el(id);
        let dismiss = false;
        dialog.onpointerdown = e => {
            dismiss = false;
            if (e.target !== dialog)
                return;
            const rect = dialog.getBoundingClientRect();
            if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom)
                return;
            e.preventDefault();
            startGesture(e);
        };
        dialog.onpointermove = moveGesture;
        dialog.onlostpointercapture = endGesture;
        dialog.onpointerup = e => {
            if (!pointers.has(e.pointerId) || !tap || Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 8)
                return;
            if (e.target === chatLog)
                selectAt(e.clientX, e.clientY, false);
            else
                dismiss = true;
        };
        dialog.onclick = e => {
            if (dismiss && e.target === dialog)
                dialog.close();
            dismiss = false;
        };
    }
    sky.onwheel = zoomAtPointer;
    function zoomAtPointer(e) {
        if (!enabled('zoom'))
            return;
        e.preventDefault();
        if (lensEnabled)
            lens.pointAt(e.clientX, e.clientY);
        zoomSky(Math.exp(clamp(e.deltaY * wheelGain, -.16, .16)));
    }
    if (enabled('follow') && state.following === true)
        track(true);
    selected = targets.get(String(state.selected));
    if (selected) {
        engine?.select(selected[0]);
        setTargetTracking(false);
    }
    if (enabled('search') && typeof state.query === 'string') {
        field('query').value = state.query;
        updateSearchResults();
    }
    delete state.panel;
    const panels = [];
    if (!el('time-toggle').hidden)
        panels.push(['time', 'time-panel', 'time-toggle']);
    for (const [feature, id, button] of panels) {
        if (enabled(feature) && typeof state[id] === 'boolean') {
            el(id).hidden = !state[id];
            el(button).setAttribute('aria-expanded', String(!el(id).hidden));
        }
    }
    const menus = ['tools-menu', 'graphics-menu'].map(id => el(id));
    const openMenu = menus.find(menu => menu.id === state.openMenu && !menu.hidden);
    if (openMenu)
        openMenu.open = true;
    function closeMenu(event) {
        const current = menus.find(menu => menu.open);
        if (!current)
            return;
        if (event instanceof KeyboardEvent) {
            if (event.key !== 'Escape')
                return;
            current.querySelector('summary')?.focus();
        }
        else if (current.contains(event.target))
            return;
        current.open = false;
    }
    function pauseForInteraction(event) {
        const target = event.target;
        if (target !== sky || event.type === 'wheel')
            cancelTap();
        if (enabled('speed') && target instanceof Element &&
            target.id !== 'chat-editor' && !target.closest('#sky, #chat-log, #custom-ai-editor, #speed, #speed-editor, #time-panel, #time-toggle, #tour'))
            clock.setRate(0);
    }
    document.addEventListener('pointerdown', pauseForInteraction, true);
    document.addEventListener('wheel', pauseForInteraction, { capture: true, passive: true });
    document.addEventListener('click', event => {
        if (event.detail === 0)
            pauseForInteraction(event);
    }, true);
    document.addEventListener('pointerdown', closeMenu);
    document.addEventListener('keydown', closeMenu);
    configureMenuIcons(menus, config.layout, enabled('menuDrag'), flushState);
    const speedButton = el('speed');
    if (speedButton.classList.contains('shortcut')) {
        speedButton.setAttribute('aria-controls', speedDialog.id);
        speedButton.setAttribute('aria-expanded', 'false');
        speedButton.onclick = () => {
            if (speedDialog.open) {
                speedDialog.close();
                return;
            }
            for (const menu of menus)
                menu.open = false;
            picker.prepare();
            speedDialog.show();
            speedButton.setAttribute('aria-expanded', 'true');
        };
        speedDialog.onclose = () => speedButton.setAttribute('aria-expanded', String(speedDialog.open));
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && speedDialog.open) {
                speedDialog.close();
                speedButton.focus();
            }
        });
        document.addEventListener('click', e => {
            if (speedDialog.open && e.target instanceof Element && !e.target.closest('#speed,#speed-editor,#sky'))
                speedDialog.close();
        }, true);
    }
    else
        bindEditor('speed', speedDialog, 'speed-custom', picker.prepare);
    for (const choice of styles)
        choice.onchange = () => {
            applyStyle(choice);
            syncTerrain();
            dirty = true;
            flushState();
        };
    followTerrain.onclick = () => {
        ui.followTerrain = !ui.followTerrain;
        followTerrain.setAttribute('aria-pressed', String(ui.followTerrain));
        syncTerrain();
        flushState();
    };
    for (const choice of [natural, tint, red])
        choice.onchange = () => {
            // Night vision overrides the normal sky without erasing its saved preference.
            if (choice !== red)
                ui.skyTint = choice === tint;
            night(choice === red);
            flushState();
        };
    let lastSnapshot = '';
    el('verse-apply').addEventListener('click', flushState);
    window.addEventListener('xunxingVersePreferenceChanged', flushState);
    function flushState() {
        if (!config.rememberPreferences && !migrating)
            return;
        const snapshot = { openMenu: menus.find(menu => menu.open)?.id ?? '', azimuth: view.az, altitude: view.alt, following, lines, centerLines,
            constellationArt: art, centerArt, boundaries, centerBoundaries, constellationNames, centerNames, night: redLight,
            fov: config.view.fov, limitingMagnitude: limit, skyBrightness: Number(dimmer.value),
            selected: selected && Number.isFinite(selected[3]) ? selected[0] : '', query: field('query').value,
            ...(hasSite ? { observer: site } : {}),
            ...Object.fromEntries(panels.map(([, id]) => [id, !el(id).hidden])) };
        const signature = JSON.stringify([snapshot, pinchGain, dragGain, pointScale, magnitudeRate, dustContrast, config.features.ecliptic?.initial, config.interface, config.theme.active, config.artOpacity, config.glassOpacity, config.glassBlurPx, config.layout.icons, config.layout.iconLayout, config.layout.iconOrder, ground?.terrain, config.features.music?.file, verse.styles, state.developerUnlocked, state.lastVerse, state.verseSeen, state.verseRecent, state.verseLikes, state.verseDislikes]);
        if (signature === lastSnapshot)
            return;
        if (config.rememberPreferences)
            importPreferences(config, snapshot);
        const value = stringify(config);
        if (bridge)
            bridge.writeConfig(value);
        else {
            localStorage.setItem('xunxing.config.toml', value);
            localStorage.removeItem('xunxing.state.toml');
        }
        lastSnapshot = signature;
        migrating = false;
    }
    if (!hasSite && enabled('location') && config.features.location.promptOnStart !== false)
        el('place').click();
    function setZoom(zoom) {
        holdField = false;
        lens.reset();
        zoomTarget = undefined;
        if (motion)
            motion.toFov = undefined;
        fov = zoom;
        dirty = true;
    }
    function openSky() {
        setZoom(config.view.fov);
        clock.live();
        if (enabled('speed'))
            clock.setRate(config.features.speed.defaultRate ?? 1);
    }
    window.addEventListener('xunxingReopen', openSky);
    openSky();
    flushState();
    // A drag ends with the same state save, without a synchronous Android
    // file write between pointer events. Backgrounding still saves immediately.
    setInterval(() => { if (!pointers.size)
        flushState(); }, 500);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden)
            flushState();
        else
            openSky();
    });
    const fadeMs = config.features.constellations?.fadeMs;
    const layers = transitions(Number.isFinite(fadeMs) ? clamp(fadeMs, 0, 3000) : 550);
    const trace = config.features.centerLines;
    const reveal = lineReveal(catalog, trace?.stepMs, trace?.maxDurationMs);
    let focus;
    let hidingAll = false;
    let artIds = new Set([...plates.ids, ...figures.map(f => f.id)]);
    const weights = new Map();
    let frameAt = localFrame(site, clock.now());
    // The visible set can change after the clock advances (e.g. a new
    // constellation enters the centre). Resolve only the stars we need.
    function directionFor(star) {
        let d = directions.get(star[0]);
        if (!d) {
            d = frameAt(star[1], star[2]);
            directions.set(star[0], d);
        }
        return d;
    }
    const points = new Map();
    const coordinates = el('coordinates');
    const below = document.createElement('small');
    below.id = 'below-horizon';
    el('readout').append(below);
    const halos = new Map();
    function haloFor(rgb) {
        let sprite = halos.get(rgb);
        if (sprite)
            return sprite;
        sprite = document.createElement('canvas');
        sprite.width = sprite.height = 128;
        const brush = sprite.getContext('2d');
        const halo = brush.createRadialGradient(64, 64, 0, 64, 64, 64);
        if (softStars) {
            halo.addColorStop(0, 'rgb(' + rgb + ')');
            halo.addColorStop(.1, 'rgba(' + rgb + ',.86)');
            halo.addColorStop(.2, 'rgba(' + rgb + ',.48)');
            halo.addColorStop(.4, 'rgba(' + rgb + ',.17)');
            halo.addColorStop(.7, 'rgba(' + rgb + ',.05)');
        }
        else {
            halo.addColorStop(0, 'rgba(' + rgb + ',.65)');
            halo.addColorStop(.4, 'rgba(' + rgb + ',.18)');
        }
        halo.addColorStop(1, 'rgba(' + rgb + ',0)');
        brush.fillStyle = halo;
        brush.fillRect(0, 0, 128, 128);
        halos.set(rgb, sprite);
        return sprite;
    }
    function draw(now) {
        if (document.hidden)
            return;
        const { az, alt } = view;
        if (following)
            followPose(now);
        const moving = panMoved || !!motion || zoomTarget !== undefined || az !== view.az || alt !== view.alt;
        panMoved = false;
        const nextResolution = resolutionFor(now, moving);
        if (nextResolution !== resolution) {
            resolution = nextResolution;
            dirty = true;
        }
        const w = sky.clientWidth, h = sky.clientHeight, dpr = Math.min(devicePixelRatio, 2);
        if (lastTime === 0 || clock.frameDue(now - lastTime)) {
            const ms = clock.now(), frame = localFrame(site, ms);
            clock.refresh(false, ms);
            picker.update();
            // At 300× time a narrow field can cross the phone in less than
            // the confirmation delay. Keep its J2000 centre while zooming
            // without choosing a star. Dragging or changing views releases it.
            if (holdField && fov <= lensFov && !motion && !trackingTarget && !following) {
                const dot = (axis) => Math.cos((view.az - axis.az) * rad) * Math.cos(view.alt * rad) * Math.cos(axis.alt * rad)
                    + Math.sin(view.alt * rad) * Math.sin(axis.alt * rad);
                const x = dot(frameAt(0, 0)), y = dot(frameAt(90, 0)), z = dot(frameAt(0, 90));
                view = frame(Math.atan2(y, x) / rad, Math.atan2(z, Math.hypot(x, y)) / rad);
            }
            frameAt = frame;
            engine?.time(site, ms);
            directions.clear();
            const solar = engine ? null : solarDirections(site, ms);
            if (appearanceMinute !== Math.floor(ms / 60000)) {
                appearanceMinute = Math.floor(ms / 60000);
                for (const p of planets)
                    if (layer(p[0]) === 1) {
                        const { magnitude, angularRadius } = planetAppearance(p[0], ms);
                        p[3] = magnitude;
                        angularRadii.set(p[0], angularRadius);
                    }
            }
            for (const p of planets)
                directions.set(p[0], solar?.get(p[0]) ?? engine.direction(p[0]));
            if (selected)
                directionFor(selected);
            lastTime = now;
            dirty = true;
        }
        if (overlay.width !== Math.round(w * dpr) || overlay.height !== Math.round(h * dpr)) {
            overlay.width = Math.round(w * dpr);
            overlay.height = Math.round(h * dpr);
            dirty = true;
        }
        const tourCenter = tour?.overview ? frameAt(...tour.overview) : undefined;
        function framedAltitude(alt) {
            const shift = (details?.inset ?? 0) / (2 * focalLength(fov, w, h, stereographic));
            const offset = rayAngle(shift, stereographic) / rad;
            return Math.max(-90, alt - offset);
        }
        if (motion) {
            const target = tourCenter ?? (motion.guideCenter ? frameAt(...motion.guideCenter) : directions.get(motion.target));
            if (target) {
                const duration = tour?.active && reducedMotion.matches ? 0 : config.features.search?.durationMs ?? 1200;
                const t = duration > 0 ? clamp((now - motion.start) / duration, 0, 1) : 1;
                const progress = t * t * (3 - 2 * t);
                if (motion.fromFov !== undefined && motion.toFov !== undefined)
                    fov = motion.fromFov + (motion.toFov - motion.fromFov) * progress;
                const from = motion.from;
                // Put the target in the middle of the sky left above the reading panel.
                view = { az: wrap(from.az + (wrap(target.az - from.az + 180) - 180) * progress),
                    alt: from.alt + (framedAltitude(target.alt) - from.alt) * progress };
                dirty = true;
                if (t === 1)
                    motion = undefined;
            }
        }
        // Wind moves at wall-clock speed, independent of the simulated clock.
        const animate = ground?.enabled && ground.dynamic && !reducedMotion.matches;
        if (animate && landscapeVisible && now - landscapeTime >= 1000 / 16) {
            landscapeTime = now;
            dirty = true;
        }
        if (zoomTarget !== undefined) {
            // Follow the gesture in log space, so equal finger ratios feel
            // alike at every scale. Do not accumulate overshoot at the stops.
            const dt = clamp(now - zoomTime, 1, 50);
            const previous = fov;
            const delta = Math.log(zoomTarget / fov);
            zoomTime = now;
            if (reducedMotion.matches || Math.abs(delta) < .002) {
                fov = zoomTarget;
                zoomTarget = undefined;
            }
            else
                fov *= Math.exp(clamp(delta * (1 - Math.exp(-dt / 56)), -.006 * dt, .006 * dt));
            if (fov < previous && holdField && !motion && !following && !trackingTarget) {
                const point = lens.focus();
                if (point) {
                    // Follow the same projected point as the field narrows.
                    // Its screen offset contracts gently with each zoom step.
                    const move = 1 - (fov / previous) ** 1.75;
                    view = landscape(view, previous, w, h, stereographic).ray(w / 2 + (point.x - w / 2) * move, h / 2 + (point.y - h / 2) * move);
                    view.az = wrap(view.az);
                }
            }
            dirty = true;
        }
        if (!dirty)
            return;
        // Reuse the current frame's direction, including moving solar system objects.
        if (selected && !motion && (trackingTarget || tour?.active && aimingAtTarget))
            view = { ...(tourCenter ?? directionFor(selected)) };
        const observing = !!(deepImages && selected?.deepSky && aimingAtTarget && details?.current === selected[0]);
        // Keep the observed object above its card during a pinch or time change.
        if (selected && !motion && aimingAtTarget && details?.current === selected[0] && (layer(selected[0]) >= 2 || observing && !details.guiding)) {
            const target = directionFor(selected);
            view = { az: target.az, alt: framedAltitude(target.alt) };
        }
        dirty = false;
        engine?.view(view, 0, fov);
        pen.setTransform(dpr, 0, 0, dpr, 0, 0);
        pen.clearRect(0, 0, w, h);
        const project = screenProject(view, 0, fov, w, h, stereographic);
        const sun = directions.get('Sun') ?? solarDirections(site, clock.now()).get('Sun');
        const d = selected ? directions.get(selected[0]) : view;
        groundFade.begin(now);
        const closeUp = groundFade.opacity('deepSky', observing && fov <= selected.deepSky.fitFov * 1.5);
        const t = fadeDegrees > 0 ? clamp(-view.alt / fadeDegrees, 0, 1) : 0;
        // Use a temporary night chart for the tour, even when a route crosses the horizon.
        const showGround = !tour?.active && actions.visible('ground');
        // Even a shallow target needs a clear view before the pan fade reaches 100%.
        const panFade = showGround && ground?.keepGroundOnPan ? 0 : t * t * (3 - 2 * t);
        const targetFade = groundFade.opacity('target', aimingAtTarget && t > 0 && d.alt < 0);
        const fade = Math.max(panFade, targetFade);
        if (groundFade.active())
            dirty = true;
        const darken = !tour?.active && ground?.enabled && ground.blackBelowHorizon !== false;
        const radiusDeg = fieldRadius(fov, w, h, stereographic);
        const skyVisible = !darken || view.alt > -radiusDeg;
        const shade = !!darken && view.alt < radiusDeg;
        const belowText = view.alt < 0 && !tour?.active && actions.visible('directions')
            ? msg.below + ' · −' + (-view.alt).toFixed(1) + '°' : '';
        if (below.textContent !== belowText)
            below.textContent = belowText;
        const groundOpacity = showGround ? (1 - (darken ? 1 : maxTransparency) * fade) * (1 - closeUp) : 0;
        // As the foreground fades, retain the terrain behind the stars.
        const contour = showGround && darken ? fade : 0;
        const contourOpacity = contour * (1 - closeUp);
        const renderGround = groundOpacity > 0 || contourOpacity > 0;
        const atmosphere = !tour?.active && actions.visible('atmosphere');
        const palette = !redLight && ui.skyTint ? skyPalette(ui.style) : undefined;
        const sunlight = atmosphere ? clamp((sun.alt + 12) / 18, 0, 1) : 0;
        const daylight = sunlight * (darken ? 1 - fade : 1);
        const colorful = actions.visible('colorStars');
        const colourGain = colorful ? clamp(config.features.colorStars.intensity ?? .9, 0, 1) : 0;
        // Keep the Milky Way registered to the stars even with terrain hidden.
        const night = atmosphere ? clamp((-sun.alt - 2) / 12, 0, 1) : 1;
        const milkyWay = galaxy && actions.visible('milkyWay') && skyVisible ?
            galaxyGain * (.72 + .28 * skyLight) * night * night * (3 - 2 * night) : 0;
        const environment = drawGround && (renderGround || (atmosphere || milkyWay) && skyVisible) ? drawGround(view, fov, w, h, dpr, stereographic, {
            sun, moon: directions.get('Moon'), brightness: skyLight, atmosphere, seconds: animate ? landscapeTime / 1000 : 0, showGround: renderGround, showSky: skyVisible, contour,
            frame: frameAt, milkyWay, palette, playing: clock.rate() !== 0, resolution
        }) : null;
        landscapeVisible = groundOpacity > 0 && !!environment?.groundVisible;
        const gpuSky = environment && (atmosphere || milkyWay > 0);
        const depth = currentLimit();
        const growth = pointGrowth(limit, fov, startFov, magnitudeRate, growthStep);
        const growCenter = centerGrowth(limit, fov, startFov, magnitudeRate, centerStep, w, h);
        const gain = startFov ? clamp(Math.log2(startFov / fov) / 3, 0, 1) * (softStars ? .2 : 1) : 0;
        if (bucket(depth) !== plotLimit)
            updateVisibility();
        const canvasSky = pointScale !== 1 || depth > limit || gpuSky || shade || colorful || !!galaxy || stereographic || !engine || skyLight < 1;
        if (engine)
            sky.style.opacity = canvasSky ? '0' : '1';
        if (canvasSky) {
            const resize = skyField.width !== overlay.width || skyField.height !== overlay.height;
            if (resize) {
                skyField.width = overlay.width;
                skyField.height = overlay.height;
            }
            const contourChanged = contourOpacity !== lastContour || contourOpacity > 0 && environment?.updateGround;
            if (resize || !gpuSky || environment.updateSky || shade !== lastShadow || contourChanged) {
                background.setTransform(dpr, 0, 0, dpr, 0, 0);
                if (!skyVisible) {
                    background.fillStyle = shadowColor;
                    background.fillRect(0, 0, w, h);
                }
                else if (gpuSky)
                    environment.sky(background);
                else if (atmosphere)
                    landscape(view, fov, w, h, stereographic).atmosphere(background, sun, palette);
                else {
                    background.fillStyle = '#020508';
                    background.fillRect(0, 0, w, h);
                }
                const brightness = gpuSky ? 1 : skyLight;
                if (skyVisible && brightness < 1) {
                    background.fillStyle = 'rgba(0,0,0,' + (1 - brightness) + ')';
                    background.fillRect(0, 0, w, h);
                }
                if (!gpuSky && milkyWay)
                    fallbackGalaxy?.(background, frameAt, landscape(view, fov, w, h, stereographic).ray, w, h, milkyWay, palette);
                const edge = shade && skyVisible ? shadow(background, view, fov, w, h) : null;
                if (contourOpacity && environment?.groundVisible) {
                    background.globalAlpha = contourOpacity;
                    environment.ground(background);
                    background.globalAlpha = 1;
                }
                if (edge) {
                    background.strokeStyle = 'rgba(166,200,225,.5)';
                    background.lineWidth = 1;
                    background.stroke(edge);
                }
                lastContour = contourOpacity;
                lastShadow = gpuSky ? shade : undefined;
            }
        }
        if (atmosphere && skyVisible)
            zodiacal?.(pen, view, fov, w, h, stereographic, frameAt, sun, directions.get('Moon'), zodiacGain * skyLight);
        if (actions.visible('ecliptic') && !tour?.active && !closeUp)
            drawEcliptic(pen, frameAt, project, view, clock.now(), radiusDeg, Math.min(w, h), fov);
        const target = details?.current && selected ? directions.get(selected[0]) : undefined;
        const center = centerArt || centerLines || centerNames || centerBoundaries ? regions.at(target ?? view, frameAt) : undefined;
        const centers = center ? new Set([center]) : undefined;
        layers.begin(now);
        const next = centerLines ? center : undefined;
        const allAlpha = layers.opacity('lines', lines);
        const suppressAll = centerLines || focus !== undefined;
        if (suppressAll)
            hidingAll = true;
        if (lines || !allAlpha)
            hidingAll = false;
        // A centered trace has its own reveal. Never fade a previous group over it.
        const lineAlpha = (centerLines ? Number(!!next) : hidingAll ? 0 : allAlpha) * (1 - closeUp);
        const showLines = lines || lineAlpha > 0;
        const segments = reveal(next, now);
        if (segments.active)
            dirty = true;
        if (focus !== next || lineStars !== showLines) {
            focus = next;
            focusedStars = segments.stars;
            lineStars = showLines;
            updateVisibility();
        }
        weights.clear();
        for (const id of artIds) {
            const alpha = layers.opacity('art:' + id, art || centerArt && center === id) * (1 - closeUp);
            if (alpha && (!centerArt || center === id))
                weights.set(id, alpha);
        }
        if (closeUp) {
            pen.fillStyle = 'rgba(2,5,12,' + closeUp * .74 + ')';
            pen.fillRect(0, 0, w, h);
        }
        deepImages?.draw(pen, frameAt, project, w, h, fov, tour?.active ? 0 : 1 - .85 * daylight * (1 - closeUp), !!drawGround && groundOpacity === 1, details?.guiding ? false : !aimingAtTarget || !selected || !deepImages.members.includes(selected), Math.max(closeUp, night * night * (3 - 2 * night)));
        const showLabels = constellationNames || centerNames;
        const artwork = showLabels && config.artOpacity > 0 && weights.size ? new Map() : undefined;
        plates.draw(weights, frameAt, project, view, w, h, fov, stereographic, art || centerArt, artwork);
        if (weights.size)
            drawArt(pen, frameAt, project, view, fov, w, h, stereographic, weights, artwork);
        regions.draw(pen, frameAt, project, Math.min(w, h) * 45 / fov, layers.opacity, boundaries, centerBoundaries ? centers : undefined);
        pen.globalAlpha = 1;
        const occupied = [];
        const starBoxes = [];
        const reserveStar = showLabels ? (x, y, r) => {
            const size = 2 * (r + 2);
            starBoxes.push({ x, y, width: size, height: size });
        } : undefined;
        const compass = actions.visible('directions') ? [msg.north, msg.east, msg.south, msg.west].flatMap((label, i) => {
            const { x, y, depth } = project({ az: i * 90, alt: 0 });
            if (depth <= .05 || x < 0 || x > w || y < 0 || y > h + 24)
                return [];
            occupied.push({ x, y: y - 16, width: 26, height: 28 });
            return [{ label, x, y }];
        }) : [];
        const modelRadius = (id) => config.features.planetModels?.enabled === false
            ? 0 : planetRadius(id, fov, Math.min(w, h), angularRadii.get(id) ?? 0);
        const radius = (id) => discRadius(id, fov, config.view.discScale) || modelRadius(id) * (id === 'Saturn' ? 2.36 : 1);
        const discPreview = (id) => details?.current === id && layer(id) >= 2 && radius(id) > 48;
        points.clear();
        onScreen.length = 0;
        const projectStar = project.fromAxes([frameAt(0, 0), frameAt(90, 0), frameAt(0, 90)]);
        const inField = projectStar.inField(50);
        for (const item of plotted) {
            if (item.style && !inField(item.x, item.y, item.z))
                continue;
            const s = item.star;
            // A filtered star can anchor a line without becoming a visible or tappable point.
            const showPoint = included(s, depth);
            if (!showPoint && !lineAnchor(s))
                continue;
            const p = item.style ? projectStar(item.x, item.y, item.z) : project(directionFor(s));
            const margin = item.style ? 50 : Math.max(50, 4 * radius(s[0]));
            if (p.depth <= 0 || p.x < -margin || p.x > w + margin || p.y < -margin || p.y > h + margin)
                continue;
            points.set(s[0], p);
            if (showPoint)
                onScreen.push(item);
        }
        // Fade towards the fixed star positions, even during a partial reveal.
        const maxLineLength = Math.min(w, h) * 180 / fov;
        pen.save();
        pen.lineWidth = centerLines ? 1 : .85;
        pen.globalAlpha = lineAlpha * lineOpacity * (centerLines ? 1 : .65);
        if (pen.globalAlpha)
            for (let i = 0; i < segments.progress; i++) {
                drawStarLines(pen, points, segments.layers[i], '#91bdcd', lineFadePx, stereographic ? maxLineLength : Infinity, Math.min(1, segments.progress - i));
            }
        pen.restore();
        hits.clear();
        const group = catalog.groups[details?.current ?? ''];
        if (group) {
            const [start, count] = group;
            pen.save();
            pen.lineWidth = 1.2;
            drawStarLines(pen, points, catalog.lines.slice(start, start + count), '#efcf91aa', lineFadePx, maxLineLength);
            pen.restore();
        }
        const visibility = starVisibility(daylight, skyLight, colorful);
        faintSelectable = !!(cards && details && depth > 6);
        opaqueGround = !!drawGround && groundOpacity === 1;
        const inspect = !tour?.active && lensEnabled && fov < lensFov && !motion && !following && !observing && !(aimingAtTarget && selected && planets.includes(selected));
        lens.begin(w, h, model?.maxDiameter ?? .42, model?.growthGain);
        const counting = !skySettings.hidden && enabled('magnitude');
        let starsInView = 0;
        const countStar = inspect || counting ? (s, x, y, margin = 1) => {
            if (opaqueGround && directionFor(s).alt < 0)
                return;
            if (inspect)
                lens.add(s, x, y, margin);
            if (counting && x >= 0 && x < w && y >= 0 && y < h)
                starsInView++;
        } : undefined;
        if (depth > 6)
            faint?.(pen, projectStar, w, h, fov, depth, visibility, contrast, gain, colourGain, faintSelectable, countStar, growth, growCenter, reserveStar, pointScale);
        const complete = inspect && (depth <= 6 || !!faint?.ready());
        const showNames = actions.visible('starNames');
        const autoNames = actions.autoStarNames();
        const centerNamesOn = showNames && config.features.starNames.center !== false && !aimingAtTarget && !tour?.active && !details?.guiding;
        const radius2 = centerNamesOn ? (Math.min(w, h) * centerRadius) ** 2 : 0;
        const labels = [];
        for (const { star: s, style: baseStyle } of onScreen) {
            if (deepImages?.grouped.has(s))
                continue;
            const p = points.get(s[0]);
            if (details?.has(s[0]) && (!opaqueGround || directionFor(s).alt >= 0))
                hits.set(s[0], [{ x: p.x, y: p.y, width: Math.max(16, 2 * (discRadius(s[0], fov, config.view.discScale) || modelRadius(s[0]))) }]);
            let strength = 0;
            if (emphasis && constellationStars.has(s[0])) {
                if (lineAlpha && (focusedStars ?? constellationStars).has(s[0]))
                    strength = lineAlpha;
                if (weights.size && s[3] <= depth)
                    for (const id of artGroups.get(s[0]) ?? []) {
                        strength = Math.max(strength, weights.get(id) ?? 0);
                    }
            }
            const boost = highlighted(s) ? 1 : emphasis * strength;
            const light = s[0] === 'Sun' ? .35 + .65 * skyLight : s[0] === 'Moon' ? 1 : visibility;
            pen.globalAlpha = Math.max(light, boost);
            if (!highlighted(s) && s[3] > limit && (baseStyle || !aimingAtTarget || selected !== s)) {
                pen.globalAlpha *= starFade(s[3], limit, depth);
            }
            const r = radius(s[0]);
            const style = boost && baseStyle ? starStyle(s[3], contrast, boost, softStars) : baseStyle;
            const extra = baseStyle ? growth(s[3]) : 0;
            const baseRadius = style ? style.radius + extra : clamp(1.05 - .10 * s[3], .62, 1.5);
            const pointRadius = style ? (baseRadius + (growCenter?.(s[3], p.x, p.y) ?? 0)) * pointScale : baseRadius;
            if (reserveStar && pen.globalAlpha > 0)
                reserveStar(p.x, p.y, Math.max(r, pointRadius, aimingAtTarget && selected === s ? 14 : 0));
            const planet = r > 0 && layer(s[0]) === 1;
            if (planet)
                pen.globalAlpha = 1;
            const rendered = planet && drawPlanet(pen, s[0], p.x, p.y, modelRadius(s[0]), directionFor(s), sun, clock.now(), frameAt, project, () => { dirty = true; });
            if (r && !planet) {
                const lightDirection = s[0] === 'Moon' ? moonLight(directions.get('Moon'), sun, project) : undefined;
                drawDisc(pen, p.x, p.y, r, lightDirection, { models: config.features.discModels?.enabled !== false, day: daylight, altitude: atmosphere ? sun.alt : 90, redraw: () => { dirty = true; } });
            }
            else if (!rendered && (canvasSky || boost > 0 || planet)) {
                const rgb = starColor(s[6], s[3], fov, colourGain);
                // Reuse a GPU-backed halo sprite per spectral tint.
                const opacity = pen.globalAlpha;
                if (style?.glow) {
                    const outer = softStars && baseStyle ? Math.min(48, (style.haloScale + extra) * (6 + 7 * style.glow)) : baseRadius * (colorful ? 6 : 4);
                    pen.globalAlpha = opacity * style.glow * (softStars ? .52 : 1);
                    pen.drawImage(haloFor(rgb), p.x - outer, p.y - outer, outer * 2, outer * 2);
                }
                const alpha = style ? Math.min(1, style.alpha * (1 + gain)) : clamp(10 ** (-.1 * s[3]), .25, 1);
                const light = alpha + (1 - alpha) * extra * .26;
                const core = colorful ? light + (1 - light) * daylight * skyLight * .55 : light;
                pen.globalAlpha = opacity * core;
                pen.fillStyle = style ? 'rgb(' + rgb + ')' : colorful ? '#ffe1a6' : '#cabd9e';
                pen.beginPath();
                pen.arc(p.x, p.y, pointRadius, 0, 2 * Math.PI);
                pen.fill();
                if (rays && style?.spikes) {
                    const length = 4 + 7 * style.spikes;
                    const height = length * .625;
                    const fade = clamp(1 - (lens.radius(s[0]) - pointRadius) / 8, 0, 1);
                    pen.globalAlpha = opacity * .32 * spikeGain * style.spikes * fade * (1 - .8 * daylight * skyLight);
                    pen.drawImage(rays, p.x - length, p.y - height, 2 * length, 2 * height);
                }
                pen.globalAlpha = opacity;
            }
            if (baseStyle && style && countStar && pen.globalAlpha > 0)
                countStar(s, p.x, p.y, pointRadius);
            // A saved selection survives panning. Only label it while actively aiming.
            const focused = aimingAtTarget && selected === s;
            const brightLabel = s[3] < 1.5 && (autoNames || layer(s[0]) >= 2 || highlighted(s));
            const distance2 = radius2 && baseStyle && importantStars.has(s[0]) ? (p.x - w / 2) ** 2 + (p.y - h / 2) ** 2 : Infinity;
            const nearby = distance2 < radius2 && (!opaqueGround || directionFor(s).alt >= 0);
            if (showNames && (focused || brightLabel || nearby) && (s[4] || s[5]) && !discPreview(s[0]) && !tour?.highlights.has(s[0]) && pen.globalAlpha > 0) {
                labels.push({ star: s, x: p.x, y: p.y, radius: Math.max(r, extra, lens.radius(s[0]) * 1.15),
                    alpha: pen.globalAlpha, priority: focused ? 3 : r ? 2 : nearby ? 1 - distance2 / radius2 : 0 });
            }
        }
        if (labels.length) {
            // Reserve the target and discs first, then work outwards from the centre.
            labels.sort((a, b) => b.priority - a.priority || a.star[3] - b.star[3]);
            const tinted = palette && night > 0 && skyVisible;
            pen.save();
            pen.fillStyle = colorful && daylight > .25 ? '#e2efff' : tinted ? '#c2d7e7' : '#82969b';
            pen.font = '12px ' + labelFamily;
            pen.textAlign = 'center';
            pen.textBaseline = 'middle';
            pen.strokeStyle = 'rgba(8,28,55,.8)';
            pen.lineWidth = 2.5;
            for (const item of labels) {
                const name = title(item.star);
                const box = starLabelBox(item, pen.measureText(name).width, w, h, occupied, labels);
                if (!box)
                    continue;
                pen.globalAlpha = item.alpha;
                // A short leader links a displaced label to its own star.
                const dx = box.x - item.x, dy = box.y - item.y;
                if (Math.abs(dy) > 18 + item.radius) {
                    pen.save();
                    pen.lineWidth = .7;
                    pen.strokeStyle = 'rgba(183,211,227,.6)';
                    pen.beginPath();
                    pen.moveTo(item.x, item.y + Math.sign(dy) * 4);
                    pen.lineTo(box.x - clamp(dx, -box.width / 2 + 3, box.width / 2 - 3), box.y - Math.sign(dy) * 9);
                    pen.stroke();
                    pen.restore();
                }
                if (item.radius || tinted || colorful && daylight > .25)
                    pen.strokeText(name, box.x, box.y);
                pen.fillText(name, box.x, box.y);
                hits.get(item.star[0])?.push(box);
                occupied.push(box);
            }
            pen.restore();
        }
        pen.globalAlpha = 1;
        if (deepSky && !tour?.active && !details?.guiding)
            for (const s of deepSky.targets) {
                const chosen = s === selected;
                const extent = deepImages?.radii.get(s);
                if (!chosen && !extent && fov > deepField)
                    continue;
                const direction = directionFor(s);
                if (opaqueGround && direction.alt < 0)
                    continue;
                const { x, y, depth } = project(direction);
                if (depth <= 0 || x < 0 || y < 0 || x >= w || y >= h)
                    continue;
                const boxes = drawDeepSky(pen, s, x, y, w, h, showNames && (chosen || fov <= deepField) &&
                    !(extent && details?.current === s[0]) ? title(s) : '', labelFamily, chosen, occupied, extent);
                hits.set(s[0], boxes);
            }
        details?.drawGuide(pen, points);
        // Give star labels priority while the reader follows a named guide.
        if (tour?.active)
            occupied.push({ x: w / 2, y: h / 2, width: 80 });
        if (details?.guiding || tour?.outline)
            regions.boxes.clear();
        else
            regions.drawNames(pen, frameAt, project, w, h, starBoxes.concat(occupied), constellationNames, layers.opacity, centerNames ? centers : undefined, artwork);
        for (const [id, box] of regions.boxes)
            if (details?.has(id) && (!drawGround || groundOpacity < 1 || directionFor(targets.get(id)).alt >= 0))
                hits.set(id, [box]);
        if (counting) {
            const text = depth > 6 && !faint?.ready() ? '—' : String(starsInView);
            if (starCount.textContent !== text) {
                starCount.textContent = text;
                magnitude.setAttribute('aria-valuetext', text);
            }
        }
        lens.finish(now, complete, reducedMotion.matches);
        // Keep the same point when the lens acquires a star. Only a gesture enlarges it.
        const guide = lens.guide;
        if (lens.single) {
            lens.draw(pen, colourGain);
            if (lens.animating(now))
                dirty = true;
        }
        const preview = !!details?.current && lens.radius(details.current) > 5;
        main.classList.toggle('star-preview', preview);
        if (preview && guide) {
            main.style.setProperty('--star-x', (w / 2 - guide.x).toFixed(1) + 'px');
            main.style.setProperty('--star-y', (h / 2 - guide.y).toFixed(1) + 'px');
        }
        const showCount = inspect && fov <= 2 && (!details?.current || preview);
        if (counter.hidden === showCount)
            counter.hidden = !showCount;
        if (showCount) {
            const zh = locale.tag.startsWith('zh');
            const text = complete ? lens.status(zh, now) : (zh ? '星表未就绪' : 'Star data unavailable');
            if (counter.textContent !== text)
                counter.textContent = text;
        }
        if (layers.active())
            dirty = true;
        if (groundOpacity > 0 && environment?.groundVisible) {
            pen.globalAlpha = groundOpacity;
            environment.ground(pen);
            pen.globalAlpha = 1;
        }
        if (compass.length) {
            pen.save();
            pen.font = '600 18px ' + labelFamily;
            pen.textAlign = 'center';
            pen.textBaseline = 'middle';
            pen.lineJoin = 'round';
            pen.strokeStyle = 'rgba(9,18,34,.88)';
            pen.lineWidth = 3.5;
            pen.fillStyle = '#ffedbf';
            for (const { label, x, y } of compass) {
                pen.strokeText(label, x, y - 17);
                pen.fillText(label, x, y - 17);
                pen.beginPath();
                pen.moveTo(x - 3.5, y - 5);
                pen.lineTo(x + 3.5, y - 5);
                pen.lineTo(x, y);
                pen.closePath();
                pen.stroke();
                pen.fill();
            }
            pen.restore();
        }
        if (tour?.active) {
            tour.update(hasSite ? d.alt : null, sun.alt >= 0);
            tour.draw(pen, s => project(directionFor(s)), w, h);
        }
        if (details?.current)
            details.update(d, hasSite, clock.now());
        let readout = msg.azimuth + ' ' + wrap(d.az).toFixed(1) + '° · ' + msg.altitude + ' ' + d.alt.toFixed(1) + '°' + (selected && d.alt < 0 ? ' · ' + msg.below : '');
        const marked = selected && !Number.isFinite(selected[3]);
        if (selected && !marked && !selected.deepSky && !patterns.includes(selected) && !visible(selected))
            readout += ' · ' + msg.filtered;
        if (coordinates.textContent !== readout)
            coordinates.textContent = readout;
        if (!tour?.overview && selected && !patterns.includes(selected) && (marked || !drawGround || groundOpacity < 1 || d.alt >= 0)) {
            pen.globalAlpha = marked || !drawGround || d.alt >= 0 ? 1 : 1 - groundOpacity;
            if (marked) {
                pen.setLineDash([4, 4]);
                const note = el('discovery').querySelector('small');
                const below = hasSite && d.alt < 0 ? msg.below : '';
                if (note.dataset.below !== below)
                    note.dataset.below = below;
            }
            const p = project(d);
            pen.strokeStyle = '#c59e61';
            pen.lineWidth = 2;
            if (p.depth > 0 && p.x > 20 && p.x < w - 20 && p.y > 20 && p.y < h - 20) {
                if (!selected.deepSky && !discPreview(selected[0]) && lens.radius(selected[0]) < 8) {
                    pen.beginPath();
                    pen.arc(p.x, p.y, Math.max(12, radius(selected[0]) + 5), 0, Math.PI * 2);
                    pen.stroke();
                }
            }
            else {
                const angle = Math.abs(p.dx) + Math.abs(p.dy) < 1e-7 ? 0 : Math.atan2(p.dy, p.dx);
                const r = Math.min(w * .43 / Math.max(.001, Math.abs(Math.cos(angle))), h * .28 / Math.max(.001, Math.abs(Math.sin(angle))));
                pen.save();
                pen.translate(w / 2 + r * Math.cos(angle), h / 2 + r * Math.sin(angle));
                pen.rotate(angle);
                pen.beginPath();
                pen.moveTo(-11, -8);
                pen.lineTo(0, 0);
                pen.lineTo(-11, 8);
                pen.stroke();
                pen.restore();
            }
            if (marked)
                pen.setLineDash([]);
            pen.globalAlpha = 1;
            pen.lineWidth = 1;
        }
        recordFrame?.();
    }
    const actions = skyActions({ config, enabled, site: () => hasSite ? site : null, setSite, terrain: () => activeTerrain, setTerrain, track, save: flushState,
        theme: async (id) => {
            if (id === config.theme.active)
                return;
            const layer = el('plates').cloneNode(false);
            const next = await loadPlates(layer, catalog, config.theme.entries[id].manifest, () => { dirty = true; });
            const nextArt = artLayer(figures.filter(f => !next.ids.has(f.id)));
            el('plates').replaceWith(layer);
            config.theme.active = id;
            plates = next;
            drawArt = nextArt;
            artIds = new Set([...plates.ids, ...figures.map(f => f.id)]);
            dirty = true;
        },
        redraw: () => { dirty = true; }, time: ms => clock.setOffset((ms - Date.now()) / 60000), now: clock.now, reference: details,
        details: id => {
            const target = targets.get(id);
            if (!target || !details?.has(id))
                return false;
            selectTarget(target, true);
            return true;
        } });
    if (enabled('skyTools'))
        Object.assign(window, { xunxingTool: skyController({
                enabled, targets, findGaia, night, speed: clock.setRate, live: clock.live,
                extra: (name, args) => name.startsWith('sky_tour') ? tour.run(name, args) : actions.extra(name, args),
                scene: () => ({ site: hasSite ? site : null, ms: clock.now(), view, fov, width: sky.clientWidth, height: sky.clientHeight,
                    stereographic, stars: catalog.stars, planets, regions, visible, firstYear: config.time.firstYear, lastYear: config.time.lastYear,
                    sunBelow: config.features.skyTools.sunBelow ?? config.features.weather?.sunBelow ?? 12 }),
                state: () => ({
                    azimuth: view.az, altitude: view.alt, fov, minFov: config.view.minFov, maxFov: config.view.maxFov,
                    tour: tour?.status() ?? null, selected: selected?.[0] ?? null, following, trackingTarget, night: redLight,
                    hasSite, time: new Date(clock.now()).toISOString(), rate: clock.rate(),
                    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, display: actions.appearance()
                }),
                stopTracking: stopMotion,
                zoom: setZoom,
                center: (star, tracking = false) => {
                    selectTarget(star, false);
                    if (tracking)
                        setTargetTracking(true);
                    // Resolve against the current simulation time before reporting the new view.
                    motion = undefined;
                    draw(performance.now());
                    const direction = directions.get(star[0]);
                    if (direction)
                        view = { ...direction };
                    dirty = true;
                },
                view: (az, alt, zoom) => {
                    tour?.exit();
                    holdField = false;
                    lens.reset();
                    zoomTarget = undefined;
                    track(false);
                    details?.show('');
                    view = { az: wrap(az), alt };
                    fov = zoom;
                    dirty = true;
                }
            }) });
    function frame(time) { draw(time); requestAnimationFrame(frame); }
    requestAnimationFrame(frame);
}
start().catch(err => { report(language(navigator.languages).messages.loadError + ' · ' + String(err)); });
