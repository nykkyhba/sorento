import {config,keyFor} from './config.js'
import {pizzas,isPizza,active} from './menu.js'
const validPrice=p=>Number.isInteger(p)&&p>0&&p<=100000
function clean(value,max){
 if(typeof value!=='string'||value.length>max||/[<>"&\x00-\x1f]/.test(value))throw Error()
 return value.trim()
}
export function catalog(db){
 db.exec('CREATE TABLE IF NOT EXISTS dishes(id INTEGER PRIMARY KEY, dish TEXT NOT NULL)')
 for(const {id,dish} of db.prepare('SELECT * FROM dishes ORDER BY id').all())pizzas[id]=JSON.parse(dish)
 return data=>{
 const groups=['Мясные','Без мяса','С морепродуктами',...config.categories.map((_,i)=>keyFor(i))]
 const id=data.id??pizzas.length
 if(!Number.isInteger(id)||id<0||id===4||id>pizzas.length||data.id!=null&&pizzas[id]?.[9])throw Error()
 const prev=pizzas[id]
 let dish
 if(typeof data.hide==='boolean'){
 if(!prev||id===8)throw Error()
 dish=[...prev];dish[11]=data.hide
 }else if(data.remove){
 if(!prev||id===8)throw Error()
 dish=[...prev];dish[9]=true
 }else{
 const {price,big,group,image}=data
 const pizza=groups.slice(0,3).includes(group)||id===8
 if(id!==8&&!groups.includes(group)||prev&&pizza!==isPizza(id)||prev&&id<55&&!pizza&&prev[3]!==group)throw Error()
 if(!validPrice(price)||pizza&&(!validPrice(big)||big<price)||!Number.isInteger(image)||image<0||image>=55)throw Error()
 const name=clean(data.name,70)
 if(!name)throw Error()
 dish=[name,price,clean(data.description,420),id===8?'Конструктор':group,prev?.[4]||'item-'+id,clean(data.weight,30),pizza?big:0,clean(data.largeWeight,30),image,false,pizza,!!prev?.[11],data.photo||null]
 }
 db.prepare('INSERT OR REPLACE INTO dishes(id,dish) VALUES(?,?)').run(id,JSON.stringify(dish))
 pizzas[id]=dish
 return id
 }
}
