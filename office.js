import {config} from './config.js'
import {extras} from './menu.js'
const integer=(n,max=100000)=>Number.isInteger(n)&&n>=0&&n<=max
const safe=(v,max)=>typeof v==='string'&&v.trim()&&v.length<=max&&!/[<>"&\x00-\x1f]/.test(v)
export function office(db){
 db.exec(`CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY, payload TEXT);
 CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY,created TEXT DEFAULT CURRENT_TIMESTAMP,action TEXT);
 CREATE TABLE IF NOT EXISTS sales_terms(order_id INTEGER PRIMARY KEY REFERENCES orders(id),fee INTEGER,earn INTEGER,promo TEXT);
 CREATE INDEX IF NOT EXISTS uses ON sales_terms(promo);
 CREATE TABLE IF NOT EXISTS constraints_promo(code TEXT PRIMARY KEY, until TEXT,minimum INTEGER,cap INTEGER);`)
 Object.assign(config,JSON.parse(db.prepare('SELECT payload FROM settings WHERE id=1').get()?.payload||'{}'))
 if(!config.prices.length)config.prices=extras.map(e=>e[1])
 function log(action){db.prepare('INSERT INTO events(action) VALUES(?)').run(action)}
 function save({section,values,off}){
 const labels={delivery:'Доставка и часы работы',rewards:'Правила бонусов',categories:'Категории',prices:'Цены ингредиентов',banners:'Баннеры'}
 const next={...config}
 if(section==='delivery'||section==='rewards'){
 for(const k of section==='delivery'?['weekday','weekend','suburb','fee','start','end']:['earn','spend']){
 if(!integer(values[k],section==='rewards'?100:100000))throw Error()
 next[k]=values[k]
 }
 if(next.start>=next.end||next.end>24)throw Error()
 }else if(section==='prices'){
 if(values.length!==extras.length||!Array.isArray(values)||!values.every(p=>integer(p)))throw Error()
 if(off!==undefined){if(!Array.isArray(off)||!off.every(i=>integer(i,extras.length-1)))throw Error();next.off=off}
 next.prices=values
 }else if(section==='categories'){
 if(!Array.isArray(values)||values.length<config.categories.length||values.length>32||!values.every(v=>safe(v,32)))throw Error()
 next.categories=values.map(v=>v.trim())
 if(new Set(['Пицца','Мясные','Без мяса','С морепродуктами',...next.categories].map(v=>v.toLowerCase())).size!==values.length+4)throw Error()
 }else if(section==='banners'){
 if(!Array.isArray(values)||values.length>6)throw Error()
 next.banners=values.map(({title,text,code,visible})=>{
 if(!safe(title,50)||!safe(text,140)||typeof code!=='string'||code&&!/^[A-Z0-9_-]{3,24}$/.test(code)||typeof visible!=='boolean')throw Error()
 return {title,text,code,visible}
 })
 }else throw Error()
 db.prepare('INSERT OR REPLACE INTO settings VALUES(1,?)').run(JSON.stringify(next))
 Object.assign(config,next)
 log('Настройки · '+labels[section]+' · '+JSON.stringify(values).slice(0,200))
 }
 return {log,save}
}
