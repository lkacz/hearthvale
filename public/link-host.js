// This page runs on the visitor's loopback server. The opener can request
// village decisions. It never gets a login URL, local run ID or HTTP proxy.
import {dispatchTurns,request} from './turns.js'
import {drawMark} from './brand.js'
import {validVillageTurn} from './link-shape.js'
import {currentSite} from './sites.js'

const lang=new URLSearchParams(location.search).get('lang')==='pl'?'pl':'en'
const t=(en,pl)=>lang==='pl'?pl:en
const $=id=>document.getElementById(id)
const closed=t('Connection closed','Połączenie zakończone')
const local=t('Keep this window open while you play. Closing it disconnects the village.',
  'Zostaw to okno otwarte na czas gry. Zamknięcie go rozłączy wioskę.')
const signIn=t('Sign in with ChatGPT','Zaloguj się przez ChatGPT')
document.documentElement.lang=lang
drawMark($('brand'))
document.querySelector('link[rel=icon]').href=$('brand').toDataURL()

let port,watch,expiry,poll,profile,approval,run,lastSeq=0
const send=data=>port?.postMessage(data)
const response=(seq,result)=>send({type:'response',seq,result})
const reject=(seq,error)=>send({type:'response',seq,error})
function node(tag,text){
  const el=document.createElement(tag)
  el.textContent=text
  return el
}
function button(id,text,action,primary=false){
  const el=node('button',text)
  el.id=id
  el.classList.toggle('primary',primary)
  el.onclick=e=>{if(e.isTrusted && el.isConnected)action()}
  return el
}
function view(title,...body){
  $('screen').replaceChildren(node('h1',title),...body)
}
function stop(){
  const active=run
  run=null
  if(active)request('stop',{id:active.id}).catch(()=>{})
}
function closeLink(message=closed,reason){
  clearTimeout(expiry)
  clearTimeout(poll)
  clearInterval(watch)
  stop()
  approval=null
  profile=null
  send({type:'closed',reason})
  port?.close()
  port=null
  $('origin').hidden=true
  $('controls').replaceChildren()
  view(message,node('p',t('You can close this window. To reconnect, start from the village.',
    'Możesz zamknąć to okno. Aby połączyć się ponownie, wróć do wioski.')))
}
async function logout(){
  closeLink(t('Signing out…','Wylogowywanie…'))
  try{
    await request('logout')
    closeLink(t('Signed out of Codex','Wylogowano z Codex'))
  }catch{
    view(t('Sign-out failed','Nie udało się wylogować'),
      button('logout',t('Try again','Spróbuj ponownie'),logout,true),
      button('unlink',t('Close','Zamknij'),()=>window.close()))
  }
}
function consent(){
  $('site').textContent=new URL(currentSite).hostname
  $('origin').hidden=false
  $('controls').replaceChildren(button('unlink',t('Cancel','Anuluj'),()=>closeLink()))
  view(t('Connect this village?','Połączyć tę wioskę?'),
    node('p',t('Allow this tab to see your ChatGPT plan and available Codex models. Sign-in stays on this computer.',
      'Udostępnij tej karcie nazwę planu ChatGPT i listę modeli Codex. Dane logowania pozostaną na tym komputerze.')),
    node('small',t('Connecting uses no model turns. You will approve a model and a decision limit here before each run.',
      'Połączenie nie zużywa tokenów. Przed każdą sesją w tym oknie potwierdzisz model i limit decyzji.')),
    button('allowLink',t('Allow connection','Zezwól na połączenie'),()=>check(),true))
}

// Keep the sign-in flow in a separate tab with no opener. The fallback link
// covers browsers that block the popup, without passing a URL to the game.
async function login(){
  const popup=window.open('about:blank','_blank')
  if(popup)popup.opener=null
  view(t('Opening ChatGPT…','Otwieranie ChatGPT…'))
  try{
    const url=new URL((await request('login')).url)
    if(url.protocol!=='https:' || url.username || url.password ||
       !['https://auth.openai.com','https://auth.chatgpt.com','https://chatgpt.com'].includes(url.origin))
      throw new Error()
    if(!port){popup?.close();return}
    if(popup)popup.location.href=url.href
    const link=node('a',signIn+' ↗')
    link.href=url.href
    link.target='_blank'
    link.rel='noopener noreferrer'
    view(t('Finish signing in','Dokończ logowanie'),
      node('p',t('Complete sign-in on the official page, then come back here.',
        'Dokończ logowanie na oficjalnej stronie, a następnie wróć tutaj.')),link,
      button('checkLogin',t('Check sign-in','Sprawdź logowanie'),()=>check()))
    poll=setTimeout(()=>check(120),2000)
  }catch{
    popup?.close()
    if(port)loginView(true)
  }
}
function loginView(error=false){
  view(signIn,node('p',error?t('Sign-in did not finish. Please try again.','Nie udało się dokończyć logowania. Spróbuj ponownie.'):
    t('Use your subscription in a separate local MINDSETtlers profile. No API key is needed.',
      'Skorzystaj z subskrypcji na osobnym, lokalnym profilu MINDSETtlers. Klucz API nie jest potrzebny.')),
    button('login',signIn,login,true))
}
async function check(attempts=0){
  clearTimeout(poll)
  if(!attempts)view(t('Checking Codex…','Sprawdzanie Codex…'))
  else $('checkLogin').disabled=true
  const status=await request('status').catch(()=>null)
  if(!port)return
  if(!status?.available){
    view(t('Codex is unavailable','Codex jest niedostępny'),
      node('p',t('Check that the local server is running and the Codex CLI is installed and up to date.',
        'Sprawdź, czy serwer lokalny działa i czy na komputerze jest aktualna wersja Codex CLI.')),
      button('retry',t('Check again','Sprawdź ponownie'),()=>check(),true))
    return
  }
  if(!status.signedIn){
    if(attempts>1 && !status.error){
      $('checkLogin').disabled=false
      poll=setTimeout(()=>check(attempts-1),2500)
    }else loginView(!!status.error || attempts===1)
    return
  }
  $('controls').replaceChildren(button('unlink',t('Disconnect','Rozłącz'),()=>closeLink()),
    button('logout',t('Sign out','Wyloguj się'),logout))
  const {models,model,plan,maxParallel,fastModels,efforts}=status
  if(!models?.length){
    view(t('No models available','Brak dostępnych modeli'),
      node('p',t('Check your subscription or workspace access.','Sprawdź subskrypcję lub uprawnienia w obszarze roboczym.')),
      button('retry',t('Check again','Sprawdź ponownie'),()=>check(),true))
    return
  }
  clearTimeout(expiry)
  profile={available:true,signedIn:true,models,model,plan,maxParallel,fastModels,efforts}
  send({type:'ready',status:profile})
  idle()
}
function idle(){
  view(t('Village connected','Połączono z wioską'),
    node('p',t('Return to the village, choose the villagers and set your budget. Approve the run in this window.',
      'Wróć do wioski, wybierz mieszkańców i ustal budżet. Potwierdź sesję w tym oknie.')),
    node('small',local),
    button('return',t('Back to village','Wróć do wioski'),()=>window.opener?.focus(),true))
}

function decline(){
  clearTimeout(expiry)
  reject(approval.seq,t('Run declined.','Odrzucono sesję.'))
  approval=null
  idle()
}
function propose(seq,settings={}){
  const {model,parallel,limit,reflection,fast}=settings||{}
  if(run || approval || !profile.models.includes(model) || typeof fast!=='boolean' ||
    (fast && !profile.fastModels?.includes(model)) || !['economy','default'].includes(reflection) ||
    !Number.isInteger(limit) || limit<1 || limit>1000 ||
    !Number.isInteger(parallel) || parallel<1 || parallel>profile.maxParallel)
    return reject(seq,t('Invalid run settings.','Nieprawidłowe ustawienia sesji.'))
  approval={seq,settings:{model,limit,parallel,reflection,fast},until:Date.now()+120000}
  expiry=setTimeout(decline,120000)
  const list=node('dl','')
  const row=(label,value)=>list.append(node('dt',label),node('dd',value))
  row('Model',model)
  row(t('Decision limit','Limit decyzji'),limit)
  row(t('Speed','Szybkość'),fast?t('Fast · higher usage','Fast · większe zużycie'):t('Standard','Standardowa'))
  row(t('Reflection','Namysł'),reflection==='economy'?t('Economy','Oszczędny'):t('Default','Domyślny'))
  row(t('Parallel decisions','Równoległe decyzje'),parallel)
  view(t('Approve one run?','Zatwierdzić sesję?'),list,
    node('p',t('Village observations, memories and library excerpts will go to Codex. Each attempt uses your subscription. The decision limit does not cap tokens.',
      'Codex otrzyma obserwacje, wspomnienia i fragmenty książek. Próby obciążają Twoją subskrypcję. Limit decyzji nie ogranicza liczby tokenów.')),
    node('small',t('Starting replaces any active run on this local server.',
      'Uruchomienie zastąpi aktywną sesję na tym serwerze lokalnym.')),
    button('approveRun',t('Approve run','Zatwierdź sesję'),approve,true),
    button('declineRun',t('Decline','Odrzuć'),decline))
}
async function approve(){
  clearTimeout(expiry)
  const current=approval
  if(current.until<=Date.now())return decline()
  const {seq,settings}=current
  view(t('Starting Codex…','Uruchamianie Codex…'))
  try{
    const {id,format,parallel,fast,nightReview,habits}=await request('start',settings)
    if(current!==approval){request('stop',{id}).catch(()=>{});return}
    const session=run={id,format,limit:settings.limit,parallel,sent:0,pending:0,count:node('p','')}
    session.send=dispatchTurns(id,true,({seq,index},result,error)=>{
      if(run!==session)return
      session.pending--
      send({type:'result',seq,index,result,error:error?{
        message:error.message,code:error.code,usage:error.usage,model:error.model
      }:null})
    },()=>{if(run===session)closeLink()})
    approval=null
    response(seq,{format,parallel,fast,nightReview,habits})
    view(t('Codex is running','Sesja Codex trwa'),node('p',settings.model),session.count,node('small',local),
      button('return',t('Back to village','Wróć do wioski'),()=>window.opener?.focus(),true))
    updateCount()
  }catch{
    if(current!==approval)return
    approval=null
    reject(seq,t('Could not start Codex. Check account access and settings.',
      'Nie można uruchomić Codex. Sprawdź dostęp do konta i ustawienia.'))
    idle()
  }
}
function updateCount(){
  run.count.textContent=t('Decisions requested','Zlecone decyzje')+' · '+run.sent+' / '+run.limit
}
function batch(seq,turns){
  if(!run || !Array.isArray(turns) || !turns.length || run.pending+turns.length>run.parallel ||
    run.sent+turns.length>run.limit)return closeLink()
  if(!turns.every(turn=>validVillageTurn(turn,run.format)))return closeLink(
    t('Unexpected village data. Update the helper and restart it.',
      'Nieoczekiwane dane wioski. Zaktualizuj i uruchom ponownie łącznik.'),'shape')
  run.sent+=turns.length
  run.pending+=turns.length
  updateCount()
  run.send(turns.map(({prompt,meaningOptions,nightReview},index)=>({seq,index,input:{prompt,meaningOptions,nightReview}})))
}

// The browser delivers the second port only to our opener at the pinned
// origin. Receiving hello proves delivery before any consent button appears.
function connect(){
  const opener=window.opener
  if(window.top!==window || !opener || location.protocol!=='http:' ||
    !['127.0.0.1','localhost'].includes(location.hostname))return closeLink()
  const channel=new MessageChannel()
  port=channel.port1
  view(t('Checking the village…','Sprawdzanie wioski…'))
  expiry=setTimeout(()=>closeLink(),10000)
  watch=setInterval(()=>{if(opener.closed)closeLink()},1000)
  window.addEventListener('pagehide',()=>closeLink(),{once:true})
  let paired=false
  port.onmessageerror=()=>closeLink()
  port.onmessage=({data})=>{
    if(!port)return
    const {type,seq}=data||{}
    if(!paired && type==='hello' && data.v===1){
      paired=true
      clearTimeout(expiry)
      expiry=setTimeout(()=>closeLink(),600000)
      consent()
      return
    }
    if(type==='close' || !profile || !Number.isSafeInteger(seq) || seq<=lastSeq)return closeLink()
    lastSeq=seq
    if(type==='start')propose(seq,data.settings)
    else if(type==='batch')batch(seq,data.turns)
    else if(type==='stop'){
      if(approval)decline()
      stop()
      response(seq,{})
      idle()
    }else closeLink()
  }
  opener.postMessage({type:'hearthvale-link',v:1},currentSite,[channel.port2])
}
connect()
