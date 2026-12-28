import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import {slots} from './checkout.js'
const dir=mkdtempSync(join(tmpdir(),'club-check-')),file=join(dir,'mail'),baseURL='http://127.0.0.1:3197'
const server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'3197',HOST:'127.0.0.1',SITE_URL:baseURL,DB:':memory:',ADMIN_KEY:'club-admin',PREVIEW_FILE:file,SMTP_HOST:'',NODE_ENV:'test'}})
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
 const r=await p.request.post('/api/'+k,{data});assert.equal(r.status(),status,k);return r.json()}

const u={login:'tester',password:'Test-phrase-123',email:'profile@example.org'}
await p.goto('/account')
await p.click('#switch')
for(const [key,value] of Object.entries(u))await p.fill('[name='+key+']',value)
await p.click('.auth .wide')
await p.waitForSelector('#again')
assert(await p.isDisabled('#again'))
await check(p,'signup')
await p.fill('[name=code]',readFileSync(file,'utf8'))
assert.equal(await p.locator('.digits i:not(:empty)').count(),6)
await p.click('.auth .wide')
await p.waitForSelector('.identity')
await check(p,'profile')
await post(a,'login',u)
await p.click('.identity a')
await p.waitForSelector('#passPrefs')
await check(p,'settings')
await p.click('#alertsPrefs button')
await p.waitForSelector('button:has-text("Отключить письма")')
await post(p,'change-pass',{current:'wrong',password:'new-pass-test'},400)
await p.fill('#passPrefs [name=current]',u.password)
await p.fill('#passPrefs [name=password]','new-pass-test')
await p.fill('#passPrefs [name=confirm]','new-pass-test')
await p.click('#passPrefs .wide')
await p.waitForFunction(()=>document.querySelector('#passPrefs [name=current]')?.value==='')
assert(!(await post(a,'me')).login)
await post(a,'login',u,401)
await p.fill('#mailPrefs [name=current]','new-pass-test')
await p.fill('#mailPrefs [name=email]','change@example.org')
await p.click('#mailPrefs .wide')
await p.waitForSelector('#mailPrefs [name=code]:visible')
assert.equal((await post(p,'me')).profile.email,u.email)
await p.fill('#mailPrefs [name=code]',readFileSync(file,'utf8'))
await p.click('#mailPrefs .wide')
await p.waitForSelector('.identity small:has-text("change@example.org")')
assert.equal((await post(p,'me')).profile.alerts,0)
assert.deepEqual(errors,[])
console.log('OK registration, code, alerts, password, email, sessions')
}finally{await browser?.close();server.kill();rmSync(dir,{recursive:true,force:true})}
