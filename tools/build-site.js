import {build,transform} from 'esbuild'
import {mkdir,readFile,writeFile,copyFile,readdir} from 'node:fs/promises'
import {basename} from 'node:path'
import {pages,renderPage,sitemap} from '../public/publication.js'

// Only publish application assets. The local Codex host, saved villages
// and developer files must never be copied into the public package.
const dir='.wrangler/site'
await mkdir(dir+'/fonts',{recursive:true})
const read=file=>readFile('public/'+file,'utf8')
const write=(file,value)=>writeFile(dir+'/'+file,value)
const files=(await readdir('public')).filter(name=>/^(?:clearing|cottages|glade)\.(?:webp|png)$|^(?:north|isometric|northern-faces\d?)\.png$|^share-(?:game|report)-(?:pl|en)\.jpg$/.test(name))
for(const file of [...files,'agresja.js','_headers','three-license.txt','fflate-license.txt',
  'fonts/dm.woff2','fonts/dm-ext.woff2','fonts/jersey.woff2','fonts/dm-license.txt','fonts/jersey-license.txt']){
  await copyFile('public/'+file,dir+'/'+file)
}
const {metafile}=await build({
  entryPoints:['public/app.js'],outdir:dir,bundle:true,format:'esm',splitting:true,
  minify:true,target:'es2022',metafile:true
})
// Start loading shared modules before the app imports them. 3D stays lazy.
const preload=Object.entries(metafile.outputs)
  .filter(([name,item])=>!item.entryPoint || /\/(connection|link-client)\.js$/.test(item.entryPoint))
  .filter(([name])=>Object.values(metafile.outputs).some(out=>out.entryPoint==='public/app.js' &&
    out.imports.some(i=>i.path===name && !/renderer3d|figure3d/.test(name))))
  .map(([name])=>`<link rel="modulepreload" href="${basename(name)}">`).join('\n')
const home=await read('index.html'),report=await read('agresja.html')
const styles=/<link rel="stylesheet" href="([\w-]+\.css)">/g
const css=await Promise.all([...home.matchAll(styles)].map(match=>read(match[1])))
await write('village.css',(await transform(css.join('\n'),{loader:'css',minify:true})).code)
const game=home.replace(styles,'').replace('</head>',preload+'\n<link rel="stylesheet" href="village.css">\n</head>')
// Public Cloudflare Web Analytics site token shared with lukaszkaczmarek.com.
// The local Codex server uses the original templates and never loads this.
const analytics=`<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"9eb24f96534742ae897c3cbeb4376df6"}'></script>`
for(const [path,[kind]] of Object.entries(pages)){
  const name=path==='/'?'index':path.slice(1)
  const html=renderPage(kind==='game'?game:report,path)
  await write(name+'.html',html.replace(/<\/body>\s*<\/html>\s*$/,analytics+'\n</body>\n</html>\n'))
}
await write('sitemap.xml',sitemap())
await write('robots.txt','User-agent: *\nAllow: /\n\nSitemap: https://mindsettlers.lukaszkaczmarek.com/sitemap.xml\n')
console.log('Built',Object.keys(pages).join(', '),'in',dir)
