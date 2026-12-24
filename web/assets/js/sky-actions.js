import { cities, normalizeCity } from './cities.js';
import { skyWeather } from './weather.js';
import { validSite } from './sky.js';
const layers = { names: ['constellationNames', 'centerNames'], lines: ['lines', 'centerLines'], art: ['art', 'centerArt'], boundaries: ['boundaries', 'centerBoundaries'] };
const node = (id) => document.getElementById(id);
const lookup = (s) => cities.find(([zh, en]) => [zh, en].some(n => normalizeCity(n) === normalizeCity(s)));
const disabled = (feature) => ({ error: 'feature_disabled', feature });
function gps(timeout) {
    return new Promise(resolve => {
        const timer = setTimeout(() => finish(null), timeout + 5000);
        function finish(site) {
            clearTimeout(timer);
            window.removeEventListener('fix', fix);
            window.removeEventListener('gpsStatus', status);
            resolve(site);
        }
        function fix(e) { finish(e.detail); }
        function status(e) { if (e.detail.key !== 'gpsWaiting')
            finish(null); }
        window.addEventListener('fix', fix);
        window.addEventListener('gpsStatus', status);
        window.FieldSky.gps();
    });
}
export function skyActions(c) {
    const { config, enabled } = c;
    const overrides = new Map();
    const visible = (key, initial = true) => enabled(key) && (overrides.get(key) ?? initial);
    // An explicit switch applies to all names. Only automatic labels start hidden.
    const autoStarNames = () => visible('starNames', config.features.starNames?.initial === true);
    function setVisible(key, on) {
        overrides.set(key, on);
        if (key === 'ecliptic' && enabled(key))
            config.features.ecliptic.initial = on;
        if (key === 'ground' || key === 'ecliptic')
            node(key).setAttribute('aria-pressed', String(visible(key)));
        c.redraw();
    }
    const showGround = (on) => setVisible('ground', on);
    showGround(config.features.ground?.initial !== false);
    node('ground').onclick = () => showGround(!visible('ground'));
    setVisible('ecliptic', config.features.ecliptic?.initial !== false);
    node('ecliptic').onclick = () => {
        setVisible('ecliptic', !visible('ecliptic'));
        c.save();
    };
    const cityName = () => {
        const site = c.site();
        return cities.find(([, , lat, lon]) => lat === site?.lat && lon === site.lon)?.[0] ?? null;
    };
    const home = { speed: 'speed', follow: 'follow', tools: 'tools-menu', graphics: 'graphics-menu', readout: 'readout' };
    function restoreHome() {
        const changed = Object.values(home).filter(id => node(id).hasAttribute('data-ai-hidden'));
        for (const id of changed)
            node(id).removeAttribute('data-ai-hidden');
        if (changed.length)
            document.querySelector('main').dispatchEvent(new Event('skyDock'));
        return changed.length > 0;
    }
    function appearance() {
        return { iconRow: config.layout.iconLayout !== 'free', iconLayout: config.layout.iconLayout, city: cityName(), theme: config.theme.active, themes: Object.keys(config.theme.entries), artOpacity: config.artOpacity,
            hiddenControls: Object.entries(home).filter(([, id]) => node(id).hasAttribute('data-ai-hidden')).map(([key]) => key),
            accent: config.interface?.accent, opacity: config.glassOpacity, blur: config.glassBlurPx,
            brightness: Number(node('brightness').value), magnitude: Number(node('magnitude').value),
            terrain: c.terrain(), music: node('music').getAttribute('aria-pressed') === 'true',
            starNames: autoStarNames(),
            ...Object.fromEntries(['ground', 'directions', 'ecliptic', 'atmosphere', 'milkyWay', 'colorStars'].map(key => [key, visible(key)])),
            layers: Object.fromEntries(Object.entries(layers).map(([key, [all, center]]) => [key,
                document.getElementById(center)?.matches(':checked') ? 'center' : document.getElementById(all)?.matches(':checked') ? 'all' : 'off'])) };
    }
    async function extra(name, args) {
        const a = args;
        switch (name) {
            case 'sky_cities': return { cities: cities.map(([zh, en]) => [zh, en]) };
            case 'sky_weather': {
                if (!enabled('weather'))
                    return disabled('weather');
                const city = lookup(a.city);
                const site = city ? { lat: city[2], lon: city[3] } : a.city === 'current' ? c.site() : null;
                if (!site)
                    return { error: a.city === 'current' ? 'location_required' : 'unknown_city' };
                return { city: city?.[0] ?? cityName(), ...await skyWeather(site, config.features.weather) };
            }
            case 'sky_gps':
            case 'sky_city':
            case 'sky_coordinates': {
                if (!enabled('location'))
                    return disabled('location');
                let site;
                if (name === 'sky_city') {
                    const city = lookup(a.city);
                    if (!city)
                        return { error: 'unknown_city' };
                    site = { lat: city[2], lon: city[3] };
                }
                else if (name === 'sky_gps') {
                    if (!enabled('gps') || !window.FieldSky?.gps)
                        return disabled('gps');
                    site = await gps(config.native.gpsTimeoutMs);
                }
                else
                    site = { lat: Number(a.lat), lon: Number(a.lon) };
                if (!validSite(site))
                    return { error: 'location_unavailable' };
                c.setSite(site);
                c.save();
                return { hasSite: true, city: cityName() };
            }
            case 'sky_shift': {
                const ms = c.now() + Number(args.minutes) * 60000;
                const year = new Date(ms).getFullYear();
                if (!Number.isFinite(year) || year < config.time.firstYear || year > config.time.lastYear)
                    return { error: 'time_out_of_range' };
                if (args.minutes !== 0)
                    c.time(ms);
                return { time: new Date(c.now()).toISOString(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone };
            }
            case 'sky_time': {
                if (!enabled('time'))
                    return disabled('time');
                const d = new Date(a.localTime);
                if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(a.localTime) || !Number.isFinite(+d) ||
                    d.getFullYear() < config.time.firstYear || d.getFullYear() > config.time.lastYear ||
                    new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16) !== a.localTime)
                    return { error: 'invalid_local_time' };
                c.time(+d);
                return { localTime: a.localTime };
            }
            case 'sky_home': {
                for (const [key, id] of Object.entries(home)) {
                    if (a.icon === 'all' || key === a.icon)
                        node(id).toggleAttribute('data-ai-hidden', args.show === false);
                }
                document.querySelector('main').dispatchEvent(new Event('skyDock'));
                return appearance();
            }
            case 'sky_layout':
                node('dock-' + a.mode).click();
                return appearance();
            case 'sky_dock':
                if ((config.layout.iconLayout !== 'free') !== args.on)
                    node(args.on ? 'dock-bottom' : 'dock-free').click();
                return appearance();
            case 'sky_theme':
                if (!enabled('art'))
                    return disabled('art');
                if (!Object.hasOwn(config.theme.entries, a.theme))
                    return { error: 'unknown_theme' };
                try {
                    await c.theme(a.theme);
                }
                catch {
                    return { error: 'theme_unavailable' };
                }
                break;
            case 'sky_layer': {
                if (!enabled('constellations'))
                    return disabled('constellations');
                const [all, center] = layers[a.layer];
                const id = a.mode === 'center' ? center : a.mode === 'all' ? all : all + 'Off';
                const radio = document.getElementById(id);
                if (!radio)
                    return disabled(id);
                radio.click();
                break;
            }
            case 'sky_adjust': {
                const value = Number(a.value);
                if (a.setting === 'artOpacity') {
                    if (!enabled('art'))
                        return disabled('art');
                    if (value < 0 || value > 1)
                        return { error: 'out_of_range' };
                    config.artOpacity = value;
                    document.documentElement.style.setProperty('--art-opacity', String(value));
                    c.redraw();
                }
                else if (a.setting === 'opacity' || a.setting === 'blur') {
                    if (value < 0 || value > (a.setting === 'opacity' ? 1 : 24))
                        return { error: 'out_of_range' };
                    if (a.setting === 'opacity')
                        config.glassOpacity = value;
                    else
                        config.glassBlurPx = value;
                    document.documentElement.style.setProperty('--glass-' + a.setting, value + (a.setting === 'blur' ? 'px' : ''));
                }
                else {
                    if (!enabled(a.setting))
                        return disabled(a.setting);
                    const input = node(a.setting);
                    if (value < Number(input.min) || value > Number(input.max))
                        return { error: 'out_of_range' };
                    input.value = String(value);
                    input.dispatchEvent(new Event('input'));
                }
                break;
            }
            case 'sky_accent':
                if (!/^#[0-9a-f]{6}$/i.test(a.color))
                    return { error: 'invalid_color' };
                (config.interface ?? (config.interface = {})).accent = a.color;
                document.documentElement.style.setProperty('--accent', a.color);
                break;
            case 'sky_move': {
                if (!enabled('menuDrag'))
                    return disabled('menuDrag');
                const key = a.icon, icon = config.layout.icons?.[key];
                const el = node(['tools', 'graphics'].includes(key) ? key + '-menu' : key);
                if (!icon || el.hidden)
                    return disabled(key);
                if (config.layout.iconLayout !== 'free')
                    node('dock-free').click();
                const previous = { ...icon }, before = el.style.cssText;
                icon.xPercent = Number(a.x);
                icon.yPercent = Number(a.y);
                el.dispatchEvent(new Event('skyLayout'));
                const rect = el.getBoundingClientRect();
                for (const other of Array.from(document.querySelectorAll('.corner,.shortcut'))) {
                    if (other.hidden || other === el)
                        continue;
                    const r = other.getBoundingClientRect();
                    if (Math.abs(rect.left - r.left) < 44 && Math.abs(rect.top - r.top) < 44) {
                        delete icon.xPercent;
                        delete icon.yPercent;
                        Object.assign(icon, previous);
                        el.style.cssText = before;
                        el.dispatchEvent(new Event('skyLayout'));
                        return { error: 'icon_overlap' };
                    }
                }
                c.save();
                return { icon: key, x: icon.xPercent, y: icon.yPercent };
            }
            case 'sky_switch': {
                const key = a.feature, on = args.on === true;
                if (!enabled(key))
                    return disabled(key);
                if (key === 'follow') {
                    if (!window.FieldSky)
                        return { error: 'sensor_unavailable' };
                    c.track(on);
                    return { following: on };
                }
                if (key === 'music') {
                    if (appearance().music !== on)
                        node('music').click();
                }
                else
                    setVisible(key, on);
                break;
            }
            case 'sky_terrain': {
                if (!enabled('ground') || !enabled('terrain'))
                    return disabled('terrain');
                const error = await c.setTerrain(a.terrain);
                if (error)
                    return { error };
                showGround(true);
                break;
            }
            case 'sky_details':
            case 'sky_read':
            case 'sky_guides':
            case 'sky_guide': {
                if (!enabled('objectDetails'))
                    return disabled('objectDetails');
                if (!c.reference)
                    return { error: 'catalog_unavailable' };
                if (name === 'sky_details')
                    return c.details(a.id) ? { opened: a.id } : { error: 'no_entry' };
                if (name === 'sky_read')
                    return c.reference.read(a.id) ?? { error: 'no_entry' };
                if (config.features.objectDetails.showGuide === false)
                    return disabled('objectDetails.showGuide');
                if (name === 'sky_guides')
                    return { matches: c.reference.findGuides(a.query) };
                const guide = c.reference.read(a.id)?.guide;
                if (!guide)
                    return { error: 'no_guide' };
                if (!c.details(a.id) || !c.reference.highlightGuide(a.id))
                    return { error: 'guide_unavailable' };
                return { opened: a.id, guide };
            }
            case 'sky_panel': {
                const id = { time: 'speed', location: 'place', weather: 'weather', starVerse: 'verse-control', search: 'search',
                    constellations: 'constellations', graphics: 'graphics-menu', tools: 'tools-menu' }[a.panel];
                const target = node(id);
                if (target.hidden)
                    return disabled(a.panel);
                if (a.panel === 'tools' || a.panel === 'graphics' || a.panel === 'constellations') {
                    const chat = node('chat-editor');
                    if (chat.open)
                        chat.close();
                }
                restoreHome();
                const menu = target.closest('details');
                if (menu)
                    menu.open = true;
                if (!target.matches('details'))
                    target.click();
                return { opened: a.panel };
            }
            default: return { error: 'unknown_tool' };
        }
        c.save();
        return appearance();
    }
    return { visible, autoStarNames, appearance, extra, restoreHome, showGround };
}
