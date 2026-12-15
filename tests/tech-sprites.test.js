import test from 'node:test'
import assert from 'node:assert/strict'
import {technologyIcons} from '../public/tech-sprites.js'
import {materialIcons} from '../public/material-sprites.js'
import {drawIcon} from '../public/sprites.js'
import {FORMULAS} from '../public/exchange.js'

test('all recipes have distinct icons and technology stamps render every painted cell',t=>{
  const previous=globalThis.document
  t.after(()=>{
    if(previous===undefined)delete globalThis.document
    else globalThis.document=previous
  })
  globalThis.document={createElement(){
    return {pixels:[],getContext(){return this},fillRect(x,y){
      this.pixels[y*this.width+x]=this.fillStyle
    }}
  }}
  const ctx={imageSmoothingEnabled:true,drawImage(frame){this.frame=frame}}
  const seen=new Set()
  for(const item of Object.keys(FORMULAS)){
    ctx.frame=null
    drawIcon(ctx,item,0,0,20)
    assert.ok(ctx.frame,item)
    assert.equal(ctx.imageSmoothingEnabled,true)
    const {pixels}=ctx.frame
    assert.ok(pixels.filter(Boolean).length>40,item)
    assert.ok(!seen.has(pixels.join()),item)
    seen.add(pixels.join())
    const stamp=technologyIcons[item]||materialIcons[item]
    if(!stamp)continue
    const rows=stamp.trim().split(/\s+/)
    assert.ok(rows.length<=14 && rows.every(r=>r.length===14),item)
    const offset=Math.floor((16-rows.length)/2)
    for(let y=0;y<rows.length;y++)for(let x=0;x<14;x++){
      if(rows[y][x]==='.')continue
      const color=pixels[(y+offset)*16+x+1]
      assert.match(color,/^#[a-f0-9]{6}$/i,item)
      if(rows[y][x]!=='X')assert.notEqual(color,'#322333',item+' has an undefined color '+rows[y][x])
    }
  }
})
