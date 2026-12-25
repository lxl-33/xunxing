// Encode a four-second travelling glint over the finished transparent painting.
// Run from the repository root with Node.js and ImageMagick.
import {execFileSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'

const side = 600
const pixels = execFileSync('convert', [
    'artwork/glass/Cyg.png', '-resize', '600x600', '-background', 'none',
    '-gravity', 'NorthWest', '-extent', '600x600-4-9', '-depth', '8', 'rgba:-'
], {maxBuffer: 2e6})
const frames = Buffer.alloc(pixels.length * 40)
for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i+3] < 120) continue
    const x = (i/4) % side, y = Math.floor(i/4/side)
    const phase = x/760 + y/1200
    for (let t = 0; t < 40; t++) {
        const pulse = (.5 + .5*Math.cos(2*Math.PI*(t/40 - phase)))**10
        const j = t*pixels.length + i
        for (let c = 0; c < 3; c++) {
            const v = pixels[i+c]
            frames[j+c] = Math.round(v*(.92 + .08*pulse) + (255-v)*pulse*v/950)
        }
        frames[j+3] = 255
    }
}
const gif = execFileSync('convert', [
    '-delay','10','-dispose','Background','-size','600x600','-depth','8',
    'rgba:-','+dither','-colors','255','-loop','0','gif:-'
], {input:frames, maxBuffer: 10e6})
writeFileSync('web/assets/themes/glass/Cyg.gif', gif)
