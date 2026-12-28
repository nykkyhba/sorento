import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {pages} from './views.js'
const dir=mkdtempSync(join(tmpdir(),'sorento-touch-')),file=join(dir,'mail'),baseURL='http://127.0.0.1:3196'
const server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'3196',HOST:'127.0.0.1',SITE_URL:baseURL,DB:':memory:',ADMIN_KEY:'club-admin',PREVIEW_FILE:file,SMTP_HOST:'',NODE_ENV:'test'}})
server.stderr.pipe(process.stderr)
let browser
try{
await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('server')})])
browser=await chromium.launch({channel:'chrome'})
const errors=[]
async function phone(){
 const ctx=await browser.newContext({baseURL,isMobile:true,hasTouch:true,deviceScaleFactor:2,viewport:{width:360,height:740}})
 const p=await ctx.newPage();p.setDefaultTimeout(5000);p.on('pageerror',e=>errors.push(e.message));return p
}
const p=await phone(),a=await phone()
async function check(p,name){
 await p.waitForTimeout(120)
 const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
 if(overflow>1)errors.push(name+' overflow '+overflow)
}
for(const path of [...Object.keys(pages).filter(k=>k!='/admin'),'/unknown']){
 const r=await p.goto(path);assert.equal(r.status(),path==='/unknown'?404:200,path)
 await check(p,path)
}
console.log('mobile routes',Object.keys(pages).length)
await p.goto('/account')
await p.tap('#switch')
await p.fill('[name=login]','mobilecheck')
await p.fill('[name=password]','password-test')
await p.fill('[name=email]','mobile@example.org')
await p.tap('.auth [type=submit]')
await p.waitForSelector('#confirmMail input:visible')
await p.fill('#confirmMail input',readFileSync(file,'utf8'))
await p.tap('.auth [type=submit]')
await p.waitForSelector('#personal')
await p.goto('/builder?add=0,2')
await p.tap('#recipe .wide')
await p.tap('.edit')
await p.tap('.extras label:first-child')
await p.tap('#recipe .wide')
await p.waitForSelector(".line")
const second=await p.context().newPage()
await second.goto(baseURL+'/cart')
await second.tap('[data-plus]')
await p.tap('#submit')
await p.waitForSelector('#cart-notice')
await p.tap('#cart-notice a')
await p.waitForSelector('.qty')
assert((await p.textContent('.qty')).includes('2'))
await second.close()
await p.tap('#submit')
await p.fill('[name=name]','Иван')
await p.fill('[name=phone]','79000000000')
await p.getByText('Курьер',{exact:true}).tap()
await p.tap('.map-btn')
await p.fill('#map-panel input','Кирова')
await p.tap('.street-results button')
await check(p,'map')
await p.getByText('Самовывоз',{exact:true}).first().tap()
await p.evaluate(()=>document.querySelector('[name=slot] option:checked').value='2001-01-01 10:00')
await p.tap('#confirm')
await p.waitForFunction(()=>document.querySelector('[name=slot]')?.value==='')
assert.equal(await p.inputValue('[name=name]'),'Иван')
await p.selectOption('[name=slot]',{index:1})
await p.tap('#confirm')
await p.waitForSelector('#code')
await a.goto('/account')
await a.fill('[name=login]','sorento.admin')
await a.fill('[name=password]','club-admin')
await a.tap('.auth .wide')
await a.waitForSelector('#salesTab')
const tabs=await a.locator('[data-tab]').evaluateAll(ns=>ns.map(n=>n.id))
for(const width of [320,844,390]){
 await a.setViewportSize({width,height:width===844?390:820})
 for(const id of tabs){
 if(!await a.isVisible('#'+id))await a.tap('#more')
 await a.tap('#'+id)
 await a.waitForSelector('#'+id+'[aria-pressed=true]',{state:'attached'})
 await check(a,id+' '+width)
 }
}
console.log('admin tabs',tabs.length)
await a.tap('#salesTab')
await a.tap('#club-switch button:has-text("Доска")')
await a.tap('#lanes button:has-text("Начать готовить")')
await a.waitForSelector('#lanes div:nth-child(2) .club-entry')
assert.equal((await a.request.post('/api/admin',{data:{id:1,previous:0,stage:2}})).status(),409)
await p.goto('/account');await p.waitForSelector('#history .stage1')
await p.tap('#history summary')
await check(p,'account')
assert.deepEqual(errors,[])
console.log('OK touch checkout map admin profile')
}finally{await browser?.close();server.kill();rmSync(dir,{recursive:true,force:true})}
