import test from 'node:test'
import assert from 'node:assert/strict'
import { activate } from '../src/preview.mjs'
import { rowId, rowControls } from '../src/track-row.mjs'

// Small DOM double for the selectors used by the addon. Unlike the previous
// fixture, children really have ancestors so row ownership can be tested.
function element({tag='div',attrs={},className='',parent,click}={}) {
  const node={tag,attrs,className,parentElement:parent,childNodes:[],isConnected:true,click,
    getAttribute(name){return this.attrs[name]??null},
    matches(q){
      const id=this.attrs['data-test-id']
      if(id==='PAUSE_BUTTON' && q.includes(':not([data-test-id="PAUSE_BUTTON"])'))return false
      if(q.includes('[data-pulsesync-track-id]')&&this.attrs['data-pulsesync-track-id'])return true
      if(id && q.includes('[data-test-id="'+id+'"]'))return true
      if(q.includes('a[href]') && this.tag==='a' && this.attrs.href)return true
      if([...q.matchAll(/\[class\*="([^"]+)"\]/g)].some(m=>this.className.includes(m[1])))return true
      return q.split(',').includes(this.tag)
    },
    closest(q){for(let n=this;n;n=n.parentElement)if(n.matches(q))return n;return null},
    querySelectorAll(q){return this.childNodes.flatMap(n=>[...(n.matches(q)?[n]:[]),...n.querySelectorAll(q)])},
    querySelector(q){return this.querySelectorAll(q)[0]??null},
    contains(el){for(let n=el;n;n=n.parentElement)if(n===this)return true;return false},
    getBoundingClientRect(){return {left:40,top:60,width:32,height:32}}
  }
  parent?.childNodes.push(node)
  return node
}
const attr = id => ({'data-test-id':id})
function trackRow(id,layout='playlist',parent) {
  const album=layout==='album', search=layout==='search', fallback=layout==='fallback'
  const row=element({parent,attrs:album?{...attr('TRACK_ALBUM'),'data-pulsesync-track-id':id}:search?attr('SEARCH_TRACK_CARD'):fallback?{}:{'data-pulsesync-track-id':id},className:search?'SearchTrackCard_root__x':'CommonTrack_root__i6shE'})
  const control=element({parent:row,attrs:album?{}:attr('PLAY_BUTTON_WITH_COVER'),className:album?'PlayButtonWithPosition_root__H5FYg':'PlayButtonWithCover_root__x'})
  const href=search?'/album/track?albumId=100&trackId='+id:'/album/100/track/'+id+'?from=search'
  const title=element({parent:row,tag:'a',attrs:{...attr('TRACK_TITLE'),href}})
  return {row,control,title}
}

function setup(t, playing = true) {
  t.mock.timers.enable({apis:['Date','setInterval'], now:1000})
  let modal, paused = false, track = 'A'
  const prefs = {coverAction:'preview', blankAction:'full', resumeAfter:true, showMissingHint:true}
  const overlays = new Set()
  const overlayElement = () => ({
    style:{},children:[],offsetWidth:200,setAttribute(){},
    append(child){this.children.push(child)},remove(){overlays.delete(this)}
  })
  const log = []
  const button = fn => ({click:fn,getAttribute:()=>null})
  const bar = {createElement:overlayElement, createElementNS:overlayElement,body:{append:node=>overlays.add(node)},
    documentElement:{clientWidth:1200},querySelector(q){
    if(q.includes('TRAILER_MODAL')) return modal
    if(q.includes('PLAYERBAR_DESKTOP')) return button(()=>{playing=!playing;log.push(playing?'resume':'pause')})
  }}
  function show(id) {
    playing=false;paused=false;log.push('preview '+id)
    modal={querySelector(q){
      if(q.includes('TRAILER_ENTITY_TITLE')) return {getAttribute:()=>'/track/'+id}
      if(q.includes('TRAILER_CLOSE_BUTTON')) return button(()=>{modal=null;log.push('close')})
      if(q.includes(paused?'PLAY_BUTTON':'PAUSE_BUTTON')) return button(()=>{})
    }}
  }
  const start=()=>activate(bar,()=>prefs,async()=>({track:track?{id:track}:null,isPlaying:playing,status:playing?'playing':'paused'}))
  let controller=start()
  async function choose(id, area='cover', available=true, layout='playlist', recycle=false) {
    const {row,control,title}=trackRow(id,layout)
    if(available)element({tag:'button',parent:row,attrs:attr('TRAILER_BUTTON'),click:()=>show(id)})
    const playButton=element({tag:'button',parent:control,attrs:attr(area==='pause'?'PAUSE_BUTTON':'PLAY_BUTTON'),click:()=>{modal=null;log.push('full '+id)}})
    const el=area==='blank'?row:area==='title'?title:element({tag:'svg',parent:playButton})
    let intercepted=false
    controller.click({button:0,detail:1,target:el,preventDefault(){intercepted=true},stopImmediatePropagation(){}})
    if(recycle){row.attrs['data-pulsesync-track-id']='recycled';title.attrs.href='/track/recycled'}
    await new Promise(resolve=>setImmediate(resolve))
    t.mock.timers.tick(120)
    return intercepted
  }
  return {choose, prefs, log, overlays, change:id=>{track=id}, dispose:()=>controller.dispose(), restart:()=>{controller=start()},
    async end(){paused=true;for(let i=0;i<7;i++)t.mock.timers.tick(120);await new Promise(resolve=>setImmediate(resolve))}}
}

test('two previews resume original only once',async t=>{
  const x=setup(t);await x.choose('B');await x.choose('C');await x.end()
  assert.deepEqual(x.log,['preview B','preview C','close','resume'])
})
for(const area of ['pause','title'])test('native '+area,async t=>{
  const x=setup(t);assert.equal(await x.choose('B',area),false);assert.deepEqual(x.log,[])
})
test('blank click supersedes preview',async t=>{
  const x=setup(t);await x.choose('B');await x.choose('B','blank');await x.end()
  assert.deepEqual(x.log,['preview B','full B'])
})
test('change settings without restart',async t=>{
  const x=setup(t);x.prefs.coverAction='native';assert.equal(await x.choose('B'),false)
  x.prefs.blankAction='preview';await x.choose('B','blank');await x.end()
  assert.deepEqual(x.log,['preview B','close','resume'])
})
test('missing trailer click shows only the temporary hint without touching the player',async t=>{
  const x=setup(t);x.prefs.fullIfMissing=true;x.prefs.resumeAfter=false
  assert.equal(await x.choose('B','cover',false),true)
  const [warning]=x.overlays
  assert.equal(warning.style.left,'56px')
  assert.equal(warning.style.top,'76px')
  assert.equal(warning.children[0].textContent,'У этого трека нет трейлера')
  t.mock.timers.tick(1800)
  assert.equal(x.overlays.size,0)
  assert.deepEqual(x.log,[])
})
test('repeat warnings do not stack, tooltip optional, cleanup on disable',async t=>{
  const x=setup(t,false)
  await x.choose('B','cover',false);await x.choose('C','cover',false)
  assert.equal(x.overlays.size,1)
  assert.equal([...x.overlays][0].children.length,1)
  x.prefs.showMissingHint=false;await x.choose('D','cover',false)
  assert.equal(x.overlays.size,0)
  x.prefs.showMissingHint=true;await x.choose('E','cover',false)
  x.dispose();assert.equal(x.overlays.size,0);assert.deepEqual(x.log,[])
})
test('missing preview leaves another trailer and its return intact',async t=>{
  const x=setup(t);await x.choose('B');await x.choose('C','cover',false)
  assert.deepEqual(x.log,['preview B'])
  await x.end();assert.deepEqual(x.log,['preview B','close','resume'])
})
test('explicit full action still works on a track without a trailer',async t=>{
  const x=setup(t);await x.choose('B','cover',false);await x.choose('B','blank',false)
  assert.equal(x.overlays.size,0);assert.deepEqual(x.log,['full B'])
})
for(const state of ['paused','idle','changed'])test('no unwanted resume: '+state,async t=>{
  const x=setup(t,state==='changed');if(state==='idle')x.change(null)
  await x.choose('B');if(state==='changed')x.change('D');await x.end()
  assert.deepEqual(x.log,['preview B','close'])
})
test('disabled resume',async t=>{
  const x=setup(t);x.prefs.resumeAfter=false;await x.choose('B');await x.end()
  assert.deepEqual(x.log,['pause','preview B','close'])
})
test('disable, pending callbacks, enable again',async t=>{
  const x=setup(t);await x.choose('B');x.dispose();await x.end()
  assert.equal(await x.choose('C'),false);x.restart();await x.choose('D');await x.end()
  assert.deepEqual(x.log,['preview B','preview D','close'])
})

for(const layout of ['album','search','fallback']) {
  test(layout+' primary Play opens preview and resumes original',async t=>{
    const x=setup(t);assert.equal(await x.choose('B','cover',true,layout),true);await x.end()
    assert.deepEqual(x.log,['preview B','close','resume'])
  })
  test(layout+' blank launches full, title and pause remain native',async t=>{
    const x=setup(t)
    for(const area of ['title','pause'])assert.equal(await x.choose('B',area,true,layout),false)
    assert.equal(await x.choose('B','blank',true,layout),true)
    assert.deepEqual(x.log,['full B'])
  })
  test(layout+' missing trailer leaves playback unchanged',async t=>{
    const x=setup(t);assert.equal(await x.choose('B','cover',false,layout),true)
    assert.equal(x.overlays.size,1);assert.deepEqual(x.log,[])
  })
}
test('nested track controls are not selected by outer track',()=>{
  const {row:outer}=trackRow('A')
  const {row,control}=trackRow('B','search',outer)
  const play=element({tag:'button',parent:control,attrs:attr('PLAY_BUTTON')})
  const trailer=element({tag:'button',parent:row,attrs:attr('TRAILER_BUTTON')})
  assert.equal(rowControls(outer).play,undefined)
  assert.equal(rowControls(outer).trailer,undefined)
  assert.equal(rowControls(row).play,play)
  assert.equal(rowControls(row).trailer,trailer)
  assert.equal(rowId(row),'B')
})
test('track ID only comes from an own track-title link',()=>{
  const {row,title}=trackRow('B','search')
  title.attrs.href='/artist/5'
  element({tag:'a',parent:row,attrs:{href:'/track/unrelated'}})
  assert.equal(rowId(row),undefined)
  title.attrs.href='/track/B'
  element({tag:'a',parent:row,attrs:{...attr('TRACK_TITLE'),href:'/track/C'}})
  assert.equal(rowId(row),undefined)
})
test('virtualized search row that changes ID before snapshot is ignored',async t=>{
  const x=setup(t);assert.equal(await x.choose('B','cover',true,'search',true),true)
  assert.deepEqual(x.log,[])
})
