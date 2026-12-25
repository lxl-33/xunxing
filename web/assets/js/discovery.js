// J2000 degrees. These records describe directions, never synthetic points of light.
export const discoveries = [
    {
        id: 'WOH G64', ra: 73.793848, dec: -68.341672,
        terms: ['最大', '半径最大', '体积最大', 'largest', 'biggest', '红超巨星'],
        zh: '按半径看，大麦哲伦星系的 WOH G64 是极大的红超巨星之一。2009 年一项研究估算其半径约为太阳的 1540 倍。尘埃和延展的大气让边界难以确定，不能据此断定它排名第一。图中明亮的椭圆是包围它的尘埃茧。',
        en: 'One 2009 study estimated a radius of 1,540 Suns for this red supergiant. Its extended atmosphere and dust make a definitive ranking difficult. The bright oval traces the surrounding dust cocoon.',
        sources: ['https://arxiv.org/abs/0903.2260', 'https://arxiv.org/abs/2601.02057'],
        photo: 'eso2417a', credit: 'ESO/K. Ohnaka et al.'
    }, {
        id: 'Earendel', ra: 24.3468, dec: -8.4645,
        terms: ['最远', '遥远', 'farthest', 'furthest', 'most distant', 'WHL0137-LS', '厄伦德尔'],
        zh: '前景星系团像一枚透镜，把日出弧中的一个光点放大了。箭头所指的 Earendel 曾被认为是最遥远的单星候选之一。但韦布的光谱也符合紧密星团的解释，单星身份仍有争议。',
        en: 'A foreground cluster magnifies the Sunrise Arc. The arrow marks Earendel, a candidate for the most distant individual star. Webb spectra also fit a compact star cluster, so its identity remains uncertain.',
        sources: ['https://doi.org/10.1038/s41586-022-04449-y', 'https://arxiv.org/abs/2507.05483'],
        photo: 'heic2203b', credit: 'NASA, ESA, B. Welch (JHU), D. Coe (STScI), A. Pagan (STScI)'
    }, {
        id: 'VFTS 682', ra: 84.731343, dec: -69.074114,
        terms: ['孤独', '孤单', '孤立', '寂寞', 'lonely', 'loneliest', 'isolated'],
        zh: '“最孤独”没有公认的排名。图中央的 VFTS 682 是一颗远离密集星团的大质量恒星。右下方是年轻星团 R136，两者在天空中的投影距离约为 90 光年。它可能曾从那里被抛出。看起来孤单和空间上远离邻星是两回事。',
        en: 'There is no official loneliest star. At centre, the massive VFTS 682 lies about 90 light-years in projection from the young cluster R136 at lower right. It may have been ejected from that cluster.',
        sources: ['https://www.eso.org/public/news/eso1117/'],
        photo: 'eso1117a', credit: 'ESO/M.-R. Cioni/VISTA Magellanic Cloud survey. Acknowledgment: Cambridge Astronomical Survey Unit'
    }
];
export const customId = 'J2000';
export function marker(id, ra, dec, label = id) {
    return [id, ra, dec, Infinity, label, label];
}
export function discover(query) {
    const normalize = (s) => s.toLowerCase().replace(/[\s-]/g, '');
    const q = normalize(query);
    return discoveries.filter(d => q === '*' || q.includes(normalize(d.id)) ||
        d.terms.some(t => q.includes(normalize(t)) && !(t === '最大' && /质量最大|最大质量/.test(q))));
}
export function discoveryPanel(zh, close) {
    const panel = document.createElement('aside');
    panel.id = 'discovery';
    panel.hidden = true;
    panel.setAttribute('aria-live', 'polite');
    document.querySelector('main').append(panel);
    return (star) => {
        panel.scrollTop = 0;
        panel.replaceChildren();
        panel.hidden = Number.isFinite(star[3]);
        if (panel.hidden)
            return;
        const record = discoveries.find(d => d.id === star[0]);
        const dismiss = document.createElement('button');
        dismiss.textContent = '×';
        dismiss.setAttribute('aria-label', zh ? '移除标记' : 'Remove marker');
        dismiss.onclick = close;
        const name = document.createElement('strong');
        name.textContent = star[4];
        const note = document.createElement('small');
        note.textContent = record ? (zh ? '仅标方向 · 肉眼不可见' : 'Direction only · Invisible to the naked eye') :
            'J2000 · ' + star[1].toFixed(4) + '° / ' + star[2].toFixed(4) + '°';
        panel.append(dismiss, name, note);
        if (!record)
            return;
        const info = document.createElement('details');
        const summary = document.createElement('summary');
        summary.textContent = zh ? '观测照片与资料' : 'Observation and notes';
        const image = document.createElement('img');
        image.alt = record.id;
        image.src = 'discovery/' + record.photo + '.jpg';
        const zoom = document.createElement('button');
        zoom.className = 'photo';
        zoom.setAttribute('aria-label', zh ? '放大照片' : 'Enlarge photo');
        zoom.append(image);
        image.onerror = () => { zoom.hidden = true; };
        zoom.onclick = () => {
            const viewer = document.createElement('dialog');
            viewer.id = 'discovery-photo';
            viewer.setAttribute('aria-label', record.id);
            viewer.append(image.cloneNode(), credit.cloneNode(true));
            viewer.onclick = () => viewer.close();
            viewer.onclose = () => { viewer.remove(); zoom.focus(); };
            document.body.append(viewer);
            viewer.showModal();
        };
        const credit = document.createElement('small');
        credit.textContent = record.credit + ' · CC BY 4.0';
        const text = document.createElement('p');
        text.textContent = zh ? record.zh : record.en;
        info.append(summary, zoom, credit, text);
        panel.append(info);
        info.open = true;
    };
}
