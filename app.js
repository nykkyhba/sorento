import {fields,countdown,identity,settings} from './profile.js'
import {catalogUI,matches,rank,setStats,cartBar,clearCart,fly} from './market.js'
const blocked=i=>config.off?.includes(i)
import {builderTools,profileTools,orderTools,extrasUI} from './club.js'
import {config,labelFor} from './config.js'
import {recovery,contact,ledger,cancelButton,delivery} from './customer.js'
import {toast,flash,steps,repeat,favorites,personal,benefits} from './features.js'
import {slots,timeLabel,payments} from './checkout.js'
import {toppings,layout} from './toppings.js'
import {active,picture,pizzas,stages,line,bill,rub,category,isPizza,pathFor} from './menu.js'
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
// Keep constraint validation, but render its feedback beside the field.
let errorId=0, firstError
function clearError(field){
 if(!field.dataset.feedback)return
 document.getElementById(field.dataset.feedback)?.remove()
 field.removeAttribute('aria-invalid')
 field.removeAttribute('aria-errormessage')
 delete field.dataset.feedback
}
document.addEventListener('invalid',event=>{
 const field=event.target
 event.preventDefault()
 clearError(field)
 const v=field.validity, note=document.createElement('span')
 note.id=field.dataset.feedback='feedback-'+(++errorId)
 note.className='field-error'
 note.textContent=v.customError?field.validationMessage:
 v.badInput?'Введи число':v.valueMissing?'Заполни это поле':
 v.typeMismatch?'Укажи почту в формате name@example.ru':
 field.name==='phone'?'Введи 11 цифр, начиная с 7 или 8':
 v.patternMismatch?(field.form.id==='coupon'?'От 3 до 24 символов · латиница, цифры, _ или дефис':'Введи 6 цифр из письма'):
 v.tooShort?'Минимум символов — '+field.minLength:
 field.name==='percent'?'Целое число от 1 до 90':v.rangeUnderflow?'Минимальная цена — '+field.min+' ₽':
 v.rangeOverflow?'Максимальная цена — '+field.max+' ₽':
 v.stepMismatch?'Укажи цену в целых рублях':field.validationMessage
 field.setAttribute('aria-invalid','true')
 field.setAttribute('aria-errormessage',note.id)
 field.after(note)
 if(!firstError){
   firstError=field
   setTimeout(()=>{firstError.focus();firstError=null},0)
 }
},true)
document.addEventListener('input',e=>clearError(e.target),true)
document.addEventListener('reset',e=>e.target.querySelectorAll('[data-feedback]').forEach(clearError))
let items=[]
try{
 const stored=JSON.parse(localStorage.sorento||'[]')
 for(const p of stored){
 try{items.push({...line(p),layout:p.layout})}catch{}
 }
 if(items.length<stored.length)flash('Недоступные блюда удалены из корзины')
 else if(items.some((p,i)=>p.price!==stored[i].price))flash('Цены изменились. Проверь сумму корзины')
}catch{}
let cartVersion
const stale=()=>localStorage.sorento!==cartVersion
function cartChanged(){
 const message='Корзина изменилась в другой вкладке. Проверь актуальный состав.'
 const old=document.querySelector('#cart-notice')
 if(!old){
 const note=document.createElement('p'),a=document.createElement('a')
 note.id='cart-notice';note.className='club-note';note.setAttribute('role','alert')
 a.href='/cart';a.textContent='Открыть корзину →'
 note.append(message+' ',a)
 const anchor=$('#confirm')||$('#recipe .wide')||$('#submit')
 if(anchor)anchor.before(note)
 }
 show(message)
}
const save=()=>{cartBar(items);cartVersion=JSON.stringify(items);localStorage.sorento=cartVersion;$('#count').textContent=items.reduce((s,p)=>s+p.qty,0)}
save()
$('#burger').onclick=()=>$('#burger').setAttribute('aria-expanded',$('nav').classList.toggle('open'))
$('nav').onclick=()=>{$('nav').classList.remove('open');$('#burger').setAttribute('aria-expanded','false')}
const show=toast
if(sessionStorage.notice){toast(sessionStorage.notice);sessionStorage.removeItem('notice')}
all('[data-deal]').forEach(btn=>btn.onclick=()=>{sessionStorage.deal=btn.dataset.deal;toast('Код сохранён. Нажми «Применить» в корзине.')})
if($('#menu')){
 window.addEventListener('storage',e=>{if(e.key==='sorento'&&stale()){
 try{const updated=JSON.parse(e.newValue||'[]').map(p=>({...line(p),layout:p.layout}))
 items=updated;cartVersion=e.newValue;cartBar(items);$('#count').textContent=items.reduce((s,p)=>s+p.qty,0)
 }catch{show('Корзина изменилась. Обнови страницу.')}}
 })
 const resetFoods=catalogUI(filter,addQuick)
 const tabs=all('[data-section]')
 let section=new URLSearchParams(location.search).get('section')
 if(!tabs.some(t=>t.textContent===section))section='Пицца'
 function filter(){
 const cat=$('[data-cat][aria-pressed=true]').textContent
 const text=$('.search input').value.trim().toLowerCase().replaceAll('ё','е')
 tabs.forEach(t=>t.setAttribute('aria-pressed',!text&&t.textContent===section))
 all('[data-cat]').forEach(b=>b.hidden=!!text||section!=='Пицца')
 const list=all('article').sort((a,b)=>a.dataset.id-b.dataset.id)
 for(const el of list.sort((a,b)=>rank(+a.dataset.id,+b.dataset.id))){
 const i=+el.dataset.id,p=pizzas[i]
 el.hidden=text?![...p,labelFor(category(i))].join(' ').toLowerCase().replaceAll('ё','е').includes(text):
 labelFor(category(i))!==section||(section==='Пицца'&&cat!=='Все пиццы'&&p[3]!==cat&&!(cat==='Острые'&&[0,14].includes(i)))
 if(!matches(i))el.hidden=true
 $('.grid').append(el)}
 $('#empty').hidden=!!$('article:not([hidden])')
 }
 all('[data-cat]').forEach(b=>b.onclick=()=>{all('[data-cat]').forEach(x=>x.setAttribute('aria-pressed',x===b));filter()})
 tabs.forEach(b=>b.onclick=()=>{
  section=b.textContent
  history.replaceState(null,'','/?section='+encodeURIComponent(section)+'#menu')
  $('.search input').value='';$('[data-cat]').click()
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('.grid').animate([{opacity:.4,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:240})
 })
 filter()
 $('.search input').oninput=$('#sort').onchange=filter
 $('#empty a').onclick=()=>{resetFoods();section='Пицца';$('#sort').selectedIndex=0;$('.search input').value='';$('[data-cat]').click()}
}
function addQuick(p){
 if(stale()){cartChanged();return false}
 const same=items.find(l=>l.id===p.id&&l.title===p.title)
 if(same&&same.qty>=20){show('Максимум 20 единиц одного блюда');return false}
 if(!same&&items.length>=50){show('Корзина заполнена');return false}
 if(same)same.qty++;else items.push(p)
 save();show('В корзине · '+pizzas[p.id][0]);return true
}
const recipe=$('#recipe')
if(recipe){
 const index=new URLSearchParams(location.search).get('edit')
 const original=items[index]
 if(index===null){
 const params=new URLSearchParams(location.search)
 if(recipe.elements.size&&params.has('size')){
 recipe.elements.size.value=params.get('size')==='40'?'40':'30'
 recipe.elements.dough.value=params.get('thin')==='1'?'Тонкое':'Традиционное'
 }else if(recipe.elements.option&&params.has('option')){
 const opt=all('[name=option]').find(i=>i.value===params.get('option'))
 if(opt)opt.checked=true
 }
 }
 if(index!==null){
  if(original?.id!==+$('.build').dataset.pizza){location.replace('/cart');throw Error('Позиция недоступна')}
  if(!isPizza(original.id))recipe.elements.option.value=original.option
  else{
  recipe.elements.size.value=original.size
  recipe.elements.dough.value=original.dough
  all('[name=add]').forEach(el=>el.checked=original.add.includes(+el.value))}
  $('.back').href='/cart'
  $('.back').textContent='← Вернуться без изменений'
  $('#recipe button').firstChild.textContent='Сохранить изменения '
 }
 const config=()=>{
 const f=new FormData(recipe)
 return line({id:+$('.build').dataset.pizza,option:+f.get('option'),size:+f.get('size'),dough:f.get('dough'),add:f.getAll('add').map(Number),qty:1})}
 function draw(saved){
 const p=config()
 $('#price').textContent=rub(p.price*(original?.qty||1))
 if(!isPizza(p.id))return
 $('#weight').textContent=pizzas[p.id][p.size===40?7:5]||''
 $('#pie').className=(p.size===40?'large ':'')+(p.dough==='Тонкое'?'thin':'')
 toppings($('#layers'),p.add,saved)
 }
 builderTools(recipe,config,api,draw,original);recipe.onchange=()=>draw();draw(original?.layout)
 recipe.onsubmit=e=>{
 e.preventDefault()
 const p=config();if(p.add?.some(i=>blocked(i)))return show('Убери недоступную начинку');const same=items.find(l=>l!==original&&l.title===p.title)
 if(isPizza(p.id))p.layout=layout($('#layers'))
 p.qty=original?.qty||1
 if(stale())return cartChanged()
 if(same){
  if(same.qty+p.qty>20)return show('Максимум 20 единиц одного блюда')
  same.qty+=p.qty
  same.layout=p.layout
  if(original)items.splice(+index,1)
 }
 else if(original)items[index]=p
 else{if(items.length>=50)return show('Корзина заполнена');items.push(p)}
 save();flash(original?'Изменения сохранены':'Блюдо в корзине')
 const img=$('.build img')
 if(!original&&img&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
 recipe.querySelector('.wide').disabled=true;fly(img);setTimeout(()=>location.assign('/cart'),490)
 }else location.assign('/cart')}
}
let percent=Number(sessionStorage.percent)||0
let promo=percent&&/^[A-Z0-9_-]{3,24}$/.test(sessionStorage.discount||'')?sessionStorage.discount:'',method=sessionStorage.delivery==='Курьер'?'Курьер':'Самовывоз'
function render(){
 const b=$('#basket')
 if(!items.length){b.innerHTML='<div class="empty-cart"><h3>В корзине пока пусто</h3><p>Выбери готовое блюдо или собери пиццу с любимыми начинками.</p><div class="club-row"><a class="btn" href="/#menu">Открыть меню</a><a href="/builder">Собрать пиццу</a></div></div>';return}
 const {sum,total,discount}=bill(items,promo,percent)
 b.innerHTML=`<div>${items.map((p,i)=>`<section class="line"><div class="mini ${p.dough==='Тонкое'?'thin':''}"><div class="pizza p${picture(p.id)}"></div><div class="mini-layer" aria-hidden="true"></div></div><div><h3>${pizzas[p.id][0]}</h3><p>${p.title.split(' · ').slice(1).join(' · ')}</p><a class="edit" href="${pathFor(p.id)}?edit=${i}">${isPizza(p.id)?'Изменить состав':'Открыть блюдо'}</a><div class="row"><div class="qty"><button data-minus="${i}" aria-label="Уменьшить">−</button>${p.qty}<button data-plus="${i}" aria-label="Увеличить" ${p.qty>=20?'disabled':''}>+</button></div><b>${rub(p.price*p.qty)}</b></div></div><button data-remove="${i}" aria-label="Удалить">×</button></section>`).join('')}<a class="back" href="/#menu">+ Добавить ещё</a></div>
 <aside><h3>Сумма заказа</h3>

 <form id="promo"><input name="promo" placeholder="Промокод" aria-label="Промокод" value="${promo}"><button>${promo?'Убрать':'Применить'}</button></form>
 <p class="row">Блюда <b>${rub(sum)}</b></p>${discount?'<p class="row">Скидка <b>−'+rub(discount)+'</b></p>':''}
 <h3 class="row">Итого <span>${rub(total)}</span></h3><p>Способ получения и время выберешь при оформлении.</p><button id="submit" class="wide">Оформить заказ →</button></aside>`
 all('.mini-layer').forEach((el,i)=>isPizza(items[i].id)&&toppings(el,items[i].add,items[i].layout))
 const suggestions=[...new Set([...(window.picks||[]),41,27,37,42,5])].filter(id=>active(id)&&!items.some(p=>p.id===id)).slice(0,3)
 if(suggestions.length)b.firstElementChild.insertAdjacentHTML('beforeend',`<h3>К заказу</h3><div class="suggest">${suggestions.map(id=>`<a href="${pathFor(id)}"><div class="pizza p${picture(id)}"></div>${pizzas[id][0]}<small>${rub(pizzas[id][1])}</small></a>`).join('')}</div>`)
 clearCart(b,()=>{
 if(stale())return cartChanged()
 items=[];percent=0;promo=''
 for(const key of ['discount','percent','deal'])sessionStorage.removeItem(key)
 save();render();show('Корзина очищена')
 })
 const soldOut=items.filter(p=>p.add?.some(blocked))
 if(soldOut.length){
 $('#submit').disabled=true
 all('.line').forEach((row,i)=>{if(soldOut.includes(items[i])){
 const note=document.createElement('p');note.className='club-note'
 note.textContent='Есть недоступные начинки. Измени состав или убери позицию.'
 row.querySelector('.edit').before(note)
 }})
 }
 if(!promo&&sessionStorage.deal)$('#promo input').value=sessionStorage.deal
 $('#promo').onsubmit=async e=>{
 e.preventDefault()
 const value=promo?'':new FormData(e.target).get('promo').trim().toUpperCase()
 try{
 const rate=value?(await api('promo',{code:value,sum})).percent:0
 bill(items,value,rate)
 sessionStorage.removeItem('deal');percent=rate;sessionStorage.percent=rate;promo=value;sessionStorage.discount=value;render()
 toast(rate?'Скидка '+rate+'% применена':'Промокод убран')
 }catch(e){show(e.message)}}
 $('#submit').onclick=()=>stale()?cartChanged():location.assign('/checkout')

}
if($('#basket')){
 render()

 $('#basket').onclick=e=>{
 const d=e.target.dataset
 if(stale())return cartChanged()
 if('minus'in d){if(!--items[d.minus].qty)items.splice(d.minus,1)}
 else if('plus'in d)items[d.plus].qty++
 else if('remove'in d)items.splice(d.remove,1)
 else return
 save();render();checkPromo().catch(err=>toast(err.message))}
}
async function api(path,data){
 const r=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 const res=await r.json()
 if(res.error)throw Object.assign(Error(res.error),{slots:res.slots})
 return res
}
function summary(r){return '№ '+r.id+' · '+r.method+' · '+rub(r.total)+' — '+r.lines.map(l=>l.title+' × '+l.qty).join(', ')}
if($('#status')){
 $('#status input').value=sessionStorage.lastCode||''
 $('#status').onsubmit=async e=>{e.preventDefault()
 try{const r=await api('status',{code:$('#status input').value});let box=$('#tracking')
 if(!box){box=document.createElement('div');box.id='tracking';$('#status').after(box)}
 box.replaceChildren(steps(r),summary(r))}catch(e){show(e.message)}}}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
function recipient(el,r){
 if(!r.phone)return
 const p=document.createElement('p')
 p.className='recipient'
 p.textContent=[r.name,r.phone,r.address||'Самовывоз',timeLabel(r.slot),r.payment].join(' · ')
 el.append(p)
}
function auth(root){
 root.innerHTML=`<div class="auth panel"><h3>Вход в аккаунт</h3>
 <p>Для оформления и отслеживания заказов нужен аккаунт. Корзина сохранится.</p>
 <form><label>Логин<input name="login" autocomplete="username" required minlength="3" maxlength="32" placeholder="Логин от 3 символов"></label>
 <label>Пароль<input type="password" name="password" autocomplete="current-password" required minlength="8" maxlength="128" placeholder="Не менее 8 символов"></label>
 <label hidden id="mail">Почта<input type="email" name="email" disabled required autocomplete="email" placeholder="name@example.ru"></label>
 <div id="confirmMail" hidden><label>Код из письма<input name="code" disabled required inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code"></label><p></p><button id="again" type="button">Запросить новый код</button></div>
 <button type="submit" class="wide">Войти</button></form>
 <button class="quiet" id="forgot">Забыли пароль?</button><button id="switch">Создать аккаунт</button>
 <small><a href="/terms">Соглашение</a> · <a href="/privacy">Конфиденциальность</a></small></div>`
 $('#forgot').onclick=()=>recovery(root,api,()=>auth(root))
 let signup=false,challenge
 fields(root.querySelector('form'))
 const form=root.querySelector('form')
 $('#switch').onclick=()=>{
 form.querySelectorAll('[data-feedback]').forEach(clearError)
 signup=!signup
 $('#forgot').hidden=signup
 challenge=null
 $('#mail').hidden=form.elements.email.disabled=!signup
 $('#confirmMail').hidden=form.elements.code.disabled=true
 form.elements.email.readOnly=form.elements.login.readOnly=false
 $('output').textContent=''
 $('.auth h3').textContent=signup?'Регистрация':'Вход в аккаунт'
 $('#switch').textContent=signup?'Уже есть аккаунт? Войти':'Создать аккаунт'
 form.querySelector('[type=submit]').textContent=signup?'Получить код':'Войти'
 form.elements.password.autocomplete=signup?'new-password':'current-password'
 $('output').textContent=''
 }
 form.onsubmit=async e=>{
 e.preventDefault()
 form.querySelector('[type=submit]').disabled=true
 try{
 const data=Object.fromEntries(new FormData(form))
 if(signup&&!challenge){
 const result=await api('code',data)
 challenge=result.id
 $('#confirmMail').hidden=form.elements.code.disabled=false
 form.elements.email.readOnly=form.elements.login.readOnly=true
 countdown($('#again'))
 $('#confirmMail p').textContent=result.local?'Локальная проверка. Код в файле .mail-preview.txt в папке проекта. Письмо не отправлялось.':'Проверь почту. Код действует 10 минут.'
 form.elements.code.value=''
 form.elements.code.focus()
 form.querySelector('[type=submit]').textContent='Подтвердить регистрацию'
 form.querySelector('[type=submit]').disabled=false
 $('output').textContent=''
 $('#again').onclick=async()=>{
 const submit=form.querySelector('[type=submit]')
 $('#again').disabled=submit.disabled=true
 try{
 const next=await api('code',data)
 challenge=next.id
 form.elements.code.value=''
 form.elements.code.focus()
 countdown($('#again'));form.elements.code.dispatchEvent(new Event('input',{bubbles:true}))
 if(!next.local)$('#confirmMail p').textContent='Новый код отправлен. Он действует 10 минут.'
 }catch(err){show(err.message)}
 finally{submit.disabled=false}
 }
 return
 }
 const result=await api(signup?'register':'login',{...data,challenge})
 if(signup)flash('Аккаунт создан. Почта подтверждена!')
 if(result.admin||result.kitchen)location.replace('/admin')
 else location.reload()
 }
 catch(err){show(err.message);form.querySelector('[type=submit]').disabled=false}
 }
}
function orderCard(r){
 const card=document.createElement('details')
 card.dataset.order=r.id
 const date=new Date(r.created.replace(' ','T')+'Z').toLocaleString('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
 const units=r.lines.reduce((sum,l)=>sum+l.qty,0)
 card.innerHTML=`<summary><span>Заказ № ${r.id}<small>${date}</small></span><span class="badge stage${r.stage}">${stages[r.stage]}</span><span class="brief">${r.method} · ${units} шт.</span><b>${rub(r.total)}</b></summary><section></section>`
 const body=card.querySelector('section')
 body.append(steps(r))
 for(const l of r.lines){
 const row=document.createElement('div'),label=document.createElement('span'),price=document.createElement('b')
 row.className='row'
 label.textContent=l.title+' × '+l.qty
 price.textContent=rub(l.qty*l.price)
 row.append(label,price);body.append(row)
 }
 if(r.fee)body.append('Доставка · '+rub(r.fee),document.createElement('br'))
 if(r.discount)body.append('Скидка −'+rub(r.discount))
 for(const [label,value] of [['Получатель',[r.name,r.phone].join(' · ')],['Адрес',r.address||'Самовывоз · Кирова, 6'],['Время',timeLabel(r.slot)],['Оплата',r.payment]]){
 const p=document.createElement('p')
 p.textContent=label+' · '+value
 body.append(p)
 }
 if(r.spent)body.append(document.createElement('br'),'Списано бонусов · '+r.spent+' Б')
 if(r.earned)body.append(document.createElement('br'),'Начислено · '+r.earned+' Б')
 if($('#account')){
 const again=document.createElement('button')
 again.textContent='Повторить заказ'
 again.onclick=()=>repeat(r)
 body.append(again)
 if(r.stage===0)body.append(cancelButton(r,api))
 }
 orderTools(body,r,api)
 return card
}
async function account(profile,login){
 $('#account').innerHTML='<div class="customer-tools"> <details><summary>Данные для заказа</summary><form id="contact"> <label>Имя получателя<input name="name" autocomplete="given-name" required minlength="2" maxlength="60" placeholder="Имя"></label> <label>Телефон<input type="tel" autocomplete="tel" name="phone" inputmode="numeric" pattern="[78][0-9]{10}" maxlength="11" required placeholder="79001234567"></label> <button>Сохранить</button></form></details> <details id="ledger"><summary>История бонусов</summary><div id="movements"></div></details></div> <div id="personal"></div><div class="row"><h3>Мои заказы</h3><button id="logout">Выйти</button></div><div id="history"></div>'
 $('#account').prepend(identity(profile,login))
 personal(profile,api);profileTools(api)
 contact(profile,api)
 $('#ledger').ontoggle=()=>{if($('#ledger').open)ledger(api)}
 $('#logout').onclick=async()=>{await api('logout',{});sessionStorage.removeItem('lastCode');location.reload()}
 let last='',busy=false
 async function refresh(){
 if(document.hidden||busy)return
 busy=true
 try{
 const rows=await api('history',{})
 const key=JSON.stringify(rows)
 if(last===key)return
 if(last){
 const next=await api('me',{})
 if(next.profile) $('.points strong').textContent=next.profile.points+' Б'
 if($('#ledger').open)ledger(api)
 toast('Статус заказа обновлён')
 }
 last=key
 const open=all('#history details[open]').map(d=>d.dataset.order)
 $('#history').innerHTML=rows.length?'':'<p>Здесь появятся твои заказы.</p><a class="btn" href="/#menu">Выбрать блюда →</a>'
 for(const r of rows){
 const card=orderCard(r)
 card.open=open.includes(String(r.id))
 $('#history').append(card)
 }
 }catch(err){
 if(err.message.startsWith('Войди'))return location.reload()
 $('output').textContent='Не удалось обновить статусы. Попробуем ещё раз.'
 }finally{busy=false}
 }
 await refresh()
 setInterval(refresh,15000)
 document.addEventListener('visibilitychange',refresh)
}
function checkout(profile){
 const root=$('#checkout')
 $('.back').href='/cart';$('.back').textContent='← В корзину'
 if(!items.length){root.innerHTML='<a href="/#menu">Корзина пуста. Выбрать блюда →</a>';return}
 const {sum,total,discount}=bill(items,promo,percent)
 root.innerHTML=`<form class="panel" id="details"><h3>Как получить заказ?</h3>
 <div class="toggle">${['Самовывоз','Курьер'].map(m=>`<label><input type="radio" name="method" value="${m}" ${m===method?'checked':''}>${m}</label>`).join('')}</div>
 <label>Имя<input name="name" autocomplete="given-name" placeholder="Имя получателя" required minlength="2" maxlength="60"></label>
 <label>Телефон<input type="tel" name="phone" autocomplete="tel" required inputmode="numeric" pattern="[78][0-9]{10}" minlength="11" maxlength="11" placeholder="79001234567"></label>
 <div id="address"><label>Населённый пункт<select name="zone"><option value="">Йошкар-Ола</option></select></label><label>Адрес доставки<input name="address" autocomplete="street-address" placeholder="Улица, дом, квартира" minlength="5" maxlength="200"></label><button type="button" class="map-btn">Выбрать улицу на карте</button><div id="map-panel" hidden><div id="street-map"></div><small id="map-note">Нажми на улицу и допиши номер дома.</small></div></div>
 <label>Время получения · Йошкар-Ола<select name="slot" required>${slots().map(t=>'<option value="'+t+'">'+timeLabel(t)+'</option>').join('')}</select></label>
 <label>Как оплатить<select name="payment">${payments.map(m=>'<option>'+m+'</option>').join('')}</select></label></form>
 <aside><h3>Твой заказ</h3>${items.map(l=>'<p class="row"><span>'+pizzas[l.id][0]+' × '+l.qty+'</span><b>'+rub(l.qty*l.price)+'</b></p>').join('')}
 ${discount?'<p>Скидка −'+rub(discount)+'</p>':''}<div id="shipping" aria-live="polite"></div><div id="benefits"></div><h3 class="row">Итого <span id="payable">${rub(total)}</span></h3>
 <p>Демонстрационный заказ без списания денег и доставки. Используй вымышленные контакты.</p>
 <button class="wide" form="details" id="confirm">Подтвердить заказ →</button><p><a href="/privacy">Как используются данные</a></p></aside>`
 const form=$('#details'),f=form.elements
 f.name.value=profile.name
 f.phone.value=profile.phone
 let submitting=false
 const recalculate=delivery(form,total)
 const spending=benefits(profile,total,f.address,api)
 function change(){
 method=f.method.value
 sessionStorage.delivery=method
 $('#address').hidden=f.address.disabled=method!=='Курьер'
 f.address.required=!f.address.disabled
 recalculate()
 spending.paint()
 if(submitting)$('#confirm').disabled=true
 }
 change()
 form.onchange=change
 f.phone.oninput=()=>{f.phone.value=f.phone.value.replace(/\D/g,'').slice(0,11)}
 f.phone.onpaste=e=>{
 e.preventDefault()
 f.phone.setRangeText(e.clipboardData.getData('text').replace(/\D/g,''),f.phone.selectionStart,f.phone.selectionEnd,'end')
 f.phone.oninput();f.phone.setCustomValidity('');clearError(f.phone)
 }
 $('.map-btn').onclick=async()=>{
 const panel=$('#map-panel')
 panel.hidden=!panel.hidden
 $('.map-btn').textContent=panel.hidden?'Выбрать улицу на карте':'Скрыть карту'
 if(!panel.hidden)try{await (await import('./street-map.js')).initMap(f.address)}
 catch{$('#map-note').textContent='Карта недоступна. Введи улицу вручную.'}
 }
 form.oninput=e=>e.target.setCustomValidity('')
 form.onsubmit=async e=>{
 e.preventDefault()
 if(!/^[\p{L}][\p{L} .’'-]{1,59}$/u.test(f.name.value.trim()))f.name.setCustomValidity('Введи имя без цифр')
 if(!/^\+?[\d ()-]+$/.test(f.phone.value)||!/^[78]\d{10}$/.test(f.phone.value.replace(/\D/g,'')))f.phone.setCustomValidity('Нужны 11 цифр с 7 или 8')
 if(!form.reportValidity()||submitting)return
 if(stale())return cartChanged()
 submitting=true
 $('#confirm').disabled=true
 try{
 const result=await api('order',{...Object.fromEntries(new FormData(form)),items:items.map(line),promo,percent,fee:method==='Курьер'?config.fee:0,spent:spending()})
 sessionStorage.removeItem('discount');sessionStorage.removeItem('delivery')
 if(!stale()){items=[];save()}else flash('После оформления корзину изменили в другой вкладке. Проверь её перед новой покупкой.')
 root.innerHTML='<section><h2>Заказ № '+result.id+' принят</h2><p>Сумма '+rub(result.total)+'. Код заказа</p><h3 id="code">'+result.code+'</h3><a class="btn" href="/account">Отследить в кабинете →</a></section>'
 sessionStorage.lastCode=result.code;$('output').textContent=''
 }catch(err){
 submitting=false
 if(Array.isArray(err.slots)){
 f.slot.replaceChildren(new Option('Выбери другое время',''),...err.slots.map(t=>new Option(timeLabel(t),t)))
 f.slot.focus()
 }
 change();show(err.message)
 }
 }
}
async function checkPromo(){
 if(promo&&($('#basket')||$('#checkout'))){
 const code=promo,sum=items.length?bill(items).sum:0
 const rate=(await api('promo',{code,sum})).percent
 if(promo!==code||sum!==(items.length?bill(items).sum:0))return
 if(rate!==percent){
 sessionStorage.percent=percent=rate
 if(!rate)sessionStorage.discount=promo=''
 if($('#basket'))render()
 toast('Условия промокода изменились. Проверь сумму.')
 }
 }
}
async function session(){
 const {login,admin,kitchen,profile,reviews,stats}=await api('me',{home:!!$('.showcase'),catalog:!!$('#menu,.build')})
 setStats(stats)
 favorites(profile,api);extrasUI(profile,reviews,render)
 await checkPromo()
 if(login){
 $('.profile span').textContent=login
 $('.profile').setAttribute('aria-label','Личный кабинет · '+login)
 if(admin||kitchen)$('.profile').href='/admin'
 }
 if($('#dashboard')){
 if(kitchen)return (await import('./staff.js')).kitchen(api)
 if(!admin)return location.replace('/account')
 return (await import('./dashboard.js')).dashboard(api,orderCard)
 }
 if((admin||kitchen)&&($('#account')||$('#checkout')))return location.replace('/admin')
 const root=$('#account')||$('#checkout')
 if(!root)return
 if(!login)return auth(root)
 if($('#account')&&new URLSearchParams(location.search).has('settings'))return settings(root,profile,login,api)
 if($('#account'))await account(profile,login)
 else checkout(profile)
}
const loading=$('#dashboard')||$('#account')||$('#checkout')
if(loading)loading.classList.add('loading')
session().catch(err=>show(err.message)).finally(()=>loading?.classList.remove('loading'))

if($('.slide-controls')){
 const box=$('.showcase'),frames=all('.frame'),dots=all('[data-index]')
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let index=0,timer,start
 function schedule(){
 clearTimeout(timer)
 if(!document.hidden)timer=setTimeout(()=>move(index+1),8500)
 }
 function move(next){
 const direction=Math.sign(next-index)
 index=(next+frames.length)%frames.length
 frames.forEach((f,i)=>{f.hidden=i!==index;dots[i].setAttribute('aria-current',i===index)})
 if(!reduced.matches)frames[index].animate([{opacity:.55,transform:'translateX('+direction*Math.min(22,innerWidth*.03)+'px)'},{opacity:1,transform:'none'}],{duration:280,easing:'ease-out'})
 schedule()
 }
 dots.forEach((d,i)=>d.onclick=()=>move(i))
 all('[data-move]').forEach(b=>b.onclick=()=>move(index+Number(b.dataset.move)))
 box.onkeydown=e=>{
 if(!['ArrowLeft','ArrowRight'].includes(e.key))return
 e.preventDefault();move(index+(e.key==='ArrowRight'?1:-1));dots[index].focus()
 }
 box.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null;clearTimeout(timer)},{passive:true})
 box.addEventListener('touchend',e=>{
 const touch=e.changedTouches[0]
 if(!start)return schedule()
 const dx=touch.clientX-start.clientX,dy=touch.clientY-start.clientY
 start=null
 if(Math.abs(dx)>Math.max(42,Math.abs(dy)*1.4))move(index-Math.sign(dx))
 else schedule()
 },{passive:true})
 box.addEventListener('touchcancel',schedule)
 document.addEventListener('visibilitychange',schedule)
 schedule()
}
