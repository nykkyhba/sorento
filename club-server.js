import {backup} from 'node:sqlite'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {line,active} from './menu.js'
import {config} from './config.js'

export function club(db,ops){
 db.exec(`CREATE TABLE IF NOT EXISTS recipes(id INTEGER PRIMARY KEY,owner INTEGER REFERENCES customers(id),name TEXT,recipe TEXT,UNIQUE(owner,name));
 CREATE TABLE IF NOT EXISTS reviews(order_id INTEGER PRIMARY KEY REFERENCES orders(id),stars INTEGER,body TEXT,state INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS timeline(id INTEGER PRIMARY KEY,order_id INTEGER REFERENCES orders(id),stage INTEGER,at TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE INDEX IF NOT EXISTS timeline_order ON timeline(order_id);
 INSERT INTO timeline(order_id,stage,at) SELECT id,0,created FROM orders WHERE NOT EXISTS (SELECT 1 FROM timeline WHERE order_id=orders.id);
 CREATE TRIGGER IF NOT EXISTS new_order AFTER INSERT ON orders BEGIN INSERT INTO timeline(order_id,stage) VALUES(new.id,new.stage); END;
 CREATE TRIGGER IF NOT EXISTS change_order AFTER UPDATE OF stage ON orders WHEN new.stage<>old.stage BEGIN INSERT INTO timeline(order_id,stage) VALUES(new.id,new.stage); END;`)
 if(!db.prepare('PRAGMA table_info(reviews)').all().some(col=>col.name==='ratings'))db.exec("ALTER TABLE reviews ADD COLUMN ratings TEXT DEFAULT '{}'")
 function stats(){
 const result={}
 const entry=id=>result[id]??={sold:0,votes:0,sum:0}
 for(const row of db.prepare("SELECT json_extract(l.value,'$.id') dish,sum(json_extract(l.value,'$.qty')) qty FROM rewards r JOIN orders o ON o.id=r.order_id,json_each(r.recipe) l WHERE o.stage=3 GROUP BY dish").all())entry(row.dish).sold=row.qty
 for(const row of db.prepare('SELECT j.key dish,count(*) votes,sum(j.value) total FROM reviews v,json_each(v.ratings) j WHERE v.state=1 GROUP BY dish').all())Object.assign(entry(row.dish),{votes:row.votes,sum:row.total})
 return result
 }
 function info(id){
 return {events:db.prepare('SELECT at,stage FROM timeline WHERE order_id=? ORDER BY id').all(id),review:db.prepare('SELECT stars,body,state FROM reviews WHERE order_id=?').get(id)}
 }
 function picks(owner){
 const scores=new Map()
 for(const {recipe} of db.prepare('SELECT recipe FROM rewards JOIN orders ON orders.id=rewards.order_id WHERE owner=? AND stage=3 ORDER BY orders.id DESC LIMIT 30').all(owner)){
 for(const l of JSON.parse(recipe||'[]'))if(active(l.id))scores.set(l.id,(scores.get(l.id)||0)+l.qty)
 }
 return [...scores.keys()].sort((a,b)=>scores.get(b)-scores.get(a))
 }
 async function handle(path,user,d,send,fail,res){
 const owner=user?.id
 if(path==='/api/public-reviews')return send(db.prepare('SELECT stars,body FROM reviews WHERE state=1 ORDER BY order_id DESC LIMIT 6').all())
 if(path==='/api/recipes'){
 if(!owner)return fail('Войди в профиль, чтобы сохранить рецепт',401)
 if(d.remove)db.prepare('DELETE FROM recipes WHERE owner=? AND id=?').run(owner,d.remove)
 if(d.recipe){
 const name=String(d.name||'').trim()
 if(!name||name.length>40||d.recipe.id!==8)return fail('Укажи название до 40 символов')
 const r=line({...d.recipe,qty:1})
 if(r.add.some(i=>config.off?.includes(i)))return fail('Некоторые начинки закончились')
 if(db.prepare('SELECT count(*) n FROM recipes WHERE owner=?').get(owner).n>=40)return fail('Можно хранить до 40 рецептов')
 if(!db.prepare('INSERT OR IGNORE INTO recipes(owner,name,recipe) VALUES(?,?,?)').run(owner,name,JSON.stringify(r)).changes)return fail('Это название занято. Выбери другое.')
 }
 return send(db.prepare('SELECT id,name,recipe FROM recipes WHERE owner=? ORDER BY id DESC').all(owner))
 }
 if(path==='/api/review'){
 if(!owner||!db.prepare('SELECT 1 FROM checkout c JOIN orders o ON o.id=c.order_id WHERE c.owner=? AND o.id=? AND stage=3').get(owner,d.id))return fail('Отзыв доступен после завершения своего заказа',403)
 if(![1,2,3,4,5].includes(d.stars)||typeof d.body!=='string'||!d.body.trim()||d.body.length>500)return fail('Выбери оценку и напиши до 500 символов')
 const ratings=d.ratings??{}
 const allowed=new Set(JSON.parse(db.prepare('SELECT recipe FROM rewards WHERE order_id=?').get(d.id)?.recipe||'[]').map(l=>String(l.id)))
 if(typeof ratings!=='object'||Array.isArray(ratings)||Object.entries(ratings).some(([id,n])=>!allowed.has(id)||![1,2,3,4,5].includes(n)))return fail('Проверь оценки блюд')
 if(!db.prepare('INSERT OR IGNORE INTO reviews(order_id,stars,body,ratings) VALUES(?,?,?,?)').run(d.id,d.stars,d.body.trim(),JSON.stringify(ratings)).changes)return fail('Отзыв уже сохранён')
 return send({ok:true})
 }
 if(!user?.admin)return fail('Только для администратора',403)
 if(path==='/api/moderate'){
 if(d.id&&[0,1,2].includes(d.state)){
 db.prepare('UPDATE reviews SET state=? WHERE order_id=?').run(d.state,d.id)
 ops.log('Отзыв № '+d.id+' · '+['На проверке','Опубликован','Скрыт'][d.state])
 }
 return send(db.prepare('SELECT * FROM reviews ORDER BY state,order_id DESC').all())
 }
 if(path==='/api/backup'){
 const dir=await mkdtemp(join(tmpdir(),'sorento-copy-'))
 try{
 const file=join(dir,'copy.sqlite')
 await backup(db,file)
 const bytes=await readFile(file)
 ops.log('Создана резервная копия базы')
 res.writeHead(200,{'Content-Disposition':'attachment; filename="sorento-'+Date.now()+'.sqlite"','Content-Type':'application/octet-stream','Cache-Control':'no-store'})
 return res.end(bytes)
 }finally{await rm(dir,{recursive:true,force:true})}
 }
 }
 return {info,picks,handle,stats}
}
