import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,observerLaw,promptFor,step} from '../public/sim.js'
import {startModel} from '../public/control.js'
import {publishBook} from '../public/archive.js'
import {BRIDGE_FORMAT,bridgeAction,bridgePrompt} from '../public/bridge-format.js'

const divider='\nWorld data\n'
for(const discovery of [true,false]){
  const mode=discovery?'discovery':'reference'
  test(mode+' offers both forms of authorship from the first decision and again at sunset',()=>{
    const w=createWorld({count:2,seed:71,discovery})
    startModel(w,[0,1])
    for(const a of w.agents){
      const [instructions,raw]=promptFor(w,a.id).split(divider)
      assert.match(instructions,/propose target=charter/)
      assert.match(instructions,/publish (with )?name=title/)
      assert.match(instructions,/write your own book/i)
      assert.match(instructions,/practical advice to other villagers/)
      assert.match(instructions,/what to do and when.*from experience.*flag guesses.*several sentences/i)
      assert.match(instructions,/Keep personal intentions in reflection/)
      assert.equal(JSON.parse(raw).library.latest.length,0)
    }
    w.time=219.95
    step(w,.05)
    for(const a of w.agents){
      const [instructions,raw]=promptFor(w,a.id).split(divider)
      assert.match(instructions,/propose a new constitutional entry/)
      assert.match(instructions,/write a titled book of advice for others/)
      assert.match(instructions,/Participation in either is optional/)
      assert.equal(JSON.parse(raw).nightReview.night,1)
    }
    assert.equal(w.constitution.pending.length,0)
    assert.equal(w.library.posts.length,0)
  })

  test(mode+' respects older bridge field lengths without rewriting laws, books or commands',()=>{
    const w=createWorld({count:2,seed:71,discovery})
    const phrase='name=principle (160) and name=your clause (up to 160 characters)'
    assert.ok(publishBook(w,'A field guide',phrase).post)
    assert.ok(observerLaw(w,{mode:'divine',kind:'charter',text:phrase}).entry)
    const prompt=promptFor(w,0)
    const [current,raw]=prompt.split(divider)
    assert.equal(bridgePrompt(prompt,BRIDGE_FORMAT),prompt)
    assert.match(current,/target=charter, name=.{0,30}160/)
    for(const format of [undefined,2,3]){
      const [instructions,world]=bridgePrompt(prompt,format).split(divider)
      assert.equal(world,raw)
      assert.match(instructions,/target=charter, name=.{0,30}32/)
      if(format===3)assert.doesNotMatch(instructions,/Encode observe/)
      const cmd={action:'propose',target:'charter',name:'A new clause',text:'My reason.'}
      assert.deepEqual(bridgeAction(cmd,format),cmd)
    }
  })
}
