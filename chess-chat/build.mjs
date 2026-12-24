import { build } from 'esbuild'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
const read = path => readFile(path, 'utf8')
const { outputFiles } = await build({
  entryPoints:['app.mjs'], bundle:true, minify:true, write:false, target:'es2022', legalComments:'none'
})
const js = outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
const html = (await read('template.html'))
  .replace('/*CSS*/', await read('style.css'))
  .replace('/*JS*/', () => js)
const license = await read('node_modules/chess.js/LICENSE')
await mkdir('build', { recursive:true })
await writeFile('build/棋叙.html', html + '\n<!-- chess.js\n' + license + '\n-->\n')
