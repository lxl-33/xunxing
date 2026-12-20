const english = {
    interfaceStyle: 'Interface style', mist: 'Mist', prince: 'Prince', displayColor: 'Colors', natural: 'Natural', skyTint: 'Theme', followTerrain: 'Match landscape to theme',
    dockToggle: 'Auto arrange', dockFree: 'Free layout', dockBottom: 'Bottom row', dockTop: 'Top row', dockLeft: 'Left column', dockRight: 'Right column', aiChat: 'Chat with Fomalhaut (AI)', chatName: 'Fomalhaut', chatMotto: 'Alone in the southern sky, I shine.',
    tourOverview: '{title} · Follow the gold outline from {name}. Tap Next to center on Procyon.',
    tourName: 'Sky tour', tourStarted: '{title} · First stop: {name}. Tap Next to continue.', tourFailed: 'Could not start the tour. Check that tours and search are enabled.',
    foxName: 'Reynard', foxMotto: 'I never lie. Even the crow believed me.', foxHint: 'Who bought the Moon, Reynard?', foxLabel: 'Chat with Reynard (AI)',
    catName: 'Dorami', catMotto: 'I packed melon bread. Let’s go stargazing!', catHint: 'Dorami, which star should we look for first tonight?', catLabel: 'Chat with Dorami (AI)',
    dongpoName: 'Su Dongpo', dongpoMotto: 'East flows the river,\nits waves sweeping away\nthe heroes of ages past.', dongpoHint: 'When did the Moon first shine?', dongpoLabel: 'Chat with Su Dongpo (AI)',
    dongpoRiver: 'What did you see at Red Cliff?', dongpoMoon: 'When will the Moon rise tonight?', dongpoLetter: 'Who were you missing that night?',
    chatSend: 'Send', chatThinking: 'Thinking…', chatBright: 'Give me a star riddle tonight', chatBelt: 'Where does Orion’s Belt point?', chatMoonrise: 'Take me to the next moonrise', chatStory: 'Why do Shen and Shang miss each other?', chatTwinkle: 'Show me light older than Grandpa', chatSaturn: 'Would Saturn float in an ocean?', chatHint: 'Which southern light is yours?',
    chatReset: 'New chat',
    chatPrivacy: 'Cloud AI shares your conversation and relevant sky map data with DeepSeek.',
    chatOffline: 'Could not connect to AI. Check your internet connection and try again.', chatSetup: 'Configure the local AI model and key on your computer first.',
    chatClock: 'Your device clock is out of sync. Turn on automatic date and time, then try again.',
    chatAuth: 'Could not verify this device. Update the app and try again.',
    chatDaily: 'This device has reached its daily question limit. You can ask again at midnight Beijing time (UTC+8).',
    chatRate: 'Too many requests.', chatLimit: 'The AI service has reached its usage limit.', chatBusy: 'The AI service is busy.',
    chatRetry: ' Try again {time}.', chatLater: ' Please try again later.',
    chatFailed: 'AI could not answer. Please try again later.', chatPaused: 'Sky control stopped while the app was hidden.',
    hourBack: '−1 h', hourNext: '+1 h', speedCustom: 'Custom',
    speed: 'Time speed', speedPlaces: 'Thousands,Hundreds,Tens,Ones', speedApply: 'Apply', speedPause: 'Pause',
    speedForward: 'Forward', speedReverse: 'Reverse',
    terrain: 'Landscape', yangtze: 'Yangtze River', cabin: 'Prairie cabin', sahara: 'Sahara Desert', sakura: 'Cherry Blossom Town', terrainError: 'Could not load landscape', starVerse: 'Star verse', customVerse: 'Custom', verseCount: '{count} selected', verseHint: 'Choose one or more styles. A style is picked at random each time.', applyVerse: 'Apply and preview', chinesePoets: 'Chinese poets', foreignPoets: 'Non-Chinese poets', weather: 'Weather', refresh: 'Refresh', tools: 'Tools', graphics: 'Layers', constellations: 'Constellations', back: 'Back', layerOff: 'Off', layerCenter: 'Center', layerAll: 'All', constellationNames: 'Names', boundaries: 'Borders', art: 'Art', time: 'Observing time', localTime: 'Local date and time', scrub: 'Timeline', earlier: '−{hours} h', present: 'Drag to shift time', later: '+{hours} h', live: 'Back to now',
    limit: 'Magnitude limit', fewer: 'brightest only', more: 'all catalog stars', filtered: 'Hidden by star filter', brightness: 'Sky brightness', appName: 'Xunxing', sky: 'Live sky map', place: 'Observing site',
    galaxies: 'Galaxies', nebulae: 'Nebulae', clusters: 'Clusters',
    close: 'Close', search: 'Search objects', placeholder: 'Name, M, NGC, HIP or Gaia ID',
    trackTarget: 'Center and track {name}', stopTracking: 'Stop tracking {name}', tracking: 'Tracking',
    freeView: 'Explore the sky', follow: 'Follow phone', night: 'Red light', music: 'Background music', musicError: 'Cannot play music', lines: 'Lines',
    lat: 'Latitude (N +)', lon: 'Longitude (E +)',
    chooseCity: 'Choose a city', cityQuery: 'Search offline cities', noCity: 'No matching city. Go back to enter coordinates.', chooseTerrain: 'Choose landscape', manualSite: 'Custom site', changeCity: 'Change city', gps: 'Use GPS', useSite: 'Use this location', manual: 'Enter your coordinates manually.',
    gpsTimeout: 'GPS timed out. Enter your coordinates manually.',
    gpsUnavailable: 'GPS is unavailable. Enter your coordinates manually.',
    gpsWaiting: 'Waiting for a GPS fix…', gpsPermission: 'Choose a city, enter coordinates or allow precise location.',
    gpsOff: 'GPS is off.', noSensor: 'Orientation sensor unavailable. Drag to explore.',
    drag: 'Drag the sky map to explore.', calibrate: 'Move away from metal and move the phone in a figure eight to calibrate the compass.',
    noResults: 'No match in the offline catalog', north: 'N', east: 'E', south: 'S', west: 'W',
    azimuth: 'Azimuth', altitude: 'Altitude', below: 'Below the horizon', loadError: 'Could not load the sky map'
};
const chinese = {
    interfaceStyle: '界面风格', mist: '浮光', prince: '小王子', displayColor: '显示配色', natural: '原色', skyTint: '随主题', followTerrain: '地景随主题',
    dockToggle: '自动重排', dockFree: '自由排版', dockBottom: '底部横排', dockTop: '顶部横排', dockLeft: '左侧竖排', dockRight: '右侧竖排', aiChat: '与北落师门对话（AI）', chatName: '北落师门', chatMotto: '孤悬南天，独自明亮。',
    tourOverview: '先看「{title}」全景，沿金线从{name}出发。点「下一站」移到南河三。',
    tourName: '星际游览', tourStarted: '{title} · 第一站是{name}。点「下一站」继续。', tourFailed: '暂时无法开始游览，请检查星际游览和搜索是否开启。',
    foxName: '列那狐', foxMotto: '我从不骗人。上回那只乌鸦也信了。', foxHint: '列那狐，你又把月亮卖给谁了？', foxLabel: '与列那狐对话（AI）',
    catName: '哆啦美', catMotto: '菠萝面包带好啦，咱们去看星星吧！', catHint: '哆啦美，今晚从哪颗星开始找？', catLabel: '与哆啦美对话（AI）',
    dongpoName: '苏东坡', dongpoMotto: '大江东去，浪淘尽，\n千古风流人物。', dongpoHint: '明月几时有？', dongpoLabel: '与苏东坡对话（AI）',
    dongpoRiver: '赤壁那晚，你看见了什么？', dongpoMoon: '今晚月亮几点升起？', dongpoLetter: '中秋那晚，你在想谁？',
    chatSend: '发送', chatThinking: '正在思考…', chatBright: '挑颗今晚的星，给我出道谜', chatBelt: '顺着猎户腰带，能走到哪颗星？', chatMoonrise: '把时间拨到下次月出，陪我看', chatStory: '带我看看参和商为何难相见', chatTwinkle: '哪颗星的光比我爷爷还老？', chatSaturn: '如果土星掉进海里，会浮起来吗？', chatHint: '你住在南天的哪一盏灯里？',
    chatReset: '新对话',
    chatPrivacy: '使用云端 AI 时，DeepSeek 会收到对话和相关星图信息。',
    chatOffline: '无法连接 AI，请检查网络后重试。', chatSetup: '请先在电脑的本地配置页填写模型和密钥。',
    chatClock: '设备时间有误，请开启自动设置日期和时间后重试。',
    chatAuth: '设备验证失败，请更新应用后重试。',
    chatDaily: '这台设备今天的提问次数已用完，北京时间次日零点恢复。',
    chatRate: '请求过于频繁。', chatLimit: 'AI 服务已达到使用上限。', chatBusy: 'AI 服务正忙。',
    chatRetry: '请{time}重试。', chatLater: '请稍后再试。',
    chatFailed: 'AI 暂时无法回答，请稍后再试。', chatPaused: '应用已切到后台，星图操作已停止。',
    hourBack: '−1 时', hourNext: '+1 时', speedCustom: '自定义',
    speed: '时间倍速', speedPlaces: '千,百,十,个', speedApply: '应用', speedPause: '暂停',
    speedForward: '前进', speedReverse: '后退',
    terrain: '地景', yangtze: '长江暮色', cabin: '草原木屋', sahara: '撒哈拉沙漠', sakura: '樱花小镇', terrainError: '地景加载失败', starVerse: '星语', customVerse: '自定义', verseCount: '已选 {count} 种', verseHint: '可多选，每次随机显示一种风格的星语。', applyVerse: '确定并预览', chinesePoets: '中国诗人', foreignPoets: '外国诗人', weather: '天气', refresh: '刷新', tools: '工具', graphics: '图层', constellations: '星座', back: '返回', layerOff: '关闭', layerCenter: '居中', layerAll: '全部', constellationNames: '名称', boundaries: '边界', art: '插画', time: '观测时间', localTime: '本地日期和时间', scrub: '时间轴', earlier: '−{hours} 小时', present: '滑动调时', later: '+{hours} 小时', live: '回到现在',
    galaxies: '星系', nebulae: '星云', clusters: '星团',
    limit: '最暗可见星等', fewer: '仅最亮恒星', more: '全部恒星', filtered: '已被星等设置隐藏', brightness: '天空亮度', appName: '寻星', sky: '实时星图', place: '观测地点', close: '关闭', search: '搜索天体', placeholder: '名称、M、NGC、HIP 或 Gaia 编号',
    trackTarget: '居中并跟踪{name}', stopTracking: '停止跟踪{name}', tracking: '跟踪中',
    freeView: '自由观测', follow: '举机跟随', night: '红光夜视', music: '背景音乐', musicError: '音乐播放失败', lines: '线条', lat: '纬度（北纬为正）', lon: '经度（东经为正）',
    chooseCity: '选择城市', cityQuery: '离线搜索城市名或拼音', noCity: '未找到城市，可返回输入经纬度。', chooseTerrain: '选择地景', manualSite: '自定坐标', changeCity: '更换城市', gps: '卫星定位', useSite: '使用此地点', manual: '请手动输入经纬度。', gpsTimeout: '卫星定位超时，请手动输入地点。',
    gpsUnavailable: '卫星定位不可用，请手动输入地点。', gpsWaiting: '正在获取卫星定位…', gpsPermission: '可选择城市、输入经纬度或授予精确位置权限。',
    gpsOff: '卫星定位已关闭。', noSensor: '方向传感器不可用，请拖动星图。', drag: '当前设备可拖动星图找星。',
    calibrate: '罗盘精度低，请远离金属并做 8 字校准。', noResults: '离线星表中未找到', north: '北', east: '东', south: '南', west: '西',
    azimuth: '方位', altitude: '高度', below: '地平线下', loadError: '星图加载失败'
};
const supported = {
    en: { tag: 'en', messages: english, name: s => s[5] || s[0] },
    zh: { tag: 'zh-Hans', messages: chinese, name: s => s[4] || s[5] || s[0] }
};
export function language(preferences) {
    for (const tag of preferences) {
        const code = tag.toLowerCase().split('-')[0];
        if (Object.hasOwnProperty.call(supported, code))
            return supported[code];
    }
    return supported.en;
}
