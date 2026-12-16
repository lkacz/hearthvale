import test from 'node:test'
import assert from 'node:assert/strict'
import {gzipSync as gzip} from 'node:zlib'
import {readSave,writeSave} from '../public/local-save.js'
import {createWorld,decide,step} from '../public/sim.js'

const key='hearthvale.v1'
function storage(limit){
  return {raw:'previous',setItem(k,data){
    assert.equal(k,key)
    if(data.length>limit)throw new DOMException('Storage full','QuotaExceededError')
    this.raw=data
  }}
}
test('ordinary autosaves retain the original schema, a full browser can retry in gzip without losing ties',()=>{
  const world=createWorld({count:3,discovery:true,seed:71})
  for(const a of world.agents)Object.assign(a,{controlled:true,x:444+30*a.id,y:386,energy:90})
  step(world,1)
  assert.ok(decide(world,0,{action:'assault',target:'1'}))
  const state={world,paused:true,options:{avatarStyle:'pixel'}}
  const raw=JSON.stringify(state)
  const db=storage(raw.length)
  writeSave(db,key,state)
  assert.equal(db.raw,raw)
  assert.equal(readSave(null),null)
  const packed=storage(Math.floor(raw.length*.9))
  writeSave(packed,key,state)
  assert.equal(JSON.parse(packed.raw).format,'hearthvale.gzip.1')
  assert.deepEqual(readSave(packed.raw),readSave(raw))
  const full=storage(1)
  assert.throws(()=>writeSave(full,key,state),{name:'QuotaExceededError'})
  assert.equal(full.raw,'previous')
})
test('multilingual social histories larger than the normal storage quota round-trip without dropping text',()=>{
  const text='Przyjaźń · wczorajsze spotkanie 🌿 → źródło wiadomości.\n'.repeat(100000)
  const state={world:{library:{posts:[{text}]}},paused:false}
  const db=storage(2000000)
  writeSave(db,key,state)
  const packed=JSON.parse(db.raw)
  assert.ok(db.raw.length<text.length/10)
  assert.deepEqual(readSave(db.raw),state)
  packed.data=gzip(JSON.stringify(state)).toString('base64')
  assert.deepEqual(readSave(JSON.stringify(packed)),state)
})
