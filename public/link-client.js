// The site cannot call /api, handle OAuth callbacks or borrow a site owner's
// account. A fresh, user-opened loopback window owns one revocable channel.
import {$,esc,icon} from './ui.js'
import {language} from './language.js'
import {currentSite} from './sites.js'

const text=(en,pl)=>language()==='pl'?pl:en
const launch='npm exec --package=https://codeload.github.com/lkacz/hearthvale/tar.gz/refs/heads/main --package=@openai/codex@latest -- hearthvale'
const problem=()=>text('The local Codex window disconnected.','Połączenie z lokalnym oknem Codex zostało przerwane.')
const portKey='hearthvale.linkPort'
function lastPort(){
  try{return Number(localStorage.getItem(portKey))||4173}catch{return 4173}
}

export function createLink(showDialog){
  let active=null,remoteClosed=()=>{}
  const visible=()=>$('modal').open && $('linkSetup')
  function status(message,error=false){
    if(!visible())return
    const box=$('linkStatus')
    box.textContent=message
    box.classList.toggle('error',error)
    box.hidden=!message
    $('linkFocus').hidden=!active?.port
  }
  function release(session,reason,notify=true){
    if(!session || session!==active)return
    active=null
    clearTimeout(session.timer)
    clearInterval(session.poll)
    window.removeEventListener('message',session.hello)
    session.port?.postMessage({type:'close'})
    session.port?.close()
    // Let the local window finish its own sign-out if it initiated closure.
    if((!reason || !session.port) && !session.popup.closed)session.popup.close()
    for(const entry of session.pending.values())entry.reject?.(new Error(reason||problem()))
    session.pending.clear()
    if(visible()){
      $('linkOpen').disabled=false
      $('linkPort').disabled=false
      status(reason,!!reason)
    }
    if(session.status && notify)remoteClosed(reason)
  }
  function accept(session,ready,data){
    if(session!==active)return
    if(data?.type==='closed')return release(session,data.reason==='shape'?text(
      'Village and helper versions differ. Reload the website and restart the helper using the current command.',
      'Wersje wioski i łącznika są różne. Odśwież stronę i uruchom łącznik ponownie, używając aktualnego polecenia.'):problem())
    if(!session.status){
      if(data?.type!=='ready' || !visible())return release(session,problem())
      const s=data.status
      if(!s?.available || !s.signedIn || !Array.isArray(s.models) || !s.models.length ||
        !s.models.every(name=>typeof name==='string') || !Number.isInteger(s.maxParallel) ||
        s.maxParallel<1 || s.maxParallel>10)return release(session,problem())
      session.status=s
      try{localStorage.setItem(portKey,String(session.number))}catch{}
      window.focus()
      ready()
      return
    }
    const job=session.pending.get(data?.seq)
    if(!job)return
    if(data.type==='response' && job.resolve){
      session.pending.delete(data.seq)
      if(data.error)job.reject(new Error(data.error))
      else job.resolve(data.result)
    }else if(data.type==='result' && job.items){
      const item=job.items.get(data.index)
      if(!item)return release(session,problem())
      job.items.delete(data.index)
      if(!job.items.size)session.pending.delete(data.seq)
      const error=data.error
      job.settle(item,data.result,error?Object.assign(new Error(error.message),error):null)
    }else release(session,problem())
  }
  function connect(ready){
    if(active || location.origin!==currentSite || !$('linkPort').reportValidity())return
    const number=Number($('linkPort').value)
    const origin='http://127.0.0.1:'+number
    const popup=window.open(origin+'/link.html?lang='+language(),'_blank','popup,width=490,height=710')
    if(!popup)return status(text('Allow pop-ups for MINDSETtlers and try again.','Zezwól stronie MINDSETtlers na otwieranie okien i spróbuj ponownie.'),true)
    const session=active={popup,number,seq:0,pending:new Map()}
    $('linkOpen').disabled=true
    $('linkPort').disabled=true
    status(text('Waiting for the local window…','Oczekiwanie na lokalne okno…'))
    session.hello=e=>{
      if(session!==active || e.origin!==origin || e.source!==popup ||
        e.data?.type!=='hearthvale-link' || e.data.v!==1 || e.ports.length!==1)return
      window.removeEventListener('message',session.hello)
      clearTimeout(session.timer)
      const port=session.port=e.ports[0]
      port.onmessage=event=>accept(session,ready,event.data)
      port.onmessageerror=()=>release(session,problem())
      port.postMessage({type:'hello',v:1})
      status(text('Approve the connection in the local window. Keep that window open during play.',
        'Zatwierdź połączenie w lokalnym oknie. Pozostaw je otwarte na czas gry.'))
    }
    window.addEventListener('message',session.hello)
    session.poll=setInterval(()=>{if(popup.closed)release(session,problem())},500)
    session.timer=setTimeout(()=>release(session,text(
      'No response on port '+number+'. Start the latest MINDSETtlers helper and check the port shown in the terminal.',
      'Brak odpowiedzi na porcie '+number+'. Uruchom aktualny łącznik MINDSETtlers i sprawdź port w terminalu.')),8500)
  }
  function open(ready){
    if(active?.status)return ready()
    const t=text
    showDialog(t('Connect Codex','Połącz Codex'),`<div id="linkSetup" translate="no" class="body">
      <p>${t('Use your own ChatGPT subscription with this village. Sign-in stays on your computer. Each run needs your approval.',
        'Użyj własnej subskrypcji ChatGPT w tej wiosce. Logujesz się na swoim komputerze i zatwierdzasz każdą sesję osobno.')}</p>
      <section><h3><span>1</span>${t('Start the local helper','Uruchom lokalny łącznik')}</h3>
        <p>${t('On this computer, run the command in a terminal and leave it open. Already running MINDSETtlers locally? Skip to step 2.',
          'Na tym komputerze wykonaj polecenie w terminalu i pozostaw go otwartego. Jeśli MINDSETtlers już działa lokalnie, przejdź do kroku 2.')}</p>
        <div class="link-command"><code id="linkCommand">${esc(launch)}</code>
          <button class="mini" id="linkCopy">${t('Copy','Kopiuj')}</button></div>
        <div class="fine">${t('Requires','Wymagany jest')} <a href="https://nodejs.org/en/download" target="_blank" rel="noopener noreferrer">Node.js 22+</a>.
        ${t('npm downloads the','npm pobierze')} <a href="https://github.com/lkacz/hearthvale#connect-codex" target="_blank" rel="noopener noreferrer">${t('MINDSETtlers code','kod MINDSETtlers')}</a>
        ${t('and the OpenAI Codex CLI. Review the packages when prompted. On Windows use Command Prompt.',
          'i Codex CLI od OpenAI. Sprawdź pakiety przed akceptacją. W Windows użyj Wiersza polecenia.')}</div>
      </section>
      <section><h3><span>2</span>${t('Link this village','Połącz tę wioskę')}</h3>
        <p>${t('Enter the port printed in the terminal. In the new window, allow access and sign in with ChatGPT. Then choose villagers, a model and a decision limit.',
          'Wpisz port z terminala. W nowym oknie zezwól na połączenie i zaloguj się przez ChatGPT. Potem wybierz mieszkańców, model i limit decyzji.')}</p>
        <div class="link-actions"><label>Port<input type="number" inputmode="numeric" id="linkPort" min="1024" max="65535" required value="${lastPort()}"></label>
          <button id="linkOpen" class="gold">${icon('terminal',18)}${t('Open local window','Otwórz lokalne okno')}</button></div>
        <p id="linkStatus" role="status" hidden></p>
        <button id="linkFocus" class="outline" hidden>${t('Show local window','Pokaż lokalne okno')}</button>
      </section>
      <div class="fine">${t('Keep your village in this tab. The helper uses only this computer (127.0.0.1). On a phone, use the browser demo or open this site on a computer.',
        'Wioska pozostanie w tej karcie. Łącznik działa na tym samym komputerze (127.0.0.1). Na telefonie możesz używać wersji demo lub otworzyć stronę na komputerze.')}</div>
    </div>`)
    $('linkOpen').onclick=()=>connect(ready)
    $('linkFocus').onclick=()=>active?.popup.focus()
    $('linkCopy').onclick=async e=>{
      const button=e.currentTarget
      try{
        await navigator.clipboard.writeText(launch)
        button.textContent=t('Copied','Skopiowano')
      }catch{
        const range=document.createRange()
        range.selectNodeContents($('linkCommand'))
        window.getSelection().removeAllRanges()
        window.getSelection().addRange(range)
        button.textContent=t('Copy selection','Skopiuj zaznaczenie')
      }
    }
  }
  $('modal').addEventListener('close',()=>{if(!active?.status)release(active,'',false)})
  async function request(type,settings){
    const session=active
    if(!session?.status)throw new Error(problem())
    if(type==='status')return session.status
    if(type!=='start' && type!=='stop')throw new Error(problem())
    if(type==='start')session.popup.focus()
    // The local window discards late results after stop. Release references
    // to the old village and pending avatars even if the tab stays paired.
    if(type==='stop')for(const [key,job] of session.pending)if(job.items)session.pending.delete(key)
    const seq=++session.seq
    return new Promise((resolve,reject)=>{
      session.pending.set(seq,{resolve,reject})
      session.port.postMessage({type,seq,...(type==='start'?{settings}:{})})
    })
  }
  function dispatchTurns(id,streaming,settle,disconnected){
    const session=active
    return items=>{
      if(session!==active || !session?.status)return disconnected(new Error(problem()))
      const seq=++session.seq
      session.pending.set(seq,{settle,items:new Map(items.entries())})
      session.port.postMessage({type:'batch',seq,turns:items.map(x=>x.input)})
    }
  }
  return {open,request,dispatchTurns,get connected(){return !!active?.status},
    onClose(fn){remoteClosed=fn},focus(){active?.popup.focus()},
    close(){release(active,'')}}
}
