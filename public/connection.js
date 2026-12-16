import {roster} from './roster.js'
import {$,esc,face,toast} from './ui.js'
import {clock,decide,promptFor,offersAtDecision} from './sim.js'
import {nightOf} from './night.js'
import {registerSight} from './discovery.js'
import {setDecisionWait} from './waiting.js'
import {dutyOpportunities} from './duties.js'
import {survivalState} from './survival.js'
import {beginRun,endRun,sent,received,applied} from './usage.js'
import {ratePreview,tokenCount} from './usage-view.js'
import {awaitModel,startModel} from './control.js'
import {bridgePrompt,bridgeAction} from './bridge-format.js'
import {request as localRequest,dispatchTurns as localTurns,rejectedOutput,slotsFor} from './turns.js'
import {language} from './language.js'

export function connection({getWorld,showDialog,refresh,setPaused,save,usage,link}) {
  const {request,dispatchTurns}=link||{request:localRequest,dispatchTurns:localTurns}
  const text=(en,pl)=>language()==='pl'?pl:en
  let run=null,signedIn=false,version=0,lastError='',lastModel=''
  let awaitingApproval=false
  function paint() {
    const title=run?'Codex · '+run.record.total.sent+'/'+run.limit:signedIn?'Codex settings':'Connect Codex'
    $('codex').querySelector('span').textContent=title
    $('codex').title=run?'Manage subscription run':title
    $('codex').setAttribute('aria-label',title)
    usage.paint()
  }
  function stop(reason='',state='Stopped') {
    if(!run) return
    const current=run
    run=null
    endRun(getWorld(),current.record,state)
    request('stop',{id:current.id}).catch(()=>{})
    awaitModel(getWorld())
    setPaused(true)
    paint()
    refresh()
    if(reason) toast(reason,5500)
  }
  function finish() {
    const {applied,tokens,reported}=run.record.total
    const note='Run finished · '+applied+(applied===1?' action · ':' actions · ')+(reported?tokenCount(tokens)+' reported. ':'Usage unavailable. ')+'World paused.'
    stop(note,'Completed')
  }
  function receive(session,{a,life},result,error) {
    const w=getWorld()
    if(w!==session.world) return
    // A reply may arrive while the user is paused or just after pressing Stop.
    // Count reported usage even if the action is discarded.
    const invalid=rejectedOutput(error) || (!error && !result?.action?.action)
    const {model,amount}=received(w,session.record,a.id,error||result||{},!!error && !invalid)
    const {context,meaningDay,night,lastDay,duties,offers,homeVersion,began}=session.pending.get(a.id)
    session.record.latencyMs+=Math.round(performance.now()-began)
    session.pending.delete(a.id)
    usage.paint()
    if(session!==run || a.departed){save();return}
    if(invalid){
      // The simulation's normal rejection path records the failure and
      // clears this villager's wait. Never substitute a local action.
      const action={action:'invalid',text:error?.message||'No usable action in the reply.'}
      session.results.push({a,life,action,model,amount,report:{model,context}})
      toast(a.name+' · Response rejected. The village continues.',2400)
    }else if(error){
      lastError=error.message
      stop('Codex stopped. '+error.message+' World paused.','Failed')
    }else{
      const report={model,context,dueAtDispatch:{night:night||0,day:lastDay,duties,offers,homeVersion}}
      if(meaningDay && result.lifeMeaning){
        report.meaningDay=meaningDay
        report.lifeMeaning=result.lifeMeaning
      }
      for(const key of ['reflection','insight','goal','forecast','milestone','goalUpdate']){
        if(result[key]) report[key]=result[key]
      }
      if(night){
        report.night=night
        if(session.structuredNight)report.nightReview=result.nightReview
        else{
          // A tab may reload the client while its original server is still
          // running. Use the two private fields it knows only on this turn.
          report.nightReview={constitution:report.reflection,library:report.insight}
          delete report.reflection
          delete report.insight
        }
      }
      session.results.push({a,life,action:bridgeAction(result.action,session.format),model,amount,report})
    }
  }
  // Follow-up steps were already chosen and paid for in the initial turn.
  function followed(a,command,ok){
    if(!run || !ok)return
    applied(run.world,run.record,a.id)
    a.modelActions=(a.modelActions||0)+1
    run.record.followups=(run.record.followups||0)+1
    refresh()
  }
  function showWaits(ready,capped){
    let thinking=0,queued=0,atLimit=0
    for(const a of ready){
      if(run.pending.has(a.id)){
        setDecisionWait(a,'thinking')
        thinking++
      }else if(capped){
        setDecisionWait(a,'budget')
        atLimit++
      }else{
        setDecisionWait(a,'queued')
        queued++
      }
    }
    const waiting=[thinking && thinking+' thinking',queued && queued+' queued',
      atLimit && atLimit+' at limit'].filter(Boolean).join(' · ')
    if(run.record.waiting!==waiting){
      run.record.waiting=waiting
      usage.paint()
    }
  }
  // Requests suspend individual bodies. The shared clock keeps running
  // even when an emergency is pending or everyone needs a decision.
  function tick() {
    if(!run) return getWorld().decisionMode==='local'?Infinity:0
    const w=getWorld()
    const results=run.results.splice(0)
    for(const {a,life,action,amount,model,report} of results){
      if(a.departed)continue
      const accepted=a.lives===life && decide(w,a.id,action,report)
      a.decisions??=[]
      a.decisions.unshift({time:w.time,life,model,action,applied:accepted,tokens:amount})
      if(a.decisions.length>20) a.decisions.pop()
      if(accepted){
        applied(w,run.record,a.id)
        a.modelActions=(a.modelActions||0)+1
      }else run.record.rejected++
    }
    if(results.length)refresh()
    const total=run.record.total
    const capped=()=>total.sent>=run.limit || total.tokens>=run.tokenTarget
    if(!roster(w).some(a=>a.controlled && !a.standby)){finish();return 0}
    const active=roster(w).filter(a=>a.controlled && !a.standby && a.alive)
    const ready=active.filter(a=>a.ready && !a.sequence && !a.queue.length && !a.moving && !a.construction)
    // Let the final authorized trial settle, even for a single action. Its
    // measured outcome should be readable without paying for another turn.
    const plans=active.some(a=>a.sequence || a.queue.length || a.moving || a.construction ||
      w.discovery && a.learning.open)
    if(!run.pending.size && capped() && !plans){finish();return 0}
    const slots=slotsFor(run)
    if(run.pending.size<slots && !capped()){
      const urgent=new Set(ready.filter(a=>{
        const {critical,threat}=survivalState(w,a)
        return critical || threat
      }))
      const order=id=>(id-run.next+w.agents.length)%w.agents.length
      const night=nightOf(clock(w))
      const due=a=>a.nights?.pending[0]===night
      ready.sort((a,b)=>Number(urgent.has(b))-Number(urgent.has(a))||
        Number(due(b))-Number(due(a))||order(a.id)-order(b.id))
    }
    const batch=[]
    for(const a of ready){
      if(run.pending.size>=slots || capped())break
      if(run.pending.has(a.id))continue
      run.next=(a.id+1)%w.agents.length
      const {lives}=a
      const cue=a.learning?.cue
      const context=w.discovery?{cue,reason:cue?.reason||a.learning.reason,score:cue?.score}:undefined
      const input={prompt:bridgePrompt(promptFor(w,a.id,run),run.format)}
      const due=a.meaning?.pending[0],night=a.nights.pending[0]
      const lastDay=a.meaning?.pending.at(-1)?.day||0
      run.pending.set(a.id,{context,meaningDay:due?.day,night,lastDay,duties:dutyOpportunities(w,a),
        offers:offersAtDecision(w,a),homeVersion:a.homeVersion||0,began:performance.now()})
      sent(w,run.record,a.id)
      if(w.discovery)registerSight(w,a)
      if(due)input.meaningOptions=due.experiences.length
      if(night && run.structuredNight)input.nightReview=true
      batch.push({a,life:lives,input})
    }
    if(batch.length){
      run.record.batches++
      run.send(batch)
      paint()
    }
    showWaits(ready,capped())
    return Infinity
  }
  function open() {
    if(link && !link.connected)return link.open(open)
    const generation=++version
    const valid=()=>generation===version && $('modal').open && $('account')
    function content(html){
      showDialog('Codex connection','<div id="account" class="body">'+html+'</div>')
    }
    function failed(err){
      if(!valid()) return
      lastError=err.message
      content('<p class="error">'+esc(lastError)+'</p><button class="outline" id="retry">Check again</button>')
      $('retry').onclick=open
    }
    function config(status) {
      if(!valid()) return
      signedIn=status.signedIn
      paint()
      if(!status.available) return failed(new Error(status.error||'Codex CLI unavailable.'))
      const notice=lastError||status.error
      const note=notice?'<p class="error">'+esc(notice)+'</p>':''
      lastError=''
      if(!signedIn){
        content(`${note}<p>Connect a ChatGPT subscription so the model can choose each villager’s actions. No decisions are requested until you start a run.</p>
          <p>Sign in on the official ChatGPT page. Codex stores your session in a separate local profile. No API key is needed.</p>
          <button class="gold" id="login">Sign in with ChatGPT</button>
          <div class="fine">Signing in uses no turns. You choose the model and a decision limit before starting.</div>`)
        $('login').onclick=async()=>{
          const popup=window.open('about:blank','_blank')
          if(popup) popup.opener=null
          $('login').disabled=true
          try{
            const {url}=await request('login')
            if(!valid()){popup?.close();return}
            if(popup) popup.location.href=url
            content(`<p>Complete sign-in in your browser, then return to the village.</p>
              <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Open ChatGPT sign-in</a>
              <button id="check" class="outline">Check sign-in</button>`)
            $('check').onclick=open
            let polls=0
            async function poll(){
              if(!valid() || ++polls>120) return
              try {
                const state=await request('status')
                if(state.signedIn || state.error || !state.available) return config(state)
                setTimeout(poll,2500)
              } catch(err){failed(err)}
            }
            setTimeout(poll,2000)
          }catch(err){popup?.close();failed(err)}
        }
        return
      }
      const w=getWorld()
      const maxParallel=status.maxParallel||2
      const previous=w.usage?.runs[0]
      const current=status.models.includes(lastModel)?lastModel:status.model
      const actions=link?`<button class="mini" id="disconnectLink">${text('Disconnect','Rozłącz')}</button>`:
        '<button class="mini" id="logout">Sign out</button>'
      const account=`<div class="row split"><b>ChatGPT connected${status.plan?' · '+esc(status.plan):''}</b>${actions}</div>`+
        (link?`<div class="fine">${text('Confirm each run or sign out in the local window.','Każdą sesję zatwierdzisz w lokalnym oknie. Tam też możesz się wylogować.')}</div>`:'')
      if(run){
        content(account+`<h3 translate="no">${esc(run.model)}</h3>
          <p>${run.record.total.sent} / ${run.limit} decision${run.limit===1?'':'s'} requested · ${run.record.total.applied} action${run.record.total.applied===1?'':'s'} started</p>
          <div class="fine">${run.parallel} parallel slot${run.parallel===1?'':'s'} · ${run.record.fast?'Fast':'Standard'} speed · ${run.record.rejected} rejected</div>
          <p id="runTotal"></p>
          <button class="outline" id="runCost">View usage & cost</button>
          <p>${w.agents.filter(a=>a.controlled && !a.standby).map(a=>a.name).join(', ')}</p>
          <p>This window pauses the village and new requests. During play, the clock keeps running while Codex replies. Only waiting villagers pause. Urgent decisions go first.</p>
          <button id="stop" class="gold">Stop run & pause</button>`)
        $('stop').onclick=()=>{stop('Codex stopped. World paused.');$('modal').close()}
        $('runCost').onclick=usage.open
        usage.paint()
      }else{
        content(account+note+`<label class="split">Model<select id="model" translate="no">${status.models.map(name=>'<option value="'+esc(name)+'" '+(current===name?'selected':'')+'>'+esc(name)+'</option>').join('')}</select></label>
          <label class="split" id="speedChoice">Model speed<select id="modelSpeed">
            <option value="standard">Standard</option><option value="fast">Fast · higher usage</option>
          </select></label>
          <div class="fine cost-preview" id="rates"></div>
          <label class="split">Reflection effort<select id="reflection">
            <option value="economy">Economy</option><option value="default">Model default</option>
          </select></label>
          <label class="split">Parallel decisions<select id="parallel">
            ${[1,2,4,6,10].filter(n=>n<=maxParallel).map(n=>'<option value="'+n+'">'+n+(n===1?' villager':' villagers')+'</option>').join('')}
          </select></label>
          <div class="fine">${status.maxParallel?'Each villager gets a private JSON decision. Replies take effect as they arrive.':'This server supports two simultaneous decisions. Restart MINDSETtlers to enable batches and habits.'}</div>
          <label class="split">Decision limit<input id="limit" type="number" min="1" max="1000" value="20"></label>
          <label class="split">Token target<input id="tokenTarget" type="number" min="1" placeholder="Optional"></label>
          <div class="fine">A token target limits the first batch to two decisions. Turns in progress can exceed the target. More parallel decisions can use your allowance faster.</div>
          <p class="notice" id="pauseAfter">${status.maxParallel?'Villagers can repeat a habit for up to 64 actions or 120 seconds. New information can interrupt it.':'One reflection can plan up to six actions.'} At the limit the world pauses after authorized work finishes.</p>
          <div class="row split"><b>Villagers</b><button class="mini" id="all">Deselect all</button></div>
          <div class="grid">${roster(w).map(a=>`<label><input type="checkbox" checked value="${a.id}">${face(a.id,26)}${a.name}</label>`).join('')}</div>
          <div class="fine">Each decision sends rules, memories, conversations, opinions and library excerpts to Codex and uses your subscription. Nightly reviews and daily reflections use additional tokens within regular turns. The limit counts attempts. Unselected villagers still use energy. New arrivals in Codex mode wait safely until first selected or switched to the demo. Starting the run resumes the clock.</div>
          <button id="start" class="gold">Start Codex run</button>`)
        $('parallel').value=String(Math.min(previous?.parallel||maxParallel,maxParallel))
        $('reflection').value=previous?.parallel && previous.reflection || 'economy'
        const pricing=()=>$('rates').innerHTML=ratePreview($('model').value,$('modelSpeed').value==='fast',status.plan)
        $('modelSpeed').onchange=pricing
        $('model').onchange=()=>{
          const model=$('model').value
          $('modelSpeed').value='standard'
          $('speedChoice').hidden=!status.fastModels?.includes(model)
          for(const option of $('reflection').options){
            const effort=status.efforts?.[model]?.[option.value]
            option.textContent=(option.value==='economy'?'Economy':'Model default')+(effort?' · '+effort:'')
          }
          pricing()
        }
        $('model').onchange()
        const boxes=[...$('account').querySelectorAll('.grid input')]
        const validate=()=>{
          $('start').disabled=!$('model').value || !boxes.some(b=>b.checked) || !$('limit').value || !$('limit').checkValidity() || !$('tokenTarget').checkValidity()
          $('all').textContent=boxes.every(b=>b.checked)?'Deselect all':'Select all'
        }
        $('all').onclick=()=>{
          const select=!boxes.every(b=>b.checked)
          boxes.forEach(b=>b.checked=select)
          validate()
        }
        $('account').oninput=validate
        validate()
        $('start').onclick=async()=>{
          const model=$('model').value,limit=Number($('limit').value),reflection=$('reflection').value
          const tokenTarget=Number($('tokenTarget').value)||Infinity
          const ids=boxes.filter(b=>b.checked).map(b=>Number(b.value))
          $('start').disabled=true
          try{
            const settings={model,limit,reflection,parallel:Number($('parallel').value),fast:$('modelSpeed').value==='fast'}
            if(link){
              awaitingApproval=true
              content(`<p>${text('Approve the model and decision limit in the local window to start.','Aby rozpocząć, zatwierdź model i limit decyzji w lokalnym oknie.')}</p>
                <button class="gold" id="showApproval">${text('Show local window','Pokaż lokalne okno')}</button>
                <button class="outline" id="cancelApproval">${text('Cancel and disconnect','Anuluj i rozłącz')}</button>`)
              $('showApproval').onclick=link.focus
              $('cancelApproval').onclick=link.close
            }
            const {id,format,nightReview:structuredNight=false,habits=false,parallel,fast}=await request('start',settings)
            awaitingApproval=false
            if(!valid()){request('stop',{id}).catch(()=>{});return}
            lastModel=model
            const record=beginRun(w,{model,limit,tokenTarget,fast,plan:status.plan,parallel:parallel||2})
            Object.assign(record,{batches:0,rejected:0,latencyMs:0})
            record.reflection=format>=3?reflection:'economy'
            const session=run={id,format,structuredNight,habits,model,limit,tokenTarget,parallel:record.parallel,
              pending:new Map(),record,world:w,next:0,results:[]}
            session.send=dispatchTurns(id,!!parallel,(...args)=>receive(session,...args),error=>{
              if(run===session)stop('Codex stopped. '+error.message+' World paused.','Failed')
            })
            startModel(w,ids)
            $('modal').close()
            setPaused(false)
            paint()
            refresh()
            toast('Codex enabled for '+ids.length+' · '+limit+(limit===1?' decision':' decisions'))
          }catch(err){
            awaitingApproval=false
            if(link?.connected && valid()){lastError=err.message;open()}
            else failed(err)
          }
        }
      }
      if(link){
        $('disconnectLink').onclick=link.close
        return
      }
      $('logout').onclick=async()=>{
        stop()
        $('logout').disabled=true
        try {await request('logout'); if(valid())open()} catch(err){failed(err)}
      }
    }
    content('<p>Checking your local Codex installation…</p>')
    request('status').then(config).catch(failed)
  }
  link?.onClose(reason=>{
    ++version
    awaitingApproval=false
    signedIn=false
    lastModel=lastError=''
    stop()
    if($('account') && $('modal').open)$('modal').close()
    paint()
    toast(reason||text('Codex disconnected.','Rozłączono z Codex.'))
  })
  $('modal').addEventListener('close',()=>{
    version++
    if(awaitingApproval)link.close()
  })
  $('codex').onclick=open
  paint()
  return {stop,tick,followed,get running(){return !!run}}
}
