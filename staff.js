import {timeLabel} from './checkout.js'
import {extras,rub,stages} from './menu.js'
import {toast} from './features.js'
const $=s=>document.querySelector(s)
function el(tag,text,cls){
 const node=document.createElement(tag)
 if(text!=null)node.textContent=text
 if(cls)node.className=cls
 return node
}
const stamp=r=>Date.parse(r.created.replace(' ','T')+'Z')
function tick(){
 for(const n of document.querySelectorAll('[data-clock]')){
 const secs=Math.max(0,Math.floor((Date.now()-Number(n.dataset.clock))/1000))
 n.textContent='Ожидание · '+Math.floor(secs/60)+' мин '+String(secs%60).padStart(2,'0')+' с'
 n.classList.toggle('late',secs>=1800)
 }
}
export function timer(r){
 const n=el('small','','wait-time')
 n.dataset.clock=stamp(r)
 return n
}
export function tools(){
 const b=el('button','','theme-btn')
 b.id='theme'
 $('#leave').before(b)
 function apply(dark){
 document.body.classList.toggle('night',dark)
 b.setAttribute('aria-pressed',dark)
 b.textContent=dark?'Светлая тема':'Тёмная тема'
 }
 apply(localStorage.staffTheme==='dark')
 b.onclick=()=>{
 const dark=!document.body.classList.contains('night')
 localStorage.staffTheme=dark?'dark':'light'
 apply(dark)
 }
 setInterval(tick,1000)
}
const day=86400000
const today=()=>Math.floor((Date.now()+10800000)/day)*day-10800000
const sum=rows=>rows.reduce((v,r)=>v+r.total,0)
const date=t=>new Date(t+10800000).toLocaleDateString('ru',{day:'numeric',month:'short',timeZone:'UTC'})
function panel(title){
 const card=el('section',null,'staff-panel')
 card.append(el('h3',title))
 return card
}
function comparison(rows,days){
 const start=today()-(days-1)*day
 const current=sum(rows.filter(r=>stamp(r)>=start))
 const prev=sum(rows.filter(r=>stamp(r)>=start-days*day&&stamp(r)<start))
 const card=panel('Выручка за '+(days===1?'сегодня':days+' дней'))
 const diff=current-prev
 const delta=el('b',(diff>0?'+':'')+rub(diff)+(prev?'  ('+(diff>0?'+':'')+(100*diff/prev).toFixed(1)+'%)':''),'delta')
 if(diff>0)delta.classList.add('gain')
 card.append(delta)
 for(const [t,value] of [[start,current],[start-days*day,prev]]){
 bar(card,date(t)+(days>1?' – '+date(t+(days-1)*day):''),rub(value),value/Math.max(current,prev,1))
 }
 card.append(el('small','Завершённые заказы по дате создания. Сегодняшний день ещё идёт.'))
 return card
}
function bar(box,label,value,fraction){
 const line=el('div',null,'staff-bar')
 const fill=el('i')
 fill.style.width=fraction*100+'%'
 line.append(el('span',label),el('b',value),fill)
 box.append(line)
}
export function analytics(done,rows,days){
 const box=$('#rankings')
 box.replaceChildren()
 const dishes=new Map(),adds=new Map()
 const count=(map,k,q)=>map.set(k,(map.get(k)||0)+q)
 for(const r of done){
 for(const l of r.lines)count(dishes,l.title.split(' · ')[0],l.qty)
 for(const l of r.recipe||[])for(const i of l.add||[])if(extras[i])count(adds,extras[i][0],l.qty)
 }
 for(const [title,map] of [['Популярные блюда',dishes],['Выбранные начинки',adds]]){
 const card=panel(title)
 const list=[...map].sort((a,b)=>b[1]-a[1])
 card.append(el('small',list.length?'Топ-5 по количеству порций':'Нет данных за период'))
 for(const [k,q] of list.slice(0,5))bar(card,k,q+' шт.',q/list[0][1])
 box.append(card)
 }
 box.append(comparison(rows.filter(r=>r.stage===3),days||7))
}
export function overview(rows,tab){
 const box=$('#workspace')
 const active=rows.filter(r=>r.stage<3).sort((a,b)=>a.id-b.id)
 const daily=rows.filter(r=>stamp(r)>=today()&&r.stage===3)
 const head=el('div',null,'shift')
 head.append(el('span','Сегодня · '+date(today())+' · Йошкар-Ола'),el('strong',rub(sum(daily))),el('span','Завершено заказов · '+daily.length))
 const open=el('button','Все заказы →')
 open.onclick=()=>{
 tab('orders')
 $('#stage').selectedIndex=0
 $('#period').value='0'
 $('#findOrder').value=''
 $('#findOrder').oninput()
 }
 head.append(open)
 const grid=el('div',null,'staff-grid')
 const queue=panel('В работе · '+active.length)
 if(!active.length)queue.append(el('p','Все заказы обработаны'))
 for(const r of active.slice(0,5)){
 const b=el('button',null,'job')
 b.append(el('b','№ '+r.id+' · '+stages[r.stage]),timer(r))
 b.onclick=()=>{
 tab('orders')
 $('#stage').selectedIndex=0
 $('#period').value='0'
 $('#findOrder').value='№ '+r.id
 $('#findOrder').oninput()
 }
 queue.append(b)
 }
 grid.append(queue,comparison(rows.filter(r=>r.stage===3),7))
 box.replaceChildren(head,grid)
 tick()
}
export async function settings(api){
 const box=$('#workspace'),grid=el('div',null,'staff-grid')
 box.replaceChildren(grid)
 const prefs=await api('staff',{})
 const access=panel('Доступ кухни'),mail=panel('Письма о заказах')
 grid.append(mail,access)
 mail.append(el('p','Выбери статусы для писем подписавшимся покупателям. Коды входа и восстановления работают отдельно.'))
 stages.forEach((s,i)=>{
 const b=el('button',s,'job')
 b.value=i
 b.setAttribute('aria-pressed',prefs.alerts.includes(i))
 b.onclick=()=>b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true')
 mail.append(b)
 })
 const save=el('button','Сохранить'),verify=el('button','Проверить почту','theme-btn'),result=el('p')
 result.setAttribute('role','status')
 mail.append(save,verify,result)
 function action(b,fn){
 b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){toast(e.message)}finally{b.disabled=false}}
 }
 action(save,async()=>{
 await api('staff',{action:'alerts',alerts:[...mail.querySelectorAll('[aria-pressed=true]')].map(b=>+b.value)})
 toast('Уведомления сохранены')
 })
 action(verify,async()=>{
 result.textContent='Проверяем SMTP без отправки письма…'
 result.textContent=(await api('mail-test',{})).message
 })
 const pass=el('input')
 pass.type='password';pass.autocomplete='new-password';pass.maxLength=128
 const label=el('label','Новый пароль · от 10 символов')
 label.append(pass)
 const enable=el('button',prefs.enabled?'Сменить пароль':'Открыть доступ')
 const disable=el('button','Отключить','theme-btn')
 disable.hidden=!prefs.enabled
 access.append(el('strong',prefs.enabled?'Доступ открыт':'Доступ закрыт'),el('p','Логин для обычной формы входа'),el('b','kitchen@sorento'),el('p','Только состав, способ и время получения. Можно начать приготовление и отметить готовность.'),label,enable,disable,el('p','Смена пароля или отключение завершит все сеансы кухни.'))
 for(const [b,key] of [[enable,'enable'],[disable,'disable']])action(b,async()=>{
 await api('staff',{action:key,password:key==='enable'?pass.value:undefined})
 toast('Доступ обновлён')
 if(grid.isConnected)await settings(api)
 })
}
export async function kitchen(api){
 const root=$('#dashboard')
 root.innerHTML='<div class="desk"><div class="row heading"><h1>Кухня</h1><button id="leave">Выйти</button></div><div class="staff-grid"></div></div>'
 root.classList.add('kitchen')
 tools()
 $('#leave').onclick=async()=>{await api('logout',{});location.replace('/sorento/account/')}
 const grid=$('.staff-grid')
 let busy=false,last=''
 async function load(data={}){
 if(busy)return
 busy=true
 try{
 const rows=await api('kitchen',data)
 if(last===JSON.stringify(rows))return
 last=JSON.stringify(rows)
 grid.replaceChildren()
 if(!rows.length)grid.append(el('p','Ждём новые заказы'))
 for(const r of rows){
 const job=panel('№ '+r.id+' · '+stages[r.stage])
 job.append(timer(r),el('p',r.method+' · '+timeLabel(r.slot)))
 for(const l of r.lines)job.append(el('p',l.qty+' × '+l.title))
 if(r.stage<2){
 const b=el('button',r.stage?'Готов':'Начать готовить')
 b.onclick=()=>load({id:r.id,stage:r.stage+1,previous:r.stage})
 job.append(b)
 }
 grid.append(job)
 }
 tick()
 }catch(e){
 if(e.message.includes('вход кухни'))location.replace('/sorento/account/')
 else toast(e.message)
 }finally{busy=false}
 }
 await load()
 setInterval(()=>load(),10000)
}
