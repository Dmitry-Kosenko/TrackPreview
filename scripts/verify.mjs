import assert from 'node:assert/strict'
import { readFileSync, readdirSync, lstatSync } from 'node:fs'
import { join } from 'node:path'
import config from '../addon.config.mjs'

const read = file => readFileSync(file, 'utf8')
const pkg = JSON.parse(read('package.json'))
assert.equal(pkg.version, config.version)
assert.equal(pkg.author, config.author)
assert.match(read('CHANGELOG.md'), new RegExp('^## '+config.version.replaceAll('.', '\\.')+'$', 'm'))
assert.ok(config.author && config.name && config.id && config.description)
assert.equal(config.allowedUrls.length,0)
const media = [...new Set([config.image, config.libraryLogo, config.banner, 'Assets/play.png'])]
for (const file of media) {
  assert.match(file,/^Assets\/[\w-]+\.png$/)
  const png=readFileSync(join('addon', file))
  assert.equal(png.readUInt32BE(0),0x89504e47)
  if (file === 'Assets/play.png') assert.equal(png[25],6,'Expected an RGBA play icon')
  const w=png.readUInt32BE(16), h=png.readUInt32BE(20)
  assert.ok(h>0 && (file===config.banner ? w>h : w===h))
}
const names=['coverAction','blankAction','resumeAfter','showMissingHint']
const schema=read('src/settings.ts')
for(const name of names)assert.ok(schema.includes(name+':'),name)
assert.ok(read('addon/README.md').includes(config.name))
assert.ok(read('PUBLICATION.md').includes(config.author))
assert.ok(!/(__reactFiber|pulsesyncApi|eval\()/.test(read('src/preview.mjs')))
console.log('Source checks passed:',config.name,config.version)
if(!process.argv.includes('--source')){
  const dir=join('dist',config.directoryName)
  const manifest=JSON.parse(read(join(dir,'metadata.json')))
  assert.equal(manifest.type,'web-addon')
  assert.equal(manifest.author,config.author)
  for(const k of ['id','name','version','image','libraryLogo','banner'])assert.equal(manifest[k],config[k],k)
  const fields=manifest.settings.sections.flatMap(s=>s.items.map(i=>i.id))
  for(const name of names)assert.ok(fields.includes(name),name)
  const allowed=new Set(['metadata.json','README.md','script.js','script.css',...media])
  for(const entry of readdirSync(dir,{recursive:true})){
    const path=entry.replaceAll('\\','/')
    const file=lstatSync(join(dir,entry))
    if(file.isDirectory() && path==='Assets')continue
    assert.ok(file.isFile() && allowed.has(path) && file.size>0,path)
  }
  for(const file of ['README.md','script.js',...media])assert.ok(lstatSync(join(dir,file)).size>0)
  console.log('Distribution checks passed:',dir)
}
