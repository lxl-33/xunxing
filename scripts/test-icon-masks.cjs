const assert=require('node:assert/strict')
const fs=require('node:fs')
const {chromium}=require('playwright-core')

async function test(){
    const browser=await chromium.launch({channel:'chrome'})
    try{
        const page=await browser.newPage()
        const ids=['search','music-choose','place','time-toggle','follow','constellations',
            'appearance-settings','ecliptic','terrain-control','view-mode','constellation-back',
            'appearance-back','boundaries','weather','verse-control','target-name','gps','dock-toggle']
        const css=['style','observation','dock'].map(name=>fs.readFileSync('web/assets/'+name+'.css','utf8')).join('\n')
        for(const legacy of [true,false]){
            // Simulate a WebView that ignores unprefixed mask declarations.
            const styles=legacy?css.replace(/(?<![-\w])mask\s*:/g,'unsupported-mask:'):css.replace(/-webkit-mask\s*:/g,'unsupported-mask:')
            await page.setContent('<style>'+styles+'</style>'+ids.map(id=>'<button id="'+id+'">Test</button>').join(''))
            const squares=await page.evaluate(ids=>ids.filter(id=>{
                const icon=getComputedStyle(document.getElementById(id),'::before')
                return !icon.webkitMaskImage.includes('data:image/svg+xml') ||
                    icon.webkitMaskSize!=='contain'||icon.webkitMaskRepeat!=='no-repeat'
            }),ids)
            assert.deepEqual(squares,[],legacy?'Missing WebKit masks':'Missing standard masks')
        }
    }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
