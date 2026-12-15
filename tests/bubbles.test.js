import test from 'node:test'
import assert from 'node:assert/strict'
import {bubbleSlot} from '../public/bubbles.js'

const head={x:300,y:245,feet:305,tag:{center:300,top:218,h:22}}
const layout=(boxes,label=head)=>bubbleSlot(label,210,90,600,500,boxes)

test('a bubble prefers the space immediately above a name and can point up if a control blocks it',()=>{
  const top=layout([])
  assert.equal(top.flip,false)
  assert.ok(top.top+90<head.tag.top)
  assert.equal(top.left+top.tip,head.x)
  const controls=[{x:300,y:10,w:560,h:180}]
  const bottom=layout(controls)
  assert.equal(bottom.flip,true)
  assert.ok(bottom.top>head.feet)
  const blocked=[...controls,{x:300,y:310,w:560,h:185}]
  assert.equal(layout(blocked),undefined)
})

test('bubbles avoid other residents, remain inside both map edges and also work without name tags',()=>{
  const avoid={x:215,y:110,w:28,h:56}
  const moved=layout([avoid])
  assert.ok(moved.left>avoid.x+avoid.w/2)
  assert.equal(moved.left+moved.tip,head.x)
  for(const x of [0,5,50,175,300,479,565,600]){
    const slot=layout([],{x,y:200,feet:256})
    assert.ok(slot.left>=6 && slot.left+210<=594)
    assert.ok(slot.tip>=20 && slot.tip<=190)
    assert.equal(slot.flip,false)
  }
  assert.equal(bubbleSlot(head,245,110,220,500,[]),undefined)
})
