import {active} from './menu.js'
import {randomUUID} from 'node:crypto'

export function store(db){
 db.exec(`
 CREATE TABLE IF NOT EXISTS pictures(key TEXT PRIMARY KEY, jpeg BLOB);
 CREATE TABLE IF NOT EXISTS promos(code TEXT PRIMARY KEY, percent INTEGER, enabled INTEGER);
 INSERT OR IGNORE INTO promos VALUES('SORENTO10',10,1);
 CREATE TABLE IF NOT EXISTS saved(owner INTEGER REFERENCES customers(id),kind TEXT,value TEXT,PRIMARY KEY(owner,kind,value));
 CREATE TABLE IF NOT EXISTS rewards(order_id INTEGER PRIMARY KEY REFERENCES orders(id),owner INTEGER,spent INTEGER,earned INTEGER,recipe TEXT);
 CREATE TABLE IF NOT EXISTS contacts(owner INTEGER PRIMARY KEY REFERENCES customers(id),name TEXT,phone TEXT);
 CREATE TABLE IF NOT EXISTS movements(order_id INTEGER REFERENCES orders(id),kind TEXT,amount INTEGER,created TEXT DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(order_id,kind));
 INSERT OR IGNORE INTO movements SELECT order_id,'Списание',-spent,created FROM rewards JOIN orders ON orders.id=order_id WHERE spent>0;
 INSERT OR IGNORE INTO movements SELECT order_id,'Начисление',earned,NULL FROM rewards WHERE earned>0;
 CREATE INDEX IF NOT EXISTS reward_owner ON rewards(owner);
 INSERT OR IGNORE INTO rewards SELECT o.id,c.owner,0,0,NULL FROM orders o JOIN checkout c ON c.order_id=o.id;`)
 const sql=`SELECT p.*,coalesce(c.until,'') AS until,coalesce(c.minimum,0) AS minimum,coalesce(c.cap,0) AS cap,
 (SELECT count(*) FROM sales_terms t WHERE t.promo=p.code) AS used FROM promos p LEFT JOIN constraints_promo c ON c.code=p.code`
 function percent(code,sum=0){
 if(!code)return 0
 const p=db.prepare(sql+' WHERE p.code=?').get(code)
 const today=new Date(Date.now()+10800000).toISOString().slice(0,10)
 return p?.enabled&&(!p.until||today<=p.until)&&sum>=p.minimum&&(!p.cap||p.used<p.cap)?p.percent:0
 }
 function balance(owner){
 return db.prepare('SELECT coalesce(sum(earned-spent),0) AS points FROM rewards WHERE owner=?').get(owner).points
 }
 function profile(owner){
 const contact=db.prepare('SELECT name,phone FROM contacts WHERE owner=?').get(owner)||db.prepare('SELECT name,phone FROM checkout WHERE owner=? ORDER BY order_id DESC LIMIT 1').get(owner)
 const result={name:contact?.name||'',phone:contact?.phone?.replace('+','')||'',favorites:[],addresses:[],points:balance(owner)}
 for(const {kind,value} of db.prepare('SELECT kind,value FROM saved WHERE owner=? ORDER BY rowid DESC').all(owner)){
 if(kind==='addresses')result.addresses.push(value)
 else if(active(+value))result.favorites.push(+value)
 }
 return result
 }
 function save(owner,{kind,value,remove}){
 if(kind==='favorites'){
 if(!Number.isInteger(value)||!active(value))throw Error()
 value=String(value)
 }else if(kind==='addresses'){
 if(typeof value!=='string'||value.trim().length<5||value.length>200)throw Error()
 value=value.trim()
 }else throw Error()
 if(remove)db.prepare('DELETE FROM saved WHERE owner=? AND kind=? AND value=?').run(owner,kind,value)
 else{
 if(kind==='addresses'&&profile(owner).addresses.length>=10)throw Error()
 db.prepare('INSERT OR IGNORE INTO saved VALUES(?,?,?)').run(owner,kind,value)
 }
 return profile(owner)
 }
 function codes({code,percent,enabled,until="",minimum=0,cap=0}){
 if(code!==undefined){
 if(typeof code!=='string'||!/^[A-Z0-9_-]{3,24}$/.test(code)||!Number.isInteger(percent)||percent<1||percent>90||typeof enabled!=='boolean')throw Error()
 if(typeof until!=='string'||until&&!/^\d{4}-\d{2}-\d{2}$/.test(until)||![minimum,cap].every(n=>Number.isInteger(n)&&n>=0&&n<=10000000))throw Error()
 db.prepare('INSERT OR REPLACE INTO constraints_promo VALUES(?,?,?,?)').run(code,until,minimum,cap)
 db.prepare('INSERT OR REPLACE INTO promos VALUES(?,?,?)').run(code,percent,+enabled)
 }
 return db.prepare(sql+' ORDER BY p.rowid DESC').all()
 }
 function transition(id,stage){
 const order=db.prepare('SELECT * FROM orders WHERE id=?').get(id)
 if(!order||order.stage>=3)return false
 db.exec('BEGIN')
 try{
 db.prepare('UPDATE orders SET stage=? WHERE id=?').run(stage,id)
 const rate=db.prepare('SELECT earn FROM sales_terms WHERE order_id=?').get(id)?.earn??5
 if(stage===3)movement(id,'Начисление',Math.floor(order.total*rate/100))
 if(stage===4)movement(id,'Возврат',db.prepare('SELECT spent FROM rewards WHERE order_id=?').get(id)?.spent)
 if(stage===3)db.prepare('UPDATE rewards SET earned=? WHERE order_id=?').run(Math.floor(order.total*rate/100),id)
 if(stage===4)db.prepare('UPDATE rewards SET spent=0 WHERE order_id=?').run(id)
 db.exec('COMMIT')
 return true
 }catch(e){db.exec('ROLLBACK');throw e}
 }
 function photo(data){
 if(!data.photo)return
 if(typeof data.photo!=='string')throw Error()
 if(db.prepare('SELECT 1 FROM pictures WHERE key=?').get(data.photo))return
 const bytes=Buffer.from(data.photo,'base64')
 if(bytes.length>800000||bytes.readUIntBE(0,3)!==0xffd8ff||bytes.readUInt16BE(bytes.length-2)!==0xffd9)throw Error()
 data.photo=randomUUID()
 db.prepare('INSERT INTO pictures VALUES(?,?)').run(data.photo,bytes)
 }
 function movement(id,kind,amount){
 if(amount)db.prepare('INSERT INTO movements(order_id,kind,amount) VALUES(?,?,?)').run(id,kind,amount)
 }
 return {movement,profile,save,balance,percent,codes,transition,photo}
}
