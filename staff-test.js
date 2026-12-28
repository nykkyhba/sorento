import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import {slots} from './checkout.js'
const dir=mkdtempSync(join(tmpdir(),'club-check-')),file=join(dir,'mail'),baseURL='http://127.0.0.1:3194'
const server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'3194',HOST:'127.0.0.1',SITE_URL:baseURL,DB:':memory:',ADMIN_KEY:'club-admin',PREVIEW_FILE:file,SMTP_HOST:'',NODE_ENV:'test'}})
server.stderr.pipe(process.stderr)
let browser
try{
await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('server')})])
browser=await chromium.launch({channel:'chrome'})
const errors=[]
async function page(width){
 const p=await browser.newPage({baseURL,viewport:{width,height:880}})
 p.setDefaultTimeout(4500);p.on('pageerror',e=>errors.push(e.message));return p
}
async function check(p,name){
 await p.waitForTimeout(200)
 for(const width of [1440,375,320]){
 await p.setViewportSize({width,height:850})
 await p.waitForTimeout(300)
 const delta=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
 if(delta)console.log(name,width,delta,await p.evaluate(()=>[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+3).slice(0,5).map(e=>e.tagName+e.className+e.outerHTML.slice(0,120))))
 assert(delta<=1)
 if(process.env.CLUB_SHOTS&&width===375)await p.screenshot({path:join(process.env.CLUB_SHOTS,name+'.jpg'),fullPage:true})
 }}
const p=await page(375),a=await page(1440)
async function post(p,k,data={},status=200){
 const r=await p.request.post('/api/'+k,{data});assert.equal(r.status(),status,k);return r.json()
}
const u={login:'taster',password:'only-test',email:'taster@example.org'}
const {id}=await post(p,'code',u)
await post(p,'register',{...u,challenge:id,code:readFileSync(file,'utf8')})
await post(a,'login',{login:'sorento.admin',password:'club-admin'})

const order={items:[{id:0,size:30,dough:'Тонкое',qty:2,add:[0,2]}],name:'Иван',phone:'79000000000',slot:slots()[0],payment:'Наличными',method:'Самовывоз'}
await post(p,'order',order)
await post(p,'staff',{},403)
await a.goto('/admin')
await a.waitForSelector('.shift')
await check(a,'overview')

await a.click('#theme')
await a.reload()
await a.waitForSelector('.night .shift')
await check(a,'night')
await a.click('.job')
await a.waitForSelector('.ticket')
await check(a,'night-orders')
await a.click('#more')
await a.click('#staffTab')
await a.click('.job:first-of-type')
await a.click('.staff-panel button:has-text("Сохранить")')
await a.waitForSelector('output:not(:empty)')
assert.deepEqual((await post(a,'staff')).alerts,[1,2,3,4])
await a.click('button:has-text("Проверить почту")')
await a.waitForSelector('p:has-text("Почта не настроена")')
await check(a,'staff')
const k=await page(375),login={login:'kitchen@sorento',password:'only-for-tests'}
await post(a,'staff',{action:'enable',password:login.password})
await k.goto('/account')
await k.fill('[name=login]',login.login)
await k.fill('[name=password]',login.password)
await k.press('[name=password]','Enter')
await k.waitForSelector('.kitchen .staff-panel')
await check(k,'kitchen')
for(const key of ['admin','staff','mail-test','backup','settings'])await post(k,key,{},403)
const rows=await post(k,'kitchen')
assert.deepEqual(Object.keys(rows[0]).sort(),['created','id','lines','method','slot','stage'])
assert.deepEqual(Object.keys(rows[0].lines[0]).sort(),['qty','title'])
await post(k,'kitchen',{id:1,previous:0,stage:3},403)
await k.click('button:has-text("Начать готовить")')
await k.waitForSelector('h3:has-text("Готовится")')
await a.setViewportSize({width:1440,height:950})
await a.goto('/admin?test=1#orders')
await a.click('#club-switch button:has-text("Доска")')
await a.dragAndDrop('#lanes .club-entry','#lanes>div:nth-child(3)')
await a.waitForSelector('#lanes>div:nth-child(3) .club-entry')
await post(a,'admin',{id:1,stage:3})
await a.goto('/admin?test=2#analytics')
await a.waitForSelector('#rankings .staff-panel:nth-child(2) .staff-bar')
assert.match(await a.innerText('#rankings'),/Маслины\s+2 шт/)
assert((await a.innerText('#rankings .delta')).replace(/\D/g,'').includes(String((await post(a,'admin'))[0].total)))
await check(a,'stats')
await post(a,'staff',{action:'disable'})
await post(k,'kitchen',{},403)
assert.deepEqual(errors,[])
console.log('Staff OK')
}finally{await browser?.close();server.kill();rmSync(dir,{recursive:true,force:true})}
