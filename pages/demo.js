// Only used by the static GitHub Pages build. No credentials or remote API.
import {bill,line} from './menu.js'
import {slots,shipping} from './checkout.js'
import {config} from './config.js'

const key='sorento:pages:v1'
const role=document.body.dataset.demo
const contact={name:'Гость',phone:'70000000000'}
const now=()=>new Date().toISOString().slice(0,19).replace('T',' ')
const token=()=>crypto.randomUUID().replaceAll('-','').slice(0,16).toUpperCase()
const initial=()=>({orders:[],favorites:[],addresses:[],recipes:[],ledger:[],reviews:[]})
const state=()=>JSON.parse(localStorage.getItem(key)||'null')||initial()
function save(s){localStorage.setItem(key,JSON.stringify(s))}
function balance(s){return s.ledger.reduce((n,x)=>n+x.amount,0)}
function profile(s){
 return {...contact,favorites:s.favorites,addresses:s.addresses,points:balance(s),picks:[...new Set(s.orders.filter(o=>o.stage===3).flatMap(o=>o.lines.map(l=>l.id)))]}
}
function stats(s){
 const result={}
 const row=id=>result[id]??={votes:0,sum:0,sold:0}
 for(const o of s.orders)if(o.stage===3)for(const l of o.lines)row(l.id).sold+=l.qty
 for(const r of s.reviews)if(r.state===1)for(const [id,n] of Object.entries(JSON.parse(r.ratings))){
  row(id).votes++;row(id).sum+=n
 }
 return result
}
function move(s,o,stage){
 if(o.stage>=3)throw Error('Заказ уже закрыт')
 o.stage=stage
 o.events.push({stage,at:now()})
 if(stage===3)o.earned=Math.floor(o.total*o.earn/100)
 const amount=stage===3?o.earned:stage===4?o.spent:0
 if(amount)s.ledger.unshift({kind:stage===3?'Начисление':'Возврат',order_id:o.id,amount,created:now()})
 save(s)
}
function discount(code){
 if(!code)return 0
 if(code!=='SORENTO10')throw Error('Промокод не найден')
 return 10
}
function place(s,d){
 const {lines,total,discount:amount}=bill(d.items,d.promo,discount(d.promo))
 if(!slots().includes(d.slot))throw Object.assign(Error('Выбери другое время'),{slots:slots()})
 if(shipping(d.method,d.slot,d.zone,total).missing)throw Error('Сумма меньше минимума для доставки')
 if(!Number.isInteger(d.spent)||d.spent<0||d.spent>Math.min(balance(s),Math.floor(total*config.spend/100)))throw Error('Проверь баланс бонусов')
 const created=now(),id=(s.orders[0]?.id||0)+1
 const o={id,code:token(),created,stage:0,events:[{stage:0,at:created}],lines,recipe:lines,
  method:d.method,slot:d.slot,payment:d.payment,...contact,
  address:d.method==='Курьер'?[d.zone,d.address].filter(Boolean).join(', '):'',
  fee:0,total:total-d.spent,discount:amount,promo:d.promo,spent:d.spent,earned:0,earn:config.earn}
 if(d.spent)s.ledger.unshift({kind:'Списание',order_id:id,amount:-d.spent,created})
 s.orders.unshift(o);save(s)
 return o
}
export async function demoApi(path,d={}){
 const s=state(),o=s.orders.find(x=>x.id===d.id)
 switch(path){
 case 'me':return {login:role==='buyer'?'Мой профиль':role==='admin'?'Админка':'Кухня',admin:role==='admin',kitchen:role==='kitchen',
  profile:role==='buyer'?profile(s):null,reviews:s.reviews.filter(r=>r.state===1).slice(0,6),stats:stats(s)}
 case 'logout':return {}
 case 'points':return s.ledger
 case 'promo':return {percent:discount(d.code)}
 case 'order':return place(s,d)
 case 'status':{
  const found=s.orders.find(x=>x.code===d.code.trim().toUpperCase())
  if(!found)throw Error('Заказ не найден в этом браузере')
  return found
 }
 case 'history':return s.orders.map(order=>({...order,review:s.reviews.find(r=>r.order_id===order.id)}))
 case 'cancel':
  if(o?.stage!==0)throw Error('Отменить можно только принятый заказ')
  move(s,o,4);return {}
 case 'admin':
 case 'kitchen':
  if(d.id){
   if(!o||o.stage!==d.previous)throw Error('Статус изменился. Обнови страницу.')
   if(path==='kitchen'&&(o.stage>=2||d.stage!==o.stage+1))throw Error('Недоступный переход')
   move(s,o,d.stage)
  }
  return path==='admin'?s.orders:s.orders.filter(x=>x.stage<3).reverse().map(({id,method,stage,created,slot,lines})=>({id,method,stage,created,slot,lines:lines.map(({title,qty})=>({title,qty}))}))
 case 'saved':{
  const list=s[d.kind].filter(v=>v!==d.value)
  if(!d.remove){
   if(d.kind==='addresses'&&list.length>=10)throw Error('Сохранено 10 адресов')
   list.unshift(d.value)
  }
  s[d.kind]=list;save(s);return profile(s)
 }
 case 'recipes':
  if(d.remove)s.recipes=s.recipes.filter(r=>r.id!==d.remove)
  if(d.recipe){
   if(!d.name.trim()||s.recipes.some(r=>r.name===d.name.trim()))throw Error('Выбери другое название')
   if(s.recipes.length>=40)throw Error('Сохранено 40 рецептов')
   s.recipes.unshift({id:token(),name:d.name.trim(),recipe:JSON.stringify(line(d.recipe))})
  }
  if(d.remove||d.recipe)save(s)
  return s.recipes
 case 'review':
  if(o?.stage!==3||s.reviews.some(r=>r.order_id===d.id))throw Error('Отзыв недоступен')
  if(!d.stars||!d.body.trim())throw Error('Поставь оценку и напиши отзыв')
  s.reviews.unshift({order_id:d.id,stars:d.stars,body:d.body.trim(),ratings:JSON.stringify(d.ratings),state:0})
  save(s);return {}
 case 'moderate':
  if(d.id){s.reviews.find(r=>r.order_id===d.id).state=d.state;save(s)}
  return s.reviews
 default:throw Error('Функция доступна в полной версии сайта')
 }
}

export function setupDemo(){
 const $=selector=>document.querySelector(selector)
 if($('#account')){
  $('#contact')?.closest('details').remove()
  $('.identity a')?.remove()
  $('.identity small').textContent='Тестовый профиль в этом браузере'
  const reset=$('#logout')
  reset.textContent='Сбросить демо'
  reset.onclick=()=>{
   const dialog=document.createElement('dialog')
   dialog.className='customer-modal'
   dialog.innerHTML='<form method="dialog"><h3>Очистить демоверсию?</h3><p>Заказы, отзывы, корзина и сохранённые рецепты исчезнут из этого браузера.</p><div><button class="quiet" value="back" autofocus>Назад</button><button value="yes">Очистить</button></div></form>'
   document.body.append(dialog)
   dialog.onclose=()=>{
    dialog.remove()
    if(dialog.returnValue!=='yes')return
    localStorage.removeItem(key);localStorage.removeItem('sorento')
    for(const k of ['discount','percent','delivery','lastCode','deal'])sessionStorage.removeItem(k)
    location.reload()
   }
   dialog.showModal()
  }
 }
 const form=$('#details')
 if(form){
  form.autocomplete='off'
  for(const name of ['name','phone'])form.elements[name].readOnly=true
  form.elements.address.value='ул. Примерная, 1'
  form.elements.address.autocomplete='off'
  $('#confirm').textContent='Создать тестовый заказ'
 }
 if($('#leave'))$('#leave').textContent='В профиль'
}
