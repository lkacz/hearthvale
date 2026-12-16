import test from 'node:test'
import assert from 'node:assert/strict'
import {prepareSocial,socialEvent,socialTime,socialStats,socialPeriod,socialExamples,socialCSV,
  HOUR,DAY,EXAMPLES} from '../public/social.js'

function village(time=0,count=2){
  const agents=Array.from({length:count},(_,id)=>({id,alive:true}))
  const w={time,agents}
  prepareSocial(w)
  return w
}
function advance(w,to){
  socialTime(w,to)
  w.time=to
}
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,actual+' vs '+expected)
const reload=w=>JSON.parse(JSON.stringify(w))

test('a legacy clock starts a fresh observation, with undefined rates distinct from measured zeros',()=>{
  const w={time:367,agents:[{id:0,alive:false}],events:[{time:365,type:'vote'}]}
  const s=prepareSocial(w)
  assert.equal(prepareSocial(w),s)
  assert.equal(s.total.from,367)
  assert.equal(socialPeriod(s,'yesterday'),undefined)
  const start=socialStats(s.total)
  assert.equal(start.mean,null)
  assert.deepEqual(start.all,{count:0,share:null,perHour:null,perPerson:null})
  advance(w,377)
  const empty=socialStats(s.total)
  assert.equal(empty.hours,.5)
  assert.equal(empty.mean,0)
  assert.deepEqual(empty.all,{count:0,share:null,perHour:0,perPerson:null})
  w.agents[0].alive=true
  advance(w,380)
  const quiet=socialStats(s.total)
  assert.deepEqual(quiet.pro,{count:0,share:null,perHour:0,perPerson:0})
  socialEvent(w,w.agents[0],'vote')
  const instant=socialStats(socialPeriod(s,'hour'))
  assert.deepEqual(instant.other,{count:1,share:100,perHour:null,perPerson:null})
  assert.equal(instant.anti.share,0)
})

test('person-hours integrate births, death, return and departure over partial hours and days',()=>{
  // 23:30 to 01:12. The two people alive at the end do not represent
  // either the previous day's population or the current day's population.
  const w=village(290),[a,b]=w.agents
  socialEvent(w,a,'gift',b)
  advance(w,295)
  b.alive=false
  socialEvent(w,a,'proposal')
  advance(w,300)
  const c={id:2,alive:true}
  w.agents.push(c)
  socialEvent(w,c,'trade',a)
  advance(w,310)
  b.alive=true
  socialEvent(w,b,'theft',c)
  advance(w,315)
  Object.assign(c,{alive:false,departed:true})
  w.departedIds=[c.id]
  advance(w,324)
  const s=w.social
  assert.deepEqual(s.hours.map(row=>[row.from,row.to,row.life]),[[290,300,15],[300,320,45],[320,324,8]])
  assert.deepEqual(s.days.map(row=>[row.from,row.to,row.life]),[[290,300,15],[300,324,53]])
  assert.deepEqual([a,b,c].map(p=>s.people[p.id].life),[34,19,15])
  assert.equal(s.people[c.id].robbed,1)
  const all=socialStats(s.total)
  near(all.personHours,3.4)
  near(all.hours,1.7)
  near(all.mean,2)
  near(all.all.perHour,4/1.7)
  near(all.all.perPerson,4/3.4)
  for(const key of ['pro','coop','anti','other'])assert.equal(all[key].share,25)
  const today=socialStats(socialPeriod(s,'today'))
  near(today.mean,53/24)
  near(today.coop.perPerson,20/53)
  assert.equal(today.anti.share,50)
  const yesterday=socialStats(socialPeriod(s,'yesterday'))
  assert.equal(yesterday.mean,1.5)
  assert.equal(yesterday.pro.perHour,2)
  near(yesterday.pro.perPerson,1/.75)
})

test('examples and counts on exact hour and midnight boundaries belong to the new interval only',()=>{
  const w=village(),[a,b]=w.agents
  assert.equal(HOUR,20)
  assert.equal(DAY,480)
  for(const t of [20,300]){
    advance(w,t-.000001)
    socialEvent(w,a,'gift',b)
    advance(w,t)
    socialEvent(w,b,'theft',a)
    const s=reload(w).social
    for(const rows of t===20?[s.hours]:[s.hours,s.days]){
      const before=rows.at(-2),now=rows.at(-1)
      assert.equal(before.to,t)
      assert.equal(now.from,t)
      assert.equal(now.to,t)
      assert.equal(now.life,0)
      assert.equal(socialExamples(s,before).at(0).at,t-.000001)
      assert.ok(socialExamples(s,before).every(e=>e.at<t))
      assert.equal(socialExamples(s,before).length,socialStats(before).all.count)
      assert.deepEqual(socialExamples(s,now).map(e=>[e.at,e.key]),[[t,'theft']])
      assert.deepEqual(now.counts,{theft:1})
    }
    for(const row of [s.total,socialPeriod(s,'week')]){
      assert.equal(socialExamples(s,row,'anti')[0].at,t)
      assert.equal(socialExamples(s,row).length,socialStats(row).all.count)
    }
  }
})

test('each interaction contributes to one group, distinct from its effects and personal participation',()=>{
  const w=village(0,8),[a,b,c]=w.agents
  const send=(type,peer,detail)=>socialEvent(w,a,type,peer,detail)
  send('gift',b,{emergency:true,item:'wheat'})
  send('eat',null,{recipients:[1,2]})
  send('store',null,{shared:true})
  send('guard',b)
  send('teach',b)
  send('share',null,{knowledge:'recipe',recipients:[1,2,3,4,5,6,7]})
  send('share',c,{knowledge:'threat',recipients:[2]})
  send('trade',b,{item:'stone',want:'food'})
  send('house',null,{participants:[2,0,1],houseId:'h3'})
  send('theft',c,{lastFood:true})
  send('say',b)
  send('say',null,{listeners:7})
  send('offer',b)
  send('offer',c,{declined:true})
  send('withdrawOffer',b)
  for(const entry of ['post','book','reply'])send('publish',null,{entry})
  send('read',null,{firstRead:true,author:1})
  send('proposal')
  send('vote')
  socialEvent(w,b,'danger',a,{prevented:4.25})
  socialEvent(w,b,'danger',a,{prevented:0})
  send('eat',null,{recipients:[]})
  send('guard')
  send('store',null,{shared:false})
  send('share',null,{recipients:[]})
  send('house',null,{participants:[a.id]})
  send('say',null,{listeners:0})
  send('read',null,{firstRead:false,author:1})
  send('read',null,{firstRead:true,author:'observer'})
  send('read',null,{firstRead:true,author:a.id})
  for(const key of ['work','violation','sanction','withdraw','ruling','death','shock'])send(key,b)
  advance(w,40)
  const s=w.social,stats=socialStats(s.total)
  assert.equal(stats.all.count,21)
  assert.equal(stats.all.share,100)
  assert.equal(stats.all.perHour,10.5)
  assert.equal(stats.all.perPerson,21/16)
  assert.deepEqual([stats.pro.count,stats.coop.count,stats.anti.count,stats.other.count],[7,2,1,11])
  near(stats.pro.share,100/3)
  near(stats.anti.share,100/21)
  assert.deepEqual(stats.effects,{emergency:1,fed:2,learned:7,builders:3,lastFood:1,blocks:1,savedHP:4.25})
  assert.deepEqual([a,b,c].map(p=>s.people[p.id].coop),[2,2,1])
  assert.equal(s.people[c.id].robbed,1)
  assert.equal(s.people[a.id].anti,1)
  assert.equal(socialExamples(s,s.total,'coop').length,2)
  const lesson=socialExamples(s,s.total,'pro').find(e=>e.key==='lesson')
  assert.deepEqual(lesson.others,[1,2,3,4,5])
  assert.equal(lesson.more,2)
})

test('assaults count once per action regardless of damage or audience, with separate totals for effects',()=>{
  const w=village(0,5),[a,b,c]=w.agents
  advance(w,10)
  socialEvent(w,a,'assault',b,{damage:5.25,witnesses:3})
  socialEvent(w,c,'witness',a)
  socialEvent(w,b,'fight')
  advance(w,23)
  socialEvent(w,c,'assault',b,{damage:0,witnesses:2})
  socialEvent(w,c,'theft',b)
  socialEvent(w,b,'trade',a)
  const s=reload(w).social
  const summary=socialStats(s.total)
  assert.equal(summary.anti.count,3)
  assert.equal(summary.anti.share,75)
  assert.equal(summary.counts.assault,2)
  assert.equal(summary.effects.witnesses,5)
  assert.equal(summary.effects.lostHP,5.25)
  assert.deepEqual(socialPeriod(s,'week').effects,summary.effects)
  assert.equal(socialPeriod(s,'hour').effects.witnesses,2)
  assert.equal(s.people[a.id].assaults,1)
  assert.equal(s.people[b.id].attacked,2)
  assert.equal(s.people[c.id].anti,2)
  assert.equal(s.people[b.id].anti,0)
  const examples=socialExamples(s,s.total,'anti').filter(e=>e.key==='assault')
  assert.deepEqual(examples.map(e=>[e.id,e.others,e.damage,e.witnesses]),[[2,[1],0,2],[0,[1],5.25,3]])
  const [header,total]=socialCSV(s).split('\r\n').map(l=>l.split(','))
  assert.deepEqual(['assault','witnesses','lostHP'].map(k=>total[header.indexOf(k)]),['2','5','5.25'])
})

test('rolling history and example limits preserve lifetime counts and a seven-calendar-day subtotal after reload',()=>{
  const w=village(),[a,b]=w.agents
  for(let i=0;i<35;i++){
    advance(w,300+i*DAY)
    socialEvent(w,a,'gift',b,{emergency:i%2===0})
  }
  advance(w,w.time+5)
  const s=reload(w).social
  assert.equal(s.hours.length,48)
  assert.equal(s.days.length,31)
  assert.equal(s.total.counts.gift,35)
  assert.equal(s.total.effects.emergency,18)
  assert.equal(s.people[a.id].pro,35)
  assert.equal(s.total.life,2*w.time)
  assert.equal(socialExamples(s,s.total).length,EXAMPLES)
  assert.equal(socialExamples(s,s.total).at(-1).at,300+(35-EXAMPLES)*DAY)
  const week=socialPeriod(s,'week')
  assert.equal(week.from,300+28*DAY)
  assert.equal(week.to,w.time)
  assert.equal(week.life,2*(6*DAY+5))
  assert.deepEqual(week.counts,{gift:7})
  assert.deepEqual(week.effects,{emergency:4})
  assert.equal(socialExamples(s,week,'pro').length,Math.min(EXAMPLES,7))
})

test('CSV preserves separate lifetime, day and hour measures, empty denominators and fractional effects',()=>{
  const w=village(),[a,b]=w.agents
  socialEvent(w,a,'gift',b,{emergency:true,item:'wheat',text:'private'})
  advance(w,10)
  socialEvent(w,b,'danger',a,{prevented:2.75})
  advance(w,20)
  socialEvent(w,b,'theft',a,{lastFood:true})
  const before=structuredClone(w.social)
  const csv=socialCSV(w.social)
  assert.deepEqual(w.social,before)
  assert.doesNotMatch(csv,/private|NaN|undefined|Infinity|null/)
  const [header,...lines]=csv.trimEnd().split(/\r?\n/).map(line=>line.split(','))
  assert.equal(new Set(header).size,header.length)
  const rows=lines.map(values=>{
    assert.equal(values.length,header.length)
    return Object.fromEntries(header.map((k,i)=>[k,values[i]]))
  })
  assert.deepEqual(rows.map(row=>row.period),['total','day','hour','hour'])
  const [total,,first,last]=rows
  assert.deepEqual([total.village_hours,total.person_hours,total.mean_alive],['1','2','2'])
  assert.deepEqual([total.pro_count,total.pro_perHour,total.pro_perPerson,total.pro_share],['1','1','0.5','50'])
  assert.deepEqual([total.gift,total.theft,total.lastFood,total.emergency,total.blocks,total.savedHP],['1','1','1','1','1','2.75'])
  assert.equal(first.pro_share,'100')
  assert.equal(first.theft,'0')
  assert.deepEqual([last.start_seconds,last.end_seconds,last.anti_share],['20','20','100'])
  assert.deepEqual([last.mean_alive,last.anti_perHour,last.anti_perPerson],['','',''])
})
