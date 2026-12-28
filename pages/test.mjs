import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {readFileSync,readdirSync,existsSync} from 'node:fs'
import {extname,join,sep} from 'node:path'
import {out} from './build.mjs'

const mime={'.html':'text/html; charset=utf-8','.webp':'image/webp','.png':'image/png','.css':'text/css','.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml'}
const local=path=>join(out,path.slice('/sorento/'.length)+(path.endsWith('/')?'index.html':''))
const files=readdirSync(out,{recursive:true}).map(f=>String(f).split(sep).join('/')).filter(f=>!f.startsWith('.git/'))
for(const name of files.filter(f=>f.endsWith('.html'))){
 const html=readFileSync(join(out,name),'utf8')
 assert(!html.includes('127.0.0.1'))
 for(const [,url] of html.matchAll(/(?:href|src)="(\/[^"?#]*)/g)){
  assert(url.startsWith('/sorento/')&&existsSync(local(url)),name+' '+url)
 }
}
const server=createServer((req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname
 if(!path.startsWith('/sorento/'))return res.writeHead(404).end()
 const file=local(path)
 if(!mime[extname(file)]||!existsSync(file))return res.writeHead(404).end()
 res.writeHead(200,{'Content-Type':mime[extname(file)]});res.end(readFileSync(file))
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const origin=process.env.PAGES_CHECK||'http://127.0.0.1:'+server.address().port
let browser
try{
 browser=await chromium.launch({channel:'chrome'})
 const errors=[]
 const p=await browser.newPage({baseURL:origin+'/sorento/',viewport:{width:390,height:844},hasTouch:true})
 p.setDefaultTimeout(process.env.PAGES_CHECK?25000:4500)
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 p.on('response',r=>{if(r.status()>=400){errors.push(r.url());console.error(r.status(),r.url())}})
 async function check(name){
  await p.waitForTimeout(330)
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name)
  if(!process.env.PAGES_CHECK)await p.screenshot({path:join(out,'..','pages-'+name+'.jpg')})
 }
 await p.goto('./')
 await p.waitForSelector('.showcase')
 await check('home')
 await p.click('.hero a')
 await p.waitForSelector('#recipe')
 await p.click('.extras label:first-child')
 await p.click('.extras label:nth-child(2)')
 await p.click('#recipe .wide')
 await p.click('.edit')
 assert.equal(await p.locator('[name=add]:checked').count(),2)
 await p.click('.extras label:first-child')
 await p.click('#recipe .wide')
 await p.click('[data-plus]')
 await p.fill('#promo input','SORENTO10')
 await p.click('#promo button')
 await p.waitForSelector('#promo button:has-text("Убрать")')
 await check('cart')
 await p.click('#submit')
 await p.waitForSelector('#confirm')
 await p.getByText('Курьер',{exact:true}).tap()
 await p.tap('.map-btn')
 await p.fill('#map-panel input','Кирова')
 await p.tap('.street-results button')
 await p.getByText('Самовывоз',{exact:true}).first().tap()
 await check('checkout')
 await p.tap('#confirm')
 await p.waitForSelector('#code')
 const code=await p.innerText('#code')
 await p.click('#checkout a.btn')
 await p.waitForSelector('#history .stage0')
 await check('profile')
 await p.click('.demo-strip a:has-text("Кухня")')
 await p.click('.kitchen button:has-text("Начать готовить")')
 await p.waitForSelector('.kitchen h3:has-text("Готовится")')
 await p.click('.kitchen button:has-text("Готов")')
 await p.waitForSelector('.kitchen h3:has-text("Готов")')
 await p.click('.demo-strip a:has-text("Админка")')
 await p.waitForSelector('.shift')
 await check('admin')
 await p.setViewportSize({width:1440,height:940})
 await p.click('#salesTab')
 await p.selectOption('.ticket select',{index:3})
 await p.click('.removal [value=remove]')
 await p.waitForSelector('.ticket .stage3')
 await p.goto('status/')
 await p.fill('#status input',code)
 await p.click('#status button')
 await p.waitForSelector('#tracking')
 await p.goto('account/')
 await p.click('#history summary')
 await p.click('button:has-text("Оставить отзыв")')
 await p.click('[aria-label="Оценка 5"]')
 await p.fill('.club-dialog textarea','Вкусная пицца')
 await p.click('button:has-text("Отправить отзыв")')
 await p.waitForSelector('#history details')
 await p.goto('admin/#reviews')
 await p.click('button:has-text("Опубликовать")')
 await p.waitForSelector('#workspace button:has-text("Скрыть")')
 await p.goto('./')
 await p.waitForSelector('.quotes')
 await check('wide')
 await p.goto('account/')
 await p.click('#logout')
 await p.click('button[value=yes]')
 await p.waitForSelector('#history .btn')
 if(!process.env.PAGES_CHECK){
  for(const name of files.filter(x=>x.endsWith('/index.html'))){
   await p.goto(name.slice(0,-10))
   await p.waitForFunction(()=>!document.querySelector('.loading'))
  }
 }
 assert.deepEqual(errors,[])
 console.log('OK',origin,'menu, builder, editing, discount, checkout, map, kitchen, admin, review, reset')
}finally{await browser?.close();server.close()}
