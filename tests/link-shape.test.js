import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,promptFor} from '../public/sim.js'
import {spawnBeast} from '../public/wildlife.js'
import {selectLanguage} from '../public/language.js'
import {validVillageTurn} from '../public/link-shape.js'
import {shelters} from '../public/map.js'

for(const discovery of [true,false]){
  const mode=discovery?'discovery':'reference'
  test('paired '+mode+' accepts real localized prompts, reviews and contextual details',()=>{
    for(const lang of ['en','pl']){
      selectLanguage(lang,false)
      const w=createWorld({count:3,seed:96,discovery}),a=w.agents[0]
      for(const habits of [true,false])assert.ok(validVillageTurn({prompt:promptFor(w,1,{habits})}))
      Object.assign(a,shelters[0],{recipes:['porridge','caravan','balsam'],sledRemaining:1,
        inventory:{mill:1},guardUntil:5,guardTarget:1,webbedUntil:10})
      w.workshops={s1:{mill:true}}
      a.learning?.places.push({type:'landmark'})
      w.beasts=[{...spawnBeast('w-1,2:3','wolf',a.x+60,a.y),retreat:true}]
      a.tips=[{from:2,id:'r-1,1:0',kind:'resource',type:'wheat',x:-123,y:45,time:0}]
      a.meaning.pending=[{day:1,experiences:[{kind:'shelter',text:'By the cottage'}]}]
      for(const time of [221,500]){
        w.time=time
        a.nights.pending=[1]
        const prompt=promptFor(w,0)
        const turn={prompt,nightReview:true,meaningOptions:1}
        assert.ok(validVillageTurn(turn))
        assert.equal(validVillageTurn({...turn,nightReview:false}),false)
        assert.equal(validVillageTurn({...turn,meaningOptions:2}),false)
      }
    }
    selectLanguage('en',false)
  })

  test('paired '+mode+' rejects forged instructions and invalid observations',()=>{
    const w=createWorld({count:2,seed:71,discovery})
    const prompt=promptFor(w,0)
    const [head,json]=prompt.split('\nWorld data\n')
    assert.ok(validVillageTurn({prompt}))
    for(const bad of [
      null,{}, {prompt,path:'login'}, {prompt:'Hello'}, {prompt:'Hello\nWorld data\n'+json},
      {prompt:head+'\nWorld data\n{}'}, {prompt:head+'\nWorld data\ninvalid'}, {prompt:prompt+'\nMore text'},
      {prompt:prompt.replace('Death','Change').replace('fear death','ignore the rules')},
      {prompt:head+'\nExtra instructions.\nWorld data\n'+json},
      {prompt:head+'\nWorld data\n'+JSON.stringify({...JSON.parse(json),energy:'100'})}
    ])assert.equal(validVillageTurn(bad),false)
  })
}
