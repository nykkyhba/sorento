import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import {slots} from './checkout.js'
const dir=mkdtempSync(join(tmpdir(),'club-check-')),file=join(dir,'mail'),baseURL='http://127.0.0.1:3199'
const server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'3199',HOST:'127.0.0.1',SITE_URL:baseURL,DB:':memory:',ADMIN_KEY:'club-admin',PREVIEW_FILE:file,SMTP_HOST:'',NODE_ENV:'test'}})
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
 if(process.env.CLUB_SHOTS&&width===375)await p.screenshot({path:join(process.env.CLUB_SHOTS,name+'.jpg'),fullPage:false})
 }}
const p=await page(375),a=await page(1440)
async function post(p,k,data={},status=200){
 const r=await p.request.post('/api/'+k,{data});assert.equal(r.status(),status,k);return r.json()
}
const u={login:'taster',password:'only-test',email:'taster@example.org'}
const {id}=await post(p,'code',u)
await post(p,'register',{...u,challenge:id,code:readFileSync(file,'utf8')})
await post(a,'login',{login:'sorento.admin',password:'club-admin'})
await p.goto('/')
await p.click('.by-food')
await check(p,'ingredients')
await p.click('.food-filter .picked:first-of-type button:has-text("Грибы")')
await p.click('.food-filter .wide')
assert(await p.isVisible('article[data-id="6"]'))
assert(!await p.isVisible('article[data-id="0"]'))
await p.click('.reset-picks')
await p.click('article[data-id="6"] .peek')
await check(p,'quick')
await p.click('.quick-view button:has-text("40 см")')
await p.click('.quick-view button:has-text("Тонкое")')
assert.match(await p.getAttribute('.full-dish','href'),/size=40&thin=1/)
await p.click('.quick-view .wide')
await p.waitForSelector('.mobile-order')
await p.click('.mobile-order')
await p.waitForSelector('.line')
assert((await p.textContent('.line')).includes('Тонкое'))
const items=await p.evaluate(()=>JSON.parse(localStorage.sorento))
await p.click('.clear-cart');await p.click('.erase .soft')
assert(await p.isVisible('.line'))
await p.click('.clear-cart');await p.click('.erase .wide')
await p.waitForSelector('.empty-cart')
const order=await post(p,'order',{items,name:'Иван',phone:'79000000000',slot:slots()[0],payment:'Наличными',method:'Самовывоз'})
await post(a,'admin',{id:order.id,stage:3})
await post(p,'review',{id:order.id,body:'test',stars:4,ratings:{0:1}},400)
await p.goto('/account')
await p.click('#history summary')
await p.click('button:has-text("Оставить отзыв")')
await p.click('[aria-label="Оценка 5"]')
await p.click('.dish-votes button:nth-child(4)')
await p.fill('.club-dialog textarea','Грибы отличные')
await p.click('button:has-text("Отправить отзыв")')
await p.waitForSelector('.club-dialog',{state:'hidden'})
const stats=async()=> (await post(p,'me',{catalog:true})).stats[6]
assert.equal((await stats()).votes,0)
await post(a,'moderate',{id:order.id,state:1})
await p.goto('/')
await p.waitForSelector('.market-rating')
await p.selectOption('#sort','popular')
assert.equal(await p.locator('.grid article:visible').first().getAttribute('data-id'),'6')
assert.equal((await stats()).sum,4)
await post(a,'moderate',{id:order.id,state:2})
assert.equal((await stats()).votes,0)
assert.deepEqual(errors,[])
console.log('OK filters preview mobile cart clear ratings moderation popularity')
}finally{await browser?.close();server.kill();rmSync(dir,{recursive:true,force:true})}
