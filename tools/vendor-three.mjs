// Keep the game self-contained and compatible with the original flat-file server.
import {readFile,writeFile,copyFile} from 'node:fs/promises'
const source=name=>new URL('../node_modules/three/'+name,import.meta.url)
const target=name=>new URL('../public/'+name,import.meta.url)
const browser=await readFile(source('build/three.module.min.js'),'utf8')
if(!browser.includes('./three.core.min.js'))throw Error('Check Three.js module layout')
await writeFile(target('three.js'),browser.replaceAll('./three.core.min.js','./three-core.js'))
await copyFile(source('build/three.core.min.js'),target('three-core.js'))
await copyFile(source('LICENSE'),target('three-license.txt'))
