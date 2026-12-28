import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import config from '../addon.config.mjs'

const read = file => readFileSync('dist/' + config.directoryName + '/' + file,'utf8')
const manifest = JSON.parse(read('metadata.json'))
const host = {apiVersion:1, capabilities:manifest.requirements.capabilities, React:{}}
const styles = new Set()
const document = {
  createElement:()=>({remove(){styles.delete(this)}}),
  head:{append:style=>styles.add(style)}
}
class Image {
  set src(value){this.url=value;this.onload()}
  get src(){return this.url}
}
const context = {__PULSESYNC_WEB_HOST__:host, document, Image, console, clearInterval, setInterval}
context.window = context
runInNewContext(read('script.js'),context,{timeout:2000})
assert.equal(context.__PULSESYNC_ADDON_QUEUE__.length,1)
const definition = context.__PULSESYNC_ADDON_QUEUE__[0](host)
assert.equal(definition.id,manifest.id)
const clicks = new Set(), subscriptions = new Set()
for(let i=0;i<2;i++) {
  const cleanup=[]
  const stop = await definition.activate({
    id:manifest.id, addonId:manifest.id, logger:console,
    assets:{url:name=>'http://localhost:2007/assets/'+name},
    settings:{
      getCurrent:()=>({}),
      onChange(fn){subscriptions.add(fn);return ()=>subscriptions.delete(fn)}
    },
    onCleanup(fn){cleanup.push(fn)},
    listen(target,event,fn,opts){
      assert.equal(event,'click')
      assert.equal(opts.capture,true)
      clicks.add(fn)
      cleanup.push(()=>clicks.delete(fn))
    }
  })
  assert.equal(clicks.size,1)
  assert.equal(styles.size,1)
  assert.match([...styles][0].textContent,/play\.png/)
  assert.ok([...styles][0].textContent.includes('center / 75% 75% no-repeat'))
  assert.equal(subscriptions.size,2)
  assert.match([...styles][0].textContent, /:not\(:has\(\[data-test-id="TRAILER_BUTTON"\]/)
  assert.match([...styles][0].textContent, /clip-path: polygon/)
  assert.doesNotMatch([...styles][0].textContent, /У этого трека нет трейлера/)
  for(const fn of subscriptions) fn({coverAction:'native'})
  assert.doesNotMatch([...styles][0].textContent, /clip-path: polygon/)
  await stop()
  for(const fn of cleanup.reverse()) fn()
  assert.equal(styles.size,0)
  assert.equal(clicks.size+subscriptions.size,0)
}
console.log('Built WebHost bundle: two activation and cleanup cycles passed')
