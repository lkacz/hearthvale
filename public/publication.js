import {currentSite} from './sites.js'

// Shared by the static publisher and the local server. The default game URL
// still honours the visitor's saved language. /pl opens directly in Polish.
export const pages={
  '/':['game','en'], '/pl':['game','pl'],
  '/aggression':['report','en'], '/agresja':['report','pl']
}
const copy={
  game:{
    en:['MINDSETtlers · AI village simulation',
      'Run a village of autonomous agents in your browser. Change resources and personalities to see how friendships, trade and laws emerge.'],
    pl:['MINDSETtlers · Symulacja wioski AI',
      'Obserwuj wioskę autonomicznych agentów w przeglądarce. Zmieniaj dostępność zasobów i osobowość mieszkańców, by zbadać, jak powstają przyjaźnie, handel i prawa.']
  },
  report:{
    en:['Aggression in five worlds · MINDSETtlers',
      'Explore 192 village simulations. Compare attacks under scarcity and abundance, examine the role of theft and download the data and methods.'],
    pl:['Agresja w pięciu światach · MINDSETtlers',
      'Poznaj wyniki 192 symulacji wioski. Porównaj agresję w warunkach niedoboru i dostatku, sprawdź rolę kradzieży i pobierz dane oraz opis metody.']
  }
}
// A plain file server can serve public/ without the bilingual page routes.
export function reportLink(lang){
  if(globalThis.document && !document.querySelector('link[rel=canonical]'))
    return '/agresja.html?lang='+lang
  return lang==='pl'?'/agresja':'/aggression'
}
export function introduction(lang){
  return lang==='pl'?`<strong>Symulacja społeczeństwa AI</strong>
    <p>W MINDSETtlers każdy mieszkaniec ma własną pamięć, osobowość i potrzeby. Obserwuj, jak mieszkańcy uczą się zdobywać jedzenie, budują domy i głosują nad prawami wioski.</p>
    <p>W parametrach świata wybierz Niebo lub Piekło. Co stanie się z przyjaźniami, kiedy zabraknie żywności? Demo działa w przeglądarce. Możesz też połączyć własne konto Codex.</p>
    <a href="${reportLink(lang)}" target="_blank" rel="noopener">Agresja w pięciu światach · 192 symulacje ↗</a>
    <a href="/" lang="en" hreflang="en">English</a>`:
    `<strong>AI society simulator</strong>
    <p>Each villager in MINDSETtlers has a personality, memories and needs. Watch autonomous agents learn how to find food, build homes and vote on laws.</p>
    <p>Choose Heaven or Hell in World parameters. What happens to friendships when food runs out? The demo runs in your browser. You can also connect your own Codex account.</p>
    <a href="${reportLink(lang)}" target="_blank" rel="noopener">Aggression in five worlds · 192 simulations ↗</a>
    <a href="/pl" lang="pl" hreflang="pl">Polski</a>`
}
export function renderPage(html,path){
  const [type,lang]=pages[path]
  const [title,description]=copy[type][lang]
  const pl=lang==='pl',report=type==='report'
  const url=currentSite+path
  const alternate=Object.entries(pages).filter(([,v])=>v[0]===type)
  const image=currentSite+'/share-'+type+'-'+lang+'.jpg'
  const data={'@context':'https://schema.org',url,description,inLanguage:lang,image,
    ...(report?{'@type':'Article',headline:title.split(' · ')[0],datePublished:'2026-12-16'}:
      {'@type':'VideoGame',name:'MINDSETtlers',gamePlatform:'Web browser',genre:'Simulation'})}
  const head=`<meta name="description" content="${description}">
<link rel="canonical" href="${url}">
${alternate.map(([p,[,l]])=>`<link rel="alternate" hreflang="${l}" href="${currentSite+p}">`).join('\n')}
<link rel="alternate" hreflang="x-default" href="${currentSite+alternate[0][0]}">
<meta property="og:site_name" content="MINDSETtlers">
<meta property="og:type" content="${report?'article':'website'}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:locale" content="${pl?'pl_PL':'en_US'}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${title}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${image}">
<script type="application/ld+json">${JSON.stringify(data)}</script>`
  if(report && !pl){
    // Preserve both strings for instant switching and the offline HTML.
    html=html.replace(/data-en="([^"]*)"([^>]*)>([^<]*)</g,(_,en,attrs,polish)=>
      `data-en="${en}" data-pl="${polish.replaceAll('"','&quot;')}"${attrs}>${en}<`)
      .replace('id="lang" lang="en" translate="no">EN','id="lang" lang="pl" translate="no">PL')
  }
  if(report && pl)html=html.replace('class="logo" href="/"','class="logo" href="/pl"')
  return html.replace(/<html lang="\w+">/,`<html lang="${lang}">`)
    .replace(/<title>[^<]+<\/title>/,`<title>${title}</title>`)
    .replace('<!-- search metadata -->',()=>head)
    .replace('<!-- introduction -->',()=>introduction(lang))
}

export function sitemap(){
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Object.keys(pages).map(p=>`  <url><loc>${currentSite+p}</loc></url>`).join('\n')}
</urlset>\n`
}
