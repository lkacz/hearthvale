import {$,esc,face,icon,stamp,tint} from './ui.js'
import {clock} from './sim.js'
import {t} from './i18n.js'
import {roster} from './roster.js'
import {attachment,diaryPreview,POST_LIMIT,DAY_LIMIT,BOOK_TITLE,BOOK_LENGTH,BOOK_LIMIT,
  COMMENT_LIMIT,COMMENT_LENGTH,libraryAuthor,publishBook,publishBookComment} from './archive.js'

const plural=(n,label,many=label+'s')=>n+' '+(n===1?label:many)
const when=time=>'Day '+clock({time}).day+' · '+stamp(time)
const drafts=new WeakMap(),commentDrafts=new WeakMap()
const author=(w,id)=>id==='observer'?`<span class="row observer-writer">${icon('quill',17)}Observer</span>`:
  w.agents[id].departed?`<span class="row">${face(id,25)}${esc(w.agents[id].name)}</span>`:
  `<button class="library-writer" data-person="${esc(id)}" style="color:${tint(id)}">
  ${face(id,29)}${esc(w.agents[id].name)}</button>`
const recipe=(w,p)=>p.item?`<div class="library-recipe">${icon('scroll',15)} ${esc(attachment(p.item,w.discovery===true,w))}</div>`:''
const byline=(w,p)=>`<div class="row split">${author(w,p.author)}
  <small>${when(p.time)}${p.life==null?'':' · Life '+esc(p.life)}</small>
</div>`
const replyTo=(w,p)=>`<small>Reply to ${esc(libraryAuthor(w,p.recipient))} · ${esc(p.replyTo)}</small>`
const message=p=>`<p dir="auto"${p.author==='observer'?' translate="no"':''}>${esc(p.text)}</p>`
const readers=p=>`<small>${esc(p.id)} · ${plural(p.readers.length,'reader')}</small>`

function card(w,p,threadSize,inside) {
  const discussion=inside?'':`<button class="mini" data-thread="${esc(p.thread)}">
    ${icon('mail',15)}${p.replyTo?'View thread':plural(threadSize-1,'reply','replies')}${icon('right',13)}</button>`
  const original=p.author==='observer'?' translate="no"':''
  const body=message(p)
  return `<article data-entry="${esc(p.id)}" class="library-card${p.title?' book-card':''}">
    ${byline(w,p)}
    ${p.replyTo?replyTo(w,p):''}
    ${p.title?`<details class="book-pages"${inside?' open':''}>
      <summary data-open-book="${esc(p.id)}">${icon('book',22)}<b dir="auto"${original}>${esc(p.title)}</b>
        <span class="book-toggle"><span>Read</span><span>Close</span>${icon('down',15)}</span></summary>
      ${body}</details>`:body}
    ${recipe(w,p)}
    <div class="row split library-meta">
      ${readers(p)}
      ${p.title?`<button class="mini comment-toggle" data-comments="${esc(p.id)}" aria-expanded="false">
        ${icon('speech',16)}Comments <b>${threadSize-1}</b>${icon('down',14)}</button>
        <button class="mini" data-comment-on="${esc(p.id)}">${icon('quill',15)}Add comment</button>`:
        threadSize>1 || p.replyTo?discussion:''}
    </div>
    ${p.title?'<div class="book-discussion" hidden></div>':''}
  </article>`
}

// Keep replies with their parent, even for books from older villages. A
// surviving reply to an expired comment still shows its original attribution.
function showComments(w,article,open=true){
  const id=article.dataset.entry
  const toggle=article.querySelector('[data-comments]')
  const panel=article.querySelector('.book-discussion')
  toggle.setAttribute('aria-expanded',String(open))
  panel.hidden=!open
  if(!open || panel.childElementCount)return
  const rows=w.library.posts.filter(p=>p.thread===id && p.replyTo)
  toggle.querySelector('b').textContent=rows.length
  const children=new Map([[id,[]],...rows.map(p=>[p.id,[]])])
  for(const p of rows)(children.get(p.replyTo)||children.get(id)).push(p)
  function branch(p){
    const replies=children.get(p.id)
    return `<div class="book-comment" data-comment="${esc(p.id)}" tabindex="-1">
      ${byline(w,p)}
      ${p.replyTo!==id?replyTo(w,p):''}
      ${message(p)}
      ${recipe(w,p)}
      <div class="row split comment-meta">${readers(p)}
        <button class="mini" data-comment-on="${esc(p.id)}">${icon('back',15)}Reply</button>
      </div>
      ${replies.length?`<details open class="comment-replies">
        <summary>${icon('down',14)}${plural(replies.length,'reply','replies')}</summary>
        ${replies.reverse().map(branch).join('')}</details>`:''}
    </div>`
  }
  panel.innerHTML=`<div class="book-reply-slot"></div>
    ${rows.length?children.get(id).map(branch).join(''):'<small>No comments yet. Start the discussion.</small>'}
    <small class="comment-limit">Each book keeps its ${COMMENT_LIMIT} latest comments, including replies.</small>`
}

function compose(w,button,save){
  const article=button.closest('.book-card')
  const target=button.dataset.commentOn
  const parent=w.library.posts.find(p=>p.id===target)
  if(!parent)return
  $('commentEditor')?.remove()
  showComments(w,article)
  const slot=button.closest('.book-comment')?.querySelector('.comment-meta')||article.querySelector('.book-reply-slot')
  slot.insertAdjacentHTML('afterend',`<form id="commentEditor" novalidate>
    <div class="row split"><label for="commentText">${parent.title?'Add comment':
      'Reply to '+esc(libraryAuthor(w,parent.author))+' · '+esc(parent.id)}</label>
      <small id="commentCount"></small></div>
    <textarea id="commentText" dir="auto" rows="3" placeholder="Share an observation or ask a question…" required></textarea>
    <small>Posted as Observer. Villagers can read and reply. Comments may be sent to Codex during a model run.</small>
    <p id="commentError" class="error" role="alert" hidden></p>
    <div class="row split"><button type="button" class="mini" id="cancelComment">Cancel</button>
      <button id="postComment" class="gold" type="submit">${icon('speech',16)}Post comment</button></div>
  </form>`)
  const editor=$('commentEditor'),text=$('commentText'),error=$('commentError')
  if(!commentDrafts.has(w))commentDrafts.set(w,new Map())
  const drafts=commentDrafts.get(w)
  text.value=drafts.get(target)||''
  text.oninput=()=>{
    drafts.set(target,text.value)
    $('commentCount').textContent=Array.from(text.value).length+' / '+COMMENT_LENGTH
    error.hidden=true
  }
  text.oninput()
  const panel=article.querySelector('.book-discussion')
  $('cancelComment').onclick=()=>{
    drafts.delete(target)
    editor.remove()
    button.focus()
  }
  editor.onsubmit=e=>{
    e.preventDefault()
    const result=publishBookComment(w,target,text.value,save)
    if(result.error){
      error.textContent=result.error
      error.hidden=false
      return
    }
    drafts.delete(target)
    panel.replaceChildren()
    showComments(w,article)
    const posted=panel.querySelector('[data-comment="'+result.post.id+'"]')
    posted.focus()
    posted.scrollIntoView({block:'nearest'})
  }
  text.focus()
  requestAnimationFrame(()=>{if(editor.isConnected)editor.scrollIntoView({block:'nearest'})})
}

function library(w,save) {
  const posts=w.library?.posts||[]
  $('archiveSection').innerHTML=`<div class="archive-intro">
      <div class="row split"><h3>Village library</h3>
        <button id="writeBook" class="gold" aria-expanded="false" aria-controls="bookEditor">${icon('quill',16)}Write a book</button></div>
      <small>Villagers share practical advice in books and discuss it in posts and replies. Reading an attached recipe teaches it. Your books stay alongside the latest ${BOOK_LIMIT} villager books and ${POST_LIMIT} posts.</small>
    </div>
    <form id="bookEditor" hidden novalidate>
      <label for="bookTitle">Book title</label>
      <input id="bookTitle" type="text" autocomplete="off" placeholder="Title, up to ${BOOK_TITLE} characters" required>
      <div class="row split"><label for="bookText">Book content</label><small id="bookCount"></small></div>
      <textarea id="bookText" rows="7" placeholder="Write the pages villagers can discover…" required></textarea>
      <small>Published as Observer. Villagers can read and reply. Excerpts and pages may be sent to Codex during a model run.</small>
      <p class="error" id="bookError" role="alert" hidden></p>
      <div class="row split"><button id="cancelBook" class="mini" type="button">Cancel</button>
        <button id="publishBook" class="gold" type="submit">${icon('book',16)}Publish book</button></div>
    </form>
    <small id="bookNotice" role="status" hidden></small>
    <div class="library-filters">
      <input id="librarySearch" type="search" placeholder="Search books, posts or recipes" aria-label="Search library">
      <select id="libraryAuthor" aria-label="Filter by author"><option value="">All writers</option>
        <option value="observer">Observer</option>
        ${roster(w).map(a=>`<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}
      </select>
    </div>
    <div class="row split"><label id="booksFilter"><input type="checkbox" id="booksOnly">Books only</label>
      <button class="mini" id="threadBack" hidden>${icon('back',15)}Back to results</button>
      <small id="libraryCount" role="status"></small></div>
    <section id="libraryFeed" aria-label="Posts"></section>
    <button id="libraryMore" class="outline" hidden>Show more</button>`
  let thread=null,shown=12
  const search=$('librarySearch'),writer=$('libraryAuthor'),feed=$('libraryFeed')
  function display(){
    const size=new Map(),titles=new Map()
    for(const p of posts){
      size.set(p.thread,(size.get(p.thread)||0)+1)
      if(p.title)titles.set(p.id,p)
    }
    const query=search.value.trim().toLowerCase()
    const book=titles.get(thread)
    const matches=book?[book]:thread?posts.filter(p=>p.thread===thread).reverse():posts.filter(p=>{
      if(writer.value && String(p.author)!==writer.value)return false
      if($('booksOnly').checked && !p.title)return false
      // Avoid duplicating book comments in the main feed. Search and
      // author filters can still find a comment and jump to its context.
      if(p.replyTo && titles.has(p.thread) && !writer.value && !query)return false
      if(!query || p.text.toLowerCase().includes(query) || p.title?.toLowerCase().includes(query))return true
      const labels=[p.id,libraryAuthor(w,p.author),when(p.time),p.item?attachment(p.item,w.discovery===true,w):'']
      if(p.author!=='observer')labels.push(p.title||'',p.text)
      return labels
        .some(s=>s.toLowerCase().includes(query) || t(s).toLowerCase().includes(query))
    })
    $('threadBack').hidden=!thread
    $('booksFilter').hidden=!!thread
    const books=matches.filter(p=>p.title).length
    $('libraryCount').textContent=(thread?'Thread '+thread+' · ':'')+
      (books?plural(books,'book')+(books<matches.length?' · '+plural(matches.length-books,'post'):''):plural(matches.length,'post'))
    $('libraryMore').hidden=shown>=matches.length
    const older=thread && matches[0]?.id!==thread?'<small>The first post is no longer in the library.</small>':''
    feed.innerHTML=older+(matches.length?matches.slice(0,shown).map(p=>card(w,p,size.get(p.thread),thread)).join(''):
      `<div class="archive-empty">${icon('book',28)}<p>${posts.length?'No entries match these filters.':'The shelves are empty. Write the first book or wait for a villager to contribute.'}</p></div>`)
    if(book)showComments(w,feed.querySelector('.book-card'))
  }
  function change(id=null){
    thread=id
    shown=12
    display()
    $('modal').scrollTop=0
  }
  search.oninput=writer.onchange=$('booksOnly').onchange=()=>change()
  $('threadBack').onclick=()=>change()
  $('libraryMore').onclick=()=>{shown+=12;display()}
  feed.addEventListener('toggle',e=>{
    if(e.target.matches('.book-pages[open]'))showComments(w,e.target.closest('.book-card'))
  },true)
  feed.onclick=e=>{
    const comment=e.target.closest('[data-comment-on]')
    if(comment)return compose(w,comment,save)
    const toggle=e.target.closest('[data-comments]')
    if(toggle)return showComments(w,toggle.closest('.book-card'),toggle.getAttribute('aria-expanded')!=='true')
    const row=e.target.closest('[data-thread]')
    if(row){
      const source=row.closest('[data-entry]').dataset.entry
      change(row.dataset.thread)
      const hit=[...feed.querySelectorAll('[data-comment]')].find(p=>p.dataset.comment===source)
      if(hit){hit.focus();hit.scrollIntoView({block:'center'})}
    }
  }
  const editor=$('bookEditor'),title=$('bookTitle'),text=$('bookText'),error=$('bookError'),notice=$('bookNotice')
  function rememberDraft(){
    drafts.set(w,{title:title.value,text:text.value})
    $('bookCount').textContent=Array.from(text.value).length+' / '+BOOK_LENGTH
    error.hidden=true
  }
  function openEditor(visible){
    editor.hidden=!visible
    $('writeBook').setAttribute('aria-expanded',String(visible))
    notice.hidden=true
    if(visible){
      title.value=drafts.get(w)?.title||''
      text.value=drafts.get(w)?.text||''
      rememberDraft()
      title.focus()
    }else $('writeBook').focus()
  }
  title.oninput=text.oninput=rememberDraft
  title.onkeydown=e=>{
    if(e.key==='Enter' && !e.isComposing){e.preventDefault();text.focus()}
  }
  $('writeBook').onclick=()=>openEditor(editor.hidden)
  $('cancelBook').onclick=()=>{drafts.delete(w);editor.reset();openEditor(false)}
  editor.onsubmit=e=>{
    e.preventDefault()
    const {post,error:problem}=publishBook(w,title.value,text.value)
    if(problem || save()===false){
      if(post){
        posts.shift()
        w.library.nextId--
      }
      error.hidden=false
      error.textContent=problem||'The browser could not save this book. Keep a copy and free some storage before publishing.'
      return
    }
    drafts.delete(w)
    editor.reset()
    openEditor(false)
    search.value=writer.value=''
    $('booksOnly').checked=false
    change()
    notice.textContent='Published “'+post.title+'” as Observer.'
    notice.hidden=false
  }
  display()
}

function diary(w) {
  const pages=[diaryPreview(w),...(w.diary?.entries||[])]
  $('archiveSection').innerHTML=`<section class="archive-intro">
      <h3>Scribe’s diary</h3>
      <small>Only observers can read this diary. The Scribe closes each entry at midnight and keeps ${DAY_LIMIT} completed days.</small>
    </section>
    <section id="scribeDiary" aria-label="Daily observations">
      <div class="diary-picker">
        <button id="earlierDay" class="icon" aria-label="Previous day">${icon('back',16)}</button>
        <select id="diaryDay" aria-label="Diary day">${pages.map((page,i)=>
          `<option value="${page.day}">Day ${page.day}${i?'':' · In progress'}</option>`).join('')}</select>
        <button id="laterDay" class="icon" aria-label="Next day">${icon('right',16)}</button>
      </div>
      <div id="diaryPage" aria-live="polite"></div>
    </section>`
  const picker=$('diaryDay')
  function turn(index){
    const page=pages[index]
    picker.selectedIndex=index
    $('earlierDay').disabled=index===pages.length-1
    $('laterDay').disabled=index===0
    const c=page.counts
    const metric=(label,value)=>`<div><b>${value||0}</b><small>${label}</small></div>`
    $('diaryPage').innerHTML=`
      <div class="row split"><h3>Day ${page.day}</h3>
        <small>${stamp(page.from)} – ${index?'00:00':stamp(w.time)}</small></div>
      <div class="diary-totals">${metric('Houses built',c.house)}${metric('Harvests',c.gather)}
        ${metric('Trades',c.trade)}${metric('Posts',c.publish)}${metric('Deaths',c.death)}</div>
      <h4>${icon('scroll',16)}Daily events</h4><p id="diaryFacts">${esc(page.facts)}</p>
      <h4>${icon('people',16)}Society</h4><p id="diarySociety">${esc(page.society)}</p>
      <h4>${icon('thought',16)}Psychology</h4><p id="diaryPsychology">${esc(page.psychology)}</p>
      <small class="diary-note">Based on recorded events and ${plural(page.samples,'mood sample')}. The Scribe checks each villager every 15 simulated seconds.</small>`
  }
  picker.onchange=()=>turn(picker.selectedIndex)
  $('earlierDay').onclick=()=>turn(picker.selectedIndex+1)
  $('laterDay').onclick=()=>turn(picker.selectedIndex-1)
  turn(0)
}

export function archiveView(w,showDialog,section='library',save=()=>{}) {
  showDialog('Village archives',`<div id="archiveView" class="body numeric">
    <div class="archive-tabs" role="group" aria-label="Archive">
      <button data-archive="library">${icon('mail',17)}Library</button>
      <button data-archive="diary">${icon('scroll',17)}Scribe’s diary</button>
    </div>
    <div id="archiveSection"></div>
  </div>`)
  const tabs=$('archiveView').querySelectorAll('[data-archive]')
  function show(key){
    for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.archive===key))
    if(key==='diary')diary(w)
    else library(w,save)
  }
  for(const tab of tabs)tab.onclick=()=>show(tab.dataset.archive)
  show(section)
}
