import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import {slots} from './checkout.js'
const dir=mkdtempSync(join(tmpdir(),'club-check-')),file=join(dir,'mail'),baseURL='http://127.0.0.1:3193'
const server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'3193',HOST:'127.0.0.1',SITE_URL:baseURL,DB:':memory:',ADMIN_KEY:'club-admin',PREVIEW_FILE:file,SMTP_HOST:'',NODE_ENV:'test'}})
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
await post(p,'backup',{},403)
await p.goto('/builder?size=40&thin=1&add=0,2')
assert.equal(await p.locator('[name=add]:checked').count(),2)
await p.click('#recipe button:has-text("Сохранить рецепт")')
await p.fill('.club-dialog input','Моя пицца')
await p.click('.club-dialog .wide')
await p.waitForSelector('.club-dialog',{state:'hidden'})
await check(p,'builder')
await p.goto('/account')
await p.click('.cookbook summary');await p.waitForSelector('.cookbook a');await check(p,'recipes')
await p.click('.cookbook a');await p.waitForSelector('[name=add]:checked',{state:'attached'})
const recipe=JSON.parse((await post(p,'recipes'))[0].recipe)
assert.equal(recipe.size,40);assert.equal(recipe.dough,'Тонкое')
const order={items:[recipe],name:'Иван',phone:'79000000000',slot:slots()[0],payment:'Наличными',method:'Самовывоз'}
await post(p,'order',order)
await post(p,'review',{id:1,body:'test',stars:4},403)
await a.goto('/admin#orders')
await a.click('#club-switch button:has-text("Доска")')
await check(a,'board')
await a.click('#lanes button:has-text("Начать готовить")')
await a.waitForSelector('#lanes div:nth-child(2) .club-entry')
await a.click('#lanes button:has-text("Подробнее")')
await a.waitForSelector('.ticket details[open]')
await post(a,'admin',{id:1,stage:2})
await post(a,'admin',{id:1,stage:3})
assert.equal((await post(p,'history'))[0].events.length,4)
await p.goto('/account');await p.click('#history summary')
await p.click('button:has-text("Оставить отзыв")')
await p.click('[aria-label="Оценка 5"]');await p.fill('.club-dialog textarea','Очень вкусно')
await p.click('button:has-text("Отправить отзыв")')
await p.waitForSelector('.club-dialog',{state:'hidden'})
assert.equal((await post(p,'public-reviews')).length,0)
await a.goto('/admin?view=reviews#reviews');await a.click('button:has-text("Опубликовать")')
await a.waitForSelector('#workspace button:has-text("Скрыть")')
await p.goto('/');await p.waitForSelector('.quotes');await p.waitForSelector('.club-suggest')
await p.goto('/missing');await p.waitForSelector('.club-suggest a');await check(p,'lost')
await a.goto('/admin?view=menu#menu');await a.click('#newDish');await a.click('#previewDish');await check(a,'preview')
await a.goto('/admin?view=prices#prices');await a.click('[data-off="0"]')
await a.locator('#settings').evaluate(f=>f.requestSubmit());await a.click('.removal [value=remove]');await a.waitForSelector('[data-off="0"][aria-pressed=true]')
await a.waitForTimeout(500)
assert((await post(a,'settings')).off.includes(0))
await post(p,'order',order,409)
const backup=await a.request.post('/api/backup',{data:{}})
assert(backup.ok())
const path=join(dir,'copy.sqlite')
const {writeFileSync}=await import('node:fs');writeFileSync(path,await backup.body())
const db=new DatabaseSync(path);assert.equal(db.prepare('pragma integrity_check').get().integrity_check,'ok')
assert.equal(db.prepare('select count(*) n from reviews').get().n,1);db.close()
const extra=await post(a,'catalog',{name:'П'.repeat(70),price:750,big:1050,group:'Мясные',description:'Н'.repeat(420),weight:'400 г',largeWeight:'650 г',image:0})
await p.goto('/pizza/item-'+extra.id);await p.waitForSelector('#recipe');await check(p,'longfood')
await p.goto('/cart');await check(p,'empty')
await p.goto('/builder?add=0,2');await p.waitForSelector('.club-note')
assert(await p.isDisabled('[name=add][value="0"]'))
await p.evaluate(()=>{localStorage.sorento=JSON.stringify(Array.from({length:50},(_,i)=>({id:8,qty:20,size:40,dough:'Тонкое',add:[1,2,3,4,5,6,...Array.from({length:6},(_,k)=>k+7).filter((_,k)=>i&(1<<k))]})))})
await p.goto('/cart')
assert.equal(await p.locator('.line').count(),50)
await p.setViewportSize({width:320,height:820})
assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
await post(p,'order',{...order,method:'Курьер',address:'К'.repeat(200),name:'И'.repeat(60),items:[{...recipe,title:undefined,qty:3,add:[2]}]})
await a.goto('/admin?long=1#orders');await a.click('#club-switch button:has-text("Список")')
await a.click('#history summary');await check(a,'long')
await a.evaluate(()=>window.print=()=>{window.printed=document.querySelector('.kitchen-print')?.textContent})
await a.click('button:has-text("Печать для кухни")')
assert((await a.evaluate(()=>window.printed)).includes('Соренто'))
await a.goto('/admin?logs=1#events');await a.click('#copyDB')
const download=a.waitForEvent('download');await a.click('.removal [value=remove]');assert((await download).suggestedFilename().endsWith('.sqlite'))
assert.deepEqual(errors,[])
console.log('OK recipes shared links board reviews moderation availability backup 320/375/1440')
}finally{await browser?.close();server.kill();rmSync(dir,{recursive:true,force:true})}
