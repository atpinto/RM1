// Collects the Stata output printed on a rendered copy of the site into stata-output.json.
//
//     quarto run _design/stata-cache.js                (the last render of this site)
//     quarto run _design/stata-cache.js docs/alternative_format_2027   (or another rendered copy)
//
// _setup.R uses that file on a computer without Stata: a Stata chunk whose code is unchanged
// shows its stored output; a chunk that is new or edited shows its code only. On a computer
// with Stata the chunks are always run and this file is ignored.
// Run this script again after a render with Stata to refresh the stored output.
import {existsSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import process from 'node:process'
import {parse} from './html.js'
const here=dirname(fileURLToPath(import.meta.url)),out=join(here,'..','stata-output.json')
const modules=join(process.argv[2]||join(here,'..','_site'),'modules')
const store=existsSync(out)?JSON.parse(readFileSync(out,'utf8')):{}
const linesOf=pre=>pre.text().replace(/\n+$/,'').split('\n')
for(const m of readdirSync(modules).sort())for(const f of readdirSync(join(modules,m)).filter(f=>f.endsWith('.html')).sort()){
  for(const pre of parse(readFileSync(join(modules,m,f),'utf8')).select('pre.stata')){
    const lines=linesOf(pre),code=lines.filter(l=>!l.startsWith('##'))
    if(code.length===lines.length){                       // output printed below the code, not in it?
      const below=pre.around(e=>e.has('cell'))?.select('.cell-output pre')??[]
      if(!below.length)continue                           // no output on this one
      for(const b of below)lines.push(...linesOf(b).map(l=>'## '+l))
    }
    store[code.map(l=>l.trim()).filter(Boolean).join('\n')]=lines
  }
}
writeFileSync(out,JSON.stringify(store,null,1))
console.log(Object.keys(store).length+' Stata chunks with output in stata-output.json')
