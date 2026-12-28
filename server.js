import {brotliCompressSync,gzipSync,constants} from 'node:zlib'
import {createHash} from 'node:crypto'
import {readdirSync} from 'node:fs'
import {office} from './office.js'
import {config} from './config.js'
import {extras} from './menu.js'
import http from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {payments,slots,shipping,suburbs} from './checkout.js'
import {promisify} from 'node:util'
import {randomBytes,scrypt,timingSafeEqual} from 'node:crypto'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {bill,stages} from './menu.js'
import {renderPages} from './views.js'
import {pizzas} from './menu.js'
import {catalog} from './catalog.js'
import {issue,verify,orderMail,verifyMail} from './verification.js'
const db=new DatabaseSync(process.env.DB||'sorento.sqlite')
db.exec(`PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, code TEXT UNIQUE, method TEXT, total INTEGER, discount INTEGER, stage INTEGER DEFAULT 0, created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS items(id INTEGER PRIMARY KEY, order_id INTEGER REFERENCES orders(id), title TEXT, qty INTEGER, price INTEGER);
CREATE INDEX IF NOT EXISTS by_order ON items(order_id)`)
db.exec(`CREATE TABLE IF NOT EXISTS customers(id INTEGER PRIMARY KEY, login TEXT UNIQUE, salt TEXT, hash BLOB);
CREATE TABLE IF NOT EXISTS checkout(order_id INTEGER PRIMARY KEY REFERENCES orders(id),owner INTEGER REFERENCES customers(id),name TEXT,phone TEXT,address TEXT,slot TEXT,payment TEXT);
CREATE INDEX IF NOT EXISTS owner_idx ON checkout(owner)`)
db.exec('CREATE TABLE IF NOT EXISTS emails(customer INTEGER PRIMARY KEY REFERENCES customers(id),email TEXT UNIQUE)')
import {store} from './store.js'
import {club} from './club-server.js'
const ops=office(db),plus=club(db,ops)
const shop=store(db)
const updateDish=catalog(db)
const sessions=new Map()
db.exec("CREATE TABLE IF NOT EXISTS staff_config(id INTEGER PRIMARY KEY, salt TEXT, hash BLOB, alerts TEXT DEFAULT '[0,1,2,3,4]'); INSERT OR IGNORE INTO staff_config(id) VALUES(1)")
const staff=()=>db.prepare('SELECT * FROM staff_config WHERE id=1').get()
if(!db.prepare('PRAGMA table_info(emails)').all().some(c=>c.name==='alerts'))db.exec('ALTER TABLE emails ADD COLUMN alerts INTEGER DEFAULT 0')
function notifyOrder(id){
 const r=db.prepare('SELECT email,stage,total FROM orders o JOIN checkout c ON c.order_id=o.id JOIN emails e ON e.customer=c.owner WHERE o.id=? AND alerts=1').get(id)
 if(r&&JSON.parse(staff().alerts).includes(r.stage))orderMail(r.email,id,stages[r.stage],r.total).catch(()=>console.warn('Не отправлено уведомление о заказе',id))
}
const derive=promisify(scrypt)
const history=`SELECT o.id,o.method,o.total,o.discount,o.stage,o.created,c.name,c.phone,c.address,c.slot,c.payment FROM orders o LEFT JOIN checkout c ON o.id=c.order_id`
function localKey(){
 if(!['127.0.0.1','localhost','::1'].includes(process.env.HOST||'127.0.0.1'))throw Error('Для внешнего доступа задайте ADMIN_KEY')
 const file='.admin-login.txt'
 if(!existsSync(file))writeFileSync(file,randomBytes(18).toString('base64url'),{flag:'wx',mode:0o600})
 const key=readFileSync(file,'utf8').trim()
 if(key.length<24)throw Error('Проверьте локальный ключ')
 return key
}
if(process.env.NODE_ENV==='production'){
 const url=new URL(process.env.SITE_URL||'http://localhost')
 if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('Нужен SITE_URL формата https://example.ru')
 if(!process.env.ADMIN_KEY||process.env.ADMIN_KEY.length<24)throw Error('Задайте ADMIN_KEY длиной от 24 символов')
 if(!process.env.DB||process.env.DB===':memory:')throw Error('Задайте DB на постоянном диске')
 if(!process.env.SMTP_HOST)console.warn('SMTP не настроен. Регистрация и восстановление пароля недоступны.')
}
const secret=process.env.ADMIN_KEY||localKey()
const adminLogin='sorento.admin'
const port=process.env.PORT||3200
const files=Object.fromEntries(['staff.js','market.js','profile.js','club.js','console.js','report.js','customer.js','features.js','dashboard.js','bonaqua.png','cola.png','street-map.js','checkout.js','dishes0.webp','dishes1.webp','dishes2.webp','toppings.js','toppings.webp','hero.webp','pizza.webp','icon.svg','style.css','app.js','menu.js'].map(x=>['/'+x,readFileSync(x)]))
files['/leaflet.js']=readFileSync('node_modules/leaflet/dist/leaflet-src.esm.js')
files['/leaflet.css']=readFileSync('node_modules/leaflet/dist/leaflet.css')
files['/zip.js']=readFileSync('node_modules/jszip/dist/jszip.min.js')
files['/roads.json']=readFileSync('roads.json')
for(const name of readdirSync('media'))if(/^[\w-]+\.webp$/.test(name))files['/media/'+name]=readFileSync('media/'+name)
const cache=new Map()
let pages
const menuSource=files['/menu.js'].toString()
function rebuild(){
 extras.forEach((e,i)=>e[1]=config.prices[i])
 files['/config.js']=Buffer.from('export const config='+JSON.stringify({...config,banners:config.banners.filter(x=>x.visible)})+'\n'+readFileSync('config.js','utf8').split('export const builtins').pop().replace(/^/,'export const builtins'))
 for(const key of cache.keys())if(!Object.hasOwn(files,key)||['/config.js','/menu.js','/photos.css'].includes(key))cache.delete(key)
 pages=renderPages()
 // Inline only on the entry page. Other routes share the cached stylesheet.
 pages['/']=pages['/'].replace('<link rel="preload" href="/style.css" as="style"><link rel="stylesheet" href="/style.css">',()=>'<style>'+files['/style.css'].toString()+'</style>')
 files['/photos.css']=Buffer.from([...new Set(pizzas.map(p=>p[12]).filter(Boolean))].map(k=>'.pizza.pphoto'+k+'{background:url(/photo/'+k+') center / contain no-repeat!important}').join('\n'))
 files['/menu.js']=Buffer.from('export const pizzas='+JSON.stringify(pizzas)+'\n'+menuSource.slice(menuSource.indexOf('export const extras')))
}
rebuild()
function detail(r){
 const bonus=db.prepare('SELECT * FROM rewards WHERE order_id=?').get(r.id)
 const terms=db.prepare('SELECT * FROM sales_terms WHERE order_id=?').get(r.id)
 return {...r,...(r.created?plus.info(r.id):{}),fee:terms?.fee||0,earn:terms?.earn??5,promo:terms?.promo||'',spent:bonus?.spent||0,earned:bonus?.earned||0,recipe:r.created&&bonus?.recipe?JSON.parse(bonus.recipe):null,lines:db.prepare('SELECT title,qty,price FROM items WHERE order_id=?').all(r.id)}}
function create({items,method,promo,name,phone,address,slot,payment,spent=0},owner){
 if(typeof name!=='string'||!/^([\p{L}][\p{L} .’'-]{1,59})$/u.test(name.trim()))throw Error()
 if(typeof phone!=='string'||!/^[78]\d{10}$/.test(phone))throw Error()
 if(method==='Курьер'&&(typeof address!=='string'||address.trim().length<5||address.length>200))throw Error()
 if(!payments.includes(payment)||!slots().includes(slot))throw Error()
 if(!['Самовывоз','Курьер'].includes(method))throw Error()
 const {lines,total:before,discount}=bill(items,promo,shop.percent(promo,bill(items).sum))
 if(!Number.isInteger(spent)||spent<0||spent>Math.min(shop.balance(owner),Math.floor(before*config.spend/100)))throw Error()
 const fee=method==='Курьер'?config.fee:0
 const total=before-spent+fee
 const code=randomBytes(8).toString('hex').toUpperCase()
 db.exec('BEGIN')
 try{
 const id=db.prepare('INSERT INTO orders(code,method,total,discount) VALUES(?,?,?,?)').run(code,method,total,discount).lastInsertRowid
 db.prepare('INSERT INTO checkout VALUES(?,?,?,?,?,?,?)').run(id,owner,name.trim(),'+7'+phone.replace(/\D/g,'').slice(1),method==='Курьер'?address.trim():'',slot,payment)
 const insert=db.prepare('INSERT INTO items(order_id,title,qty,price) VALUES(?,?,?,?)')
 for(const l of lines)insert.run(id,l.title,l.qty,l.price)
 db.prepare('INSERT INTO rewards VALUES(?,?,?,0,?)').run(id,owner,spent,JSON.stringify(lines))
 db.prepare('INSERT INTO sales_terms VALUES(?,?,?,?)').run(id,fee,config.earn,promo||'')
 shop.movement(id,'Списание',-spent)
 db.exec('COMMIT')
 return {id,code,total}
 }catch(e){db.exec('ROLLBACK');throw e}
}
const limit=new Map()
setInterval(()=>limit.clear(),60000).unref()
const server=http.createServer(async(req,res)=>{
 let requestPath
 function send(data,type='application/json',status=200){
 const asset=Object.hasOwn(files,requestPath)
 const shared=status===200&&(asset||Object.hasOwn(pages,requestPath))
 const image=type.startsWith('image/')
 const policy=image?'public,max-age=2592000':shared?'public,no-cache':'no-store'
 if(shared){
 let entry=cache.get(requestPath)
 if(!entry){
 const raw=Buffer.from(data)
 entry={raw,tag:'W/"'+createHash('sha256').update(raw).digest('hex').slice(0,24)+'"'}
 if(!image&&raw.length>900){
 entry.br=brotliCompressSync(raw,{params:{[constants.BROTLI_PARAM_QUALITY]:4}})
 entry.gzip=gzipSync(raw)
 }
 cache.set(requestPath,entry)
 }
 res.setHeader('Vary','Accept-Encoding')
 res.setHeader('ETag',entry.tag)
 if(req.headers['if-none-match']===entry.tag){
 res.writeHead(304,{'Cache-Control':policy});return res.end()
 }
 const accepts=(req.headers['accept-encoding']||'').split(',').map(x=>x.trim())
 const codec=['br','gzip'].find(c=>entry[c]&&accepts.includes(c))
 if(codec)res.setHeader('Content-Encoding',codec)
 data=entry[codec||'raw']
 res.setHeader('Content-Length',data.length)
 }
 res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':policy,'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"})
 res.end(type==='application/json'&&!Buffer.isBuffer(data)?JSON.stringify(data):data)}
 try{
 const path=requestPath=new URL(req.url,'http://localhost').pathname
 if(path==='/healthz'&&req.method==='GET'){db.prepare('SELECT 1').get();return send({ok:true})}
 if(path.startsWith('/photo/')){
 const row=db.prepare('SELECT jpeg FROM pictures WHERE key=?').get(path.slice(7))
 return row?send(row.jpeg,'image/jpeg'):send('Нет фото','text/plain',404)}
 if(Object.hasOwn(files,path))return send(files[path],path.endsWith('.json')?'application/json':path.endsWith('.png')?'image/png':path.endsWith('.svg')?'image/svg+xml':path.endsWith('.webp')?'image/webp':path.endsWith('.js')?'text/javascript':'text/css')
 if(Object.hasOwn(pages,path))return send(pages[path],'text/html',path==='/404'?404:200)
 const base=new URL(process.env.SITE_URL||'http://127.0.0.1:'+port).origin
 if(path==='/robots.txt')return send('User-agent: *\nDisallow: /admin\nDisallow: /api/\nSitemap: '+base+'/sitemap.xml','text/plain')
 if(path==='/sitemap.xml')return send('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+Object.keys(pages).filter(p=>!['/admin','/cart','/status','/account','/checkout'].includes(p)).map(p=>'<url><loc>'+base+p+'</loc></url>').join('')+'</urlset>','application/xml')
 if(req.method==='GET'||req.method==='HEAD')return send(pages['/404'],'text/html',404)
 if(req.method!=='POST'||req.headers['content-type']!=='application/json')return send('Страница не найдена','text/plain',404)
 const ip=req.socket.remoteAddress
 if(path!=='/api/me')limit.set(ip,(limit.get(ip)||0)+1)
 if(path!=='/api/me' && limit.get(ip)>(process.env.NODE_ENV==='test'&&process.env.DB===':memory:'?240:80))return send({error:'Повторите через минуту'},'application/json',429)
 let raw=''
 req.setEncoding('utf8')
 for await(const chunk of req){raw+=chunk;if(raw.length>(path==='/api/catalog'?1100000:64000))throw Error()}
 const data=JSON.parse(raw)
 const token=req.headers.cookie?.match(/(?:^|; *)sorento_sid=([a-f0-9]{64})/)?.[1]
 const now=Date.now()
 for(const [id,s] of sessions)if(s.until<now)sessions.delete(id)
 const user=sessions.get(token)
 const fail=(error,status=400)=>send({error},'application/json',status)
 if(user?.kitchen&&!['/api/kitchen','/api/me','/api/logout'].includes(path))return fail('Только для кухни',403)
 function cookie(value,age){
 res.setHeader('Set-Cookie','sorento_sid='+value+'; HttpOnly; SameSite=Lax; Path=/; Max-Age='+age+(base.startsWith('https:')?'; Secure':''))}
 if(['/api/recipes','/api/moderate','/api/public-reviews','/api/review','/api/backup'].includes(path))return await plus.handle(path,user,data,send,fail,res)
 if(path==='/api/logout'){sessions.delete(token);cookie('',0);return send({ok:true})}
 function start(id,login,admin=false,kitchen=false){
 sessions.delete(token)
 const sid=randomBytes(32).toString('hex')
 sessions.set(sid,{id,login,admin,kitchen,until:now+86400000})
 cookie(sid,86400)
 return send({login,admin,kitchen})}
 if(['/api/change-pass','/api/change-email','/api/alerts'].includes(path)){
 if(!user?.id)return fail('Требуется вход покупателя',401)
 if(path==='/api/alerts'){
 if(typeof data.enabled!=='boolean')return fail('Проверь настройки')
 db.prepare('UPDATE emails SET alerts=? WHERE customer=?').run(+data.enabled,user.id)
 return send({ok:true})
 }
 const row=db.prepare('SELECT salt,hash,email FROM customers JOIN emails ON customer=id WHERE id=?').get(user.id)
 if(!row||typeof data.current!=='string'||data.current.length>128||!timingSafeEqual(await derive(data.current,row.salt,64),row.hash))return fail('Проверь текущий пароль')
 const fresh=()=>sessions.get(token)===user&&db.prepare('SELECT 1 FROM customers JOIN emails ON id=customer WHERE id=? AND salt=? AND email=?').get(user.id,row.salt,row.email)
 if(!fresh())return fail('Войди заново',401)
 if(path==='/api/change-pass'){
 if(typeof data.password!=='string'||data.password.length<8||data.password.length>128||data.password===data.current)return fail('Нужен другой пароль от 8 до 128 символов')
 const salt=randomBytes(16).toString('hex'),hash=await derive(data.password,salt,64)
 if(!fresh())return fail('Войди заново',401)
 db.prepare('UPDATE customers SET salt=?,hash=? WHERE id=?').run(salt,hash,user.id)
 }else{
 const email=String(data.email||'').trim().toLowerCase(),purpose='change:'+user.id+':'+row.salt+':'+row.email
 if(db.prepare('SELECT 1 FROM emails WHERE email=?').get(email))return fail('Укажи другой адрес почты')
 if(!data.challenge)return send(await issue(email,purpose))
 if(!verify(data.challenge,email,purpose,data.code))return fail('Код неверный или устарел')
 db.prepare('UPDATE emails SET email=?, alerts=0 WHERE customer=?').run(email,user.id)
 }
 for(const [sid,s] of sessions)if(s.id===user.id)sessions.delete(sid)
 return start(user.id,user.login)
 }
 if(path==='/api/recover'||path==='/api/reset'){
 const email=String(data.email||'').trim().toLowerCase()
 const row=db.prepare('SELECT id,salt FROM customers JOIN emails ON customer=id WHERE email=?').get(email)
 const purpose='reset:'+row?.id+':'+row?.salt
 if(path==='/api/recover'){
 if(!row)return send({id:randomBytes(18).toString('hex')})
 return send(await issue(email,purpose,true))
 }
 if(typeof data.password!=='string'||data.password.length<8||data.password.length>128)return fail('Пароль должен содержать от 8 до 128 символов')
 if(!row||!verify(data.challenge,email,purpose,data.code))return fail('Код неверный или устарел')
 const salt=randomBytes(16).toString('hex')
 const hash=await derive(data.password,salt,64)
 if(!db.prepare('UPDATE customers SET salt=?,hash=? WHERE id=? AND salt=? AND EXISTS(SELECT 1 FROM emails WHERE customer=? AND email=?)').run(salt,hash,row.id,row.salt,row.id,email).changes)return fail('Запроси код заново')
 for(const [sid,s] of sessions)if(s.id===row.id)sessions.delete(sid)
 return send({ok:true})
 }
 if(path==='/api/login'||path==='/api/register'||path==='/api/code'){
 const login=String(data.login||'').trim().toLowerCase(),pass=data.password
 if(login==='kitchen@sorento'){
 const {salt,hash}=staff()
 if(path!=='/api/login'||!hash||typeof pass!=='string'||pass.length>128||!timingSafeEqual(await derive(pass,salt,64),hash)||staff().salt!==salt)return fail('Неверный логин или пароль',401)
 return start(0,login,false,true)}
 if(!/^[a-zа-яё0-9._-]{3,32}$/u.test(login)||typeof pass!=='string'||pass.length<8||pass.length>128)return fail('Логин от 3 до 32 символов, пароль от 8 до 128 символов')
 if(login===adminLogin){
 if(path!=='/api/login'||pass!==secret)return fail('Неверный логин или пароль',401)
 return start(0,login,true)}
 const row=db.prepare('SELECT * FROM customers WHERE login=?').get(login)
 const email=String(data.email||'').trim().toLowerCase()
 if(path!=='/api/login'){
 if(row||db.prepare('SELECT 1 FROM emails WHERE email=?').get(email))return fail('Логин или почта уже заняты')
 if(path==='/api/code')return send(await issue(email,login))
 if(!verify(data.challenge,email,login,data.code))return fail('Неверный или просроченный код')
 }
 const salt=row?.salt||randomBytes(16).toString('hex')
 const hash=await derive(pass,salt,64)
 let id=row?.id
 if(path==='/api/register'){
 db.exec('BEGIN')
 try{
 const info=db.prepare('INSERT OR IGNORE INTO customers(login,salt,hash) VALUES(?,?,?)').run(login,salt,hash)
 if(!info.changes)throw Error()
 id=info.lastInsertRowid
 db.prepare('INSERT INTO emails(customer,email) VALUES(?,?)').run(id,email)
 db.exec('COMMIT')
 }catch{db.exec('ROLLBACK');return fail('Логин или почта уже заняты')}
 }else if(!row||!timingSafeEqual(hash,row.hash)||!db.prepare('SELECT 1 FROM customers WHERE id=? AND salt=?').get(id,salt))return fail('Неверный логин или пароль',401)
 return start(id,login)}
 if(path==='/api/me')return send({stats:data.catalog?plus.stats():undefined,reviews:data.home?db.prepare('SELECT stars,body FROM reviews WHERE state=1 ORDER BY order_id DESC LIMIT 6').all():undefined,login:user?.login||'',admin:!!user?.admin,kitchen:!!user?.kitchen,profile:user?.id?{...shop.profile(user.id),...db.prepare("SELECT email,alerts FROM emails WHERE customer=?").get(user.id),picks:plus.picks(user.id)}:null})
 if(['/api/contact','/api/points','/api/cancel'].includes(path)){
 if(!user?.id)return fail('Войди в аккаунт покупателя',401)
 if(path==='/api/points')return send(db.prepare('SELECT m.* FROM movements m JOIN rewards r ON m.order_id=r.order_id WHERE owner=? ORDER BY m.rowid DESC').all(user.id))
 if(path==='/api/cancel'){
 const row=db.prepare('SELECT stage FROM orders JOIN checkout ON order_id=id WHERE id=? AND owner=?').get(data.id,user.id)
 if(row?.stage!==0||!shop.transition(data.id,4))return fail('Заказ уже нельзя отменить. Обнови страницу.',409)
 notifyOrder(data.id)
 return send({ok:true})
 }
 if(typeof data.name!=='string'||!/^\p{L}[\p{L} .’'-]{1,59}$/u.test(data.name.trim()))return fail('Проверь имя получателя')
 if(typeof data.phone!=='string'||!/^([78]\d{10})$/.test(data.phone))return fail('Нужны 11 цифр с 7 или 8')
 db.prepare('INSERT OR REPLACE INTO contacts VALUES(?,?,?)').run(user.id,data.name.trim(),data.phone)
 return send({ok:true})
 }
 if(path==='/api/saved')return user?.id?send(shop.save(user.id,data)):fail('Войди как покупатель',401)
 if(path==='/api/promo')return send({percent:shop.percent(data.code,data.sum)})
 if(['/api/promos','/api/settings','/api/events','/api/clients'].includes(path)){
 if(!user?.admin)return fail('Только для администратора',403)
 if(path==='/api/events')return send(db.prepare('SELECT * FROM events ORDER BY id DESC').all())
 if(path==='/api/clients')return send(db.prepare('SELECT c.id,c.login,e.email,t.name,t.phone FROM customers c LEFT JOIN emails e ON e.customer=c.id LEFT JOIN contacts t ON t.owner=c.id ORDER BY c.id DESC').all().map(c=>({...c,points:shop.balance(c.id)})))
 if(path==='/api/settings'){
 if(data.section){ops.save(data);rebuild()}
 return send(config)
 }
 const codes=shop.codes(data)
 if(data.code)ops.log('Промокод '+data.code+' · '+data.percent+'% · '+(data.enabled?'включён':'отключён'))
 return send(codes)
 }
 if(path==='/api/catalog'){
 if(!user?.admin)return fail('Требуется вход администратора',403)
 let id
 db.exec('BEGIN')
 try{
 shop.photo(data)
 id=updateDish(data)
 ops.log((data.remove?'Удалено':data.hide===true?'Скрыто':data.hide===false?'Возвращено':data.id==null?'Добавлено':'Изменено')+' · '+pizzas[id][0]+' · '+pizzas[id][1]+' ₽')
 db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
 rebuild()
 return send({id})}
 if(path==='/api/order'||path==='/api/history'){
 if(user?.admin)return fail('Для покупки войди в аккаунт покупателя',403)
 if(!user)return fail('Войди в аккаунт для продолжения',401)
 if(path==='/api/history')return send(db.prepare(history+' WHERE c.owner=? ORDER BY o.id DESC').all(user.id).map(detail))
 if(Array.isArray(data.items)&&data.items.some(item=>pizzas[item.id]?.[9]||pizzas[item.id]?.[11]))return fail('Состав меню изменился. Вернись в корзину.',409)
 const times=slots()
 if(!times.includes(data.slot))return send({error:'Это время уже недоступно. Выбери другое.',slots:times},'application/json',409)
 if(data.items.some(l=>l.add?.some(i=>config.off?.includes(i))))return fail('Начинка закончилась. Измени состав в корзине.',409)
 const percent=shop.percent(data.promo,bill(data.items).sum)
 if(data.promo&&(!percent||data.percent!==percent))return fail('Скидка изменилась. Проверь промокод в корзине.',409)
 const current=bill(data.items,data.promo,percent)
 if(data.method==='Курьер'){
 if((data.fee??0)!==config.fee)return fail('Стоимость доставки изменилась. Обнови страницу.')
 if(data.zone&&!suburbs.includes(data.zone))return fail('Выбери населённый пункт из списка')
 const {missing}=shipping(data.method,data.slot,data.zone,current.total)
 if(missing)return fail('До минимальной суммы доставки не хватает '+missing+' ₽')
 if(typeof data.address!=='string'||data.address.trim().length<5)return fail('Укажи улицу и дом')
 if(data.zone)data.address=data.zone+', '+data.address.trim()
 }
 if(data.items.some((l,i)=>l.title!==undefined&&(current.lines[i].title!==l.title||current.lines[i].price!==l.price)))return fail('Цена или состав изменились. Проверь корзину ещё раз.',409)
 const result=create(data,user.id);notifyOrder(result.id);return send(result)}
 
 if(path==='/api/status'){
 const r=db.prepare('SELECT id,method,total,discount,stage FROM orders WHERE code=?').get(String(data.code).trim().toUpperCase())
 return r?send(detail(r)):send({error:'Проверьте код заказа'},'application/json',404)}
 if(path==='/api/staff'||path==='/api/mail-test'){
 if(!user?.admin)return fail('Требуется вход администратора',403)
 if(path==='/api/mail-test')return send(await verifyMail())
 if(data.action==='alerts'){
 if(!Array.isArray(data.alerts)||data.alerts.length>stages.length||!data.alerts.every(i=>Number.isInteger(i)&&stages[i]))return fail('Проверь статусы')
 db.prepare('UPDATE staff_config SET alerts=? WHERE id=1').run(JSON.stringify(data.alerts))
 ops.log('Обновлены почтовые уведомления')
 }else if(['enable','disable'].includes(data.action)){
 const enable=data.action==='enable'
 if(enable&&(typeof data.password!=='string'||data.password.trim().length<10||data.password.length>128))return fail('Пароль от 10 до 128 символов')
 const salt=enable?randomBytes(16).toString('hex'):null
 const hash=enable?await derive(data.password,salt,64):null
 db.prepare('UPDATE staff_config SET salt=?,hash=? WHERE id=1').run(salt,hash)
 for(const [key,s] of sessions)if(s.kitchen)sessions.delete(key)
 ops.log(enable?'Обновлён доступ кухни':'Доступ кухни отключён')
 }
 const prefs=staff()
 return send({enabled:!!prefs.hash,alerts:JSON.parse(prefs.alerts)})}
 if(path==='/api/kitchen'){
 if(!user?.kitchen)return fail('Требуется вход кухни',403)
 if(data.id!==undefined){
 if(!Number.isInteger(data.id)||![1,2].includes(data.stage)||data.previous!==data.stage-1)return fail('Недоступный переход',403)
 if(db.prepare('SELECT stage FROM orders WHERE id=?').get(data.id)?.stage!==data.previous||!shop.transition(data.id,data.stage))return fail('Статус уже изменился',409)
 notifyOrder(data.id);ops.log('Кухня · № '+data.id+' · '+stages[data.stage])}
 const items=db.prepare('SELECT title,qty FROM items WHERE order_id=?')
 return send(db.prepare('SELECT o.id,o.method,o.stage,o.created,c.slot FROM orders o LEFT JOIN checkout c ON c.order_id=o.id WHERE o.stage<3 ORDER BY o.id').all().map(r=>({...r,lines:items.all(r.id)})))}
 if(path==='/api/admin'){
 if(!user?.admin)return send({error:'Войдите как администратор'},'application/json',403)
 if(data.id){
 if(!Number.isInteger(data.stage)||!stages[data.stage])throw Error()
 if(data.previous!==undefined&&db.prepare('SELECT stage FROM orders WHERE id=?').get(data.id)?.stage!==data.previous)return fail('Статус уже изменился. Проверь заказ ещё раз.',409)
 if(!shop.transition(data.id,data.stage))return fail('Заказ уже закрыт',409)
 notifyOrder(data.id);ops.log('Заказ № '+data.id+' · '+stages[data.stage])}
 return send(db.prepare(history.replace('SELECT o.id','SELECT c.owner,o.id')+' ORDER BY o.id DESC').all().map(detail))}
 throw Error()
 }catch{send({error:'Не удалось обработать запрос. Проверьте данные.'},'application/json',400)}
}).listen(port,process.env.HOST||'127.0.0.1',()=>{console.log('http://127.0.0.1:'+port);if(!process.env.ADMIN_KEY)console.log('Пароль sorento.admin в .admin-login.txt')})


for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close(()=>db.close()))

