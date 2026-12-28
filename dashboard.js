import {tools,overview,analytics,timer,settings} from './staff.js'
import {board,moderate,previewDish,backupTool} from './club.js'
import {sidebar,navigate,officePanel,paginate,trends} from './console.js'
import {exportOrders} from './report.js'
import {config,keyFor,labelFor} from './config.js'
import {pizzas,stages,rub,category,picture,active,isPizza} from './menu.js'
import {toast,flash,charts,promos,compress} from './features.js'
const $=s=>document.querySelector(s)
const groups=['Мясные','Без мяса','С морепродуктами',...config.categories.map((_,i)=>keyFor(i))]
const opts=xs=>xs.map(x=>'<option>'+x+'</option>').join('')
const match=(s,q)=>s.toLowerCase().replaceAll('ё','е').includes(q.trim().toLowerCase().replaceAll('ё','е'))
export async function dashboard(api,card){
 const root=$('#dashboard')
 root.innerHTML=`${sidebar}<div class="desk"><div class="row heading"><h1>Панель пиццерии</h1><button id="sound" aria-pressed="false">Звук заказов выкл.</button><button id="leave">Выйти</button></div>
 <div class="row tabs"><button id="excel">Скачать Excel</button>
 <select aria-label="Период" id="period"><option value="0">За всё время</option><option value="1">Сегодня</option><option value="7">За 7 дней</option><option value="30">За 30 дней</option></select></div>
 <div class="metrics"></div><div id="analysis" hidden><h3>Завершённые заказы</h3><div id="rankings" class="staff-grid"></div><div id="charts"></div><div id="trends"></div></div><div id="sales">
 <div class="tools"><input type="search" id="findOrder" placeholder="Номер, имя, телефон или блюдо" aria-label="Поиск заказа"><select id="stage" aria-label="Фильтр по статусу"><option>Все статусы</option>${opts(stages)}</select></div>
 <select id="sortOrder" aria-label="Сортировка заказов"><option>Сначала новые</option><option>Сначала старые</option><option>Сначала дорогие</option><option>Сначала дешёвые</option></select><div id="history"></div></div>
 <div id="foods" hidden><div class="tools"><input type="search" id="findFood" placeholder="Найти блюдо" aria-label="Поиск блюда"><select id="group" aria-label="Категория"><option>Все категории</option>${opts(['Пицца',...config.categories])}</select><button id="newDish">+ Добавить блюдо</button></div><select id="sortFood" aria-label="Сортировка меню"><option>По порядку</option><option>По названию</option><option>Сначала дешёвые</option><option>Сначала дорогие</option></select><div id="products"></div></div>
 <div id="promotions" hidden><h3>Промокоды</h3><form id="coupon"><label>Код · A–Z, цифры, дефис или _<input name="code" required maxlength="24" pattern="[A-Za-z0-9_\\-]{3,24}" placeholder="PIZZA15"></label><label>Скидка, %<input type="number" min="1" max="90" name="percent" required placeholder="15"></label><label>По дату включительно<input type="date" name="until"></label><label>От суммы, ₽<input type="number" name="minimum" min="0" placeholder="0"></label><label>Лимит использований<input type="number" name="cap" min="0" placeholder="0 — без лимита"></label><button>Сохранить и включить</button></form><div id="codes"></div></div>
 <div id="workspace" hidden></div></div><dialog><form id="editor"><div class="row"><h3></h3><button type="button" id="close" aria-label="Закрыть">×</button></div>
 <label>Название<input name="name" required maxlength="70"></label>
 <label>Раздел<select name="group">${opts(groups.map((s,i)=>i<3?'Пицца · '+s:labelFor(s)))}</select></label>
 <label>Описание<textarea name="description" rows="3" maxlength="420"></textarea></label>
 <div class="pair"><label>Цена, ₽<input type="number" name="price" required min="1" max="100000"></label><label>Порция<input name="weight" placeholder="250 г" maxlength="30"></label></div>
 <div class="pair" id="large"><label>40 см · цена, ₽<input type="number" name="big" min="1" max="100000"></label><label>40 см · вес<input name="largeWeight" maxlength="30"></label></div>
 <div class="sample"><div class="pizza"></div><label>Фото из меню<select name="image">${pizzas.slice(0,55).map((p,i)=>'<option value="'+i+'">'+p[0]+'</option>').join('')}</select></label></div>
 <label class="upload">Загрузить своё фото<input type="file" accept="image/jpeg,image/png,image/webp" id="photo"></label><small>JPG, PNG или WebP до 10 МБ</small><p role="alert"></p><button class="wide">Сохранить</button></form></dialog>`
 tools()
 const notify=toast
 backupTool(confirmAction)
 $('#leave').onclick=async()=>{await api('logout',{});location.replace('/sorento/account/')}
 let rows=await api('admin',{}),filtered=[],audio
 function chime(){
 if(!audio)return
 const tone=audio.createOscillator(),gain=audio.createGain()
 gain.gain.setValueAtTime(.08,audio.currentTime)
 gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.55)
 tone.frequency.value=740;tone.connect(gain);gain.connect(audio.destination)
 tone.start();tone.stop(audio.currentTime+.56)
 }
 $('#sound').onclick=async()=>{
 if(audio){await audio.close();audio=null}
 else{audio=new AudioContext();await audio.resume();chime()}
 $('#sound').textContent=audio?'Звук заказов вкл.':'Звук заказов выкл.'
 $('#sound').setAttribute('aria-pressed',!!audio)
 }
 $('#excel').onclick=()=>exportOrders(filtered).catch(()=>toast('Не удалось создать файл'))
 function tab(key){
 const name=navigate(key)
 $('#copyDB').hidden=name!=='events'
 const stats=['orders','analytics'].includes(name)
 $('.tabs').hidden=$('.metrics').hidden=!stats
 $('#excel').hidden=name!=='orders'
 $('#analysis').hidden=name!=='analytics'
 $('#sales').hidden=name!=='orders'
 $('#foods').hidden=name!=='menu'
 $('#promotions').hidden=name!=='codes'
 $('#workspace').hidden=stats||['menu','codes'].includes(name)
 history.replaceState(null,'','#'+name)
 if(name==='orders'&&$('#salesTab').dataset.count){delete $('#salesTab').dataset.count;$('#findOrder').value='';$('#stage').selectedIndex=$('#sortOrder').selectedIndex=0;$('#history').dataset.page=1;sales()}
 if(name==='codes')promos(api).catch(e=>toast(e.message))
 if(name==='overview')return overview(rows,tab)
 if(name==='staff')return settings(api).catch(e=>toast(e.message))
 if(name==='reviews')return moderate(api).catch(e=>toast(e.message))
 if(!$('#workspace').hidden)officePanel(name,api,rows,confirmAction).catch(e=>toast(e.message))
 }
 for(const button of root.querySelectorAll('[data-tab]'))button.onclick=()=>tab(button.dataset.tab)
 tab(location.hash.slice(1))
 function sales(){
 const days=+$('#period').value
 const day=86400000
 const since=(Math.floor((Date.now()+10800000)/day)-days+1)*day-10800000
 const list=rows.filter(r=>!days||Date.parse(r.created.replace(' ','T')+'Z')>=since)
 const done=list.filter(r=>r.stage===3),sum=done.reduce((s,r)=>s+r.total,0)
 const stats=[['Всего заказов',list.length],['В работе',list.filter(r=>r.stage<3).length],['Завершено · '+done.length,rub(sum)],['Средний чек',done.length?rub(Math.round(sum/done.length)):'—']]
 $('.metrics').innerHTML=stats.map(([name,value])=>'<div><small>'+name+'</small><strong>'+value+'</strong></div>').join('')
 charts(done);trends(done);analytics(done,rows,days)
 if(location.hash==='#overview')overview(rows,tab)
 const q=$('#findOrder').value,filter=$('#stage').selectedIndex-1
 const open=[...document.querySelectorAll('#history details[open]')].map(e=>e.dataset.order)
 $('#history').replaceChildren()
 filtered=[]
 const sort=$('#sortOrder').selectedIndex
 list.sort((a,b)=>[b.id-a.id,a.id-b.id,b.total-a.total,a.total-b.total][sort])
 for(const r of list){
 if(filter>=0&&filter!==r.stage)continue
 if(/^№\s*\d+$/.test(q)?r.id!==Number(q.slice(1)):!match([r.id,r.name,r.phone,r.address,r.method,...r.lines.map(l=>l.title)].join(' '),q.replace(/^№\s*/,'')))continue
 filtered.push(r)
 const wrap=document.createElement('div'),detail=card(r),select=document.createElement('select')
 wrap.className='ticket'
 detail.open=open.includes(String(r.id))
 select.setAttribute('aria-label','Статус заказа '+r.id)
 select.innerHTML=opts(stages)
 select.selectedIndex=r.stage
 select.disabled=r.stage>=3
 select.onchange=async()=>{
 const stage=select.selectedIndex
 if(stage>=3){
 select.selectedIndex=r.stage
 const cancelled=stage===4
 const message=cancelled?'Списанные бонусы вернутся покупателю.':'Покупателю начислим '+Math.floor(r.total*r.earn/100)+' Б.'
 if(!await confirmAction((cancelled?'Отменить':'Завершить')+' заказ № '+r.id+'?',message+' Изменить статус после этого нельзя.',cancelled?'Отменить заказ':'Завершить')){select.focus();return}
 }
 select.disabled=true
 try{rows=await api('admin',{id:r.id,stage,previous:r.stage});sales();notify('Статус сохранён')}
 catch(e){select.disabled=false;select.selectedIndex=r.stage;notify(e.message);try{rows=await api('admin',{});sales()}catch{}}}
 const controls=document.createElement('div')
 controls.className='stage-controls'
 controls.append(select)
 if(r.stage<3){
 const hint=document.createElement('small')
 hint.textContent='Завершение и отмена необратимы'
 controls.append(timer(r),hint)
 }
 wrap.append(detail,controls)
 $('#history').append(wrap)
 }
 paginate($('#history'));board(filtered,sales)
 $('#excel').disabled=!filtered.length
 if(!$('#history').children.length)$('#history').textContent='Нет заказов по выбранным условиям'
 }
 $('#period').onchange=$('#stage').onchange=$('#sortOrder').onchange=$('#findOrder').oninput=()=>{$('#history').dataset.page=1;sales()}
 sales()
 setInterval(async()=>{
 if($('dialog[open]')||(CSS.supports('selector(select:open)')&&document.querySelector('select:open')))return
 try{const latest=await api('admin',{});if(JSON.stringify(latest)!==JSON.stringify(rows)){const count=latest.filter(r=>r.id>(rows[0]?.id||0)).length
 rows=latest;sales()
 if(count){toast('Новых заказов · '+count);$('#salesTab').dataset.count=Number($('#salesTab').dataset.count||0)+count;chime()}
 }}
 catch(e){notify(e.message)}
 },15000)
 function menu(){
 const box=$('#products')
 box.replaceChildren()
 pizzas.forEach(([name,price,desc,group,slug,weight,big],i)=>{
 if(i===4||pizzas[i][9]||!match(name+' '+desc,$('#findFood').value)||($('#group').selectedIndex&&labelFor(category(i))!==$('#group').value))return
 const item=document.createElement('div')
 item.dataset.price=price;item.className='product'
 item.innerHTML=`<div class="pizza p${picture(i)}"></div><div><b>${name}</b><small>${labelFor(category(i))} · ${isPizza(i)?'30 / 40 см':weight||'1 порция'}</small></div><b>${rub(price)}${isPizza(i)?' / '+rub(big||price+290):''}</b><button>Изменить</button>${i===8?'':'<button class="delete">Удалить</button>'}`
 item.querySelector('button').onclick=()=>edit(i)
 if(i!==8){
 const hidden=!!pizzas[i][11]
 const toggle=document.createElement('button')
 toggle.textContent=hidden?'Вернуть в меню':'Скрыть'
 item.classList.toggle('paused',hidden)
 if(hidden)item.querySelector('small').append(' · Скрыто')
 toggle.onclick=async()=>{
 try{await api('catalog',{id:i,hide:!hidden});pizzas[i][11]=!hidden;menu();toast(hidden?'Блюдо снова в меню':'Блюдо скрыто')}
 catch(e){toast(e.message)}
 }
 item.append(toggle)
 }
 if(i!==8)item.querySelector('.delete').onclick=async()=>{
 if(!await confirmAction('Удалить блюдо?','«'+name+'» исчезнет из меню. В оформленных заказах блюдо сохранится.','Удалить'))return
 try{await api('catalog',{id:i,remove:true});flash('Блюдо удалено');location.reload()}catch(e){notify(e.message)}}
 box.append(item)
 })
 const mode=$('#sortFood').selectedIndex
 if(mode)box.append(...[...box.children].sort((a,b)=>mode===1?a.textContent.localeCompare(b.textContent,'ru'):(a.dataset.price-b.dataset.price)*(mode===2?1:-1)))
 paginate(box)
 if(!box.children.length)box.textContent='Блюд не найдено. Проверь название или выбери все категории.'
 }
 $('#findFood').oninput=$('#group').onchange=$('#sortFood').onchange=()=>{$('#products').dataset.page=1;menu()}
 function confirmAction(title,message,action){
   const dialog=document.createElement('dialog')
   dialog.className='removal'
   dialog.setAttribute('aria-labelledby','remove-title')
   dialog.innerHTML=`<form method="dialog"><h3 id="remove-title"></h3>
   <p id="action-note"></p>
   <div><button autofocus value="cancel">Назад</button><button value="remove"></button></div></form>`
   dialog.setAttribute('aria-describedby','action-note')
   dialog.querySelector('h3').textContent=title
   dialog.querySelector('p').textContent=message
   dialog.querySelector('[value=remove]').textContent=action
   $('#dashboard').append(dialog)
   return new Promise(resolve=>{
     dialog.onclose=()=>{dialog.remove();resolve(dialog.returnValue==='remove')}
     dialog.showModal()
   })
 }
 menu()
 const form=$('#editor'),f=form.elements
 $('#close').onclick=()=>$('dialog').close()
 $('#newDish').onclick=()=>edit(null)
 function edit(id){
 const p=pizzas[id]
 form.reset()
 $('#editor h3').textContent=p?'Изменить блюдо':'Новое блюдо'
 $('#editor p').textContent=''
 f.name.value=p?.[0]||''
 f.price.value=p?.[1]||''
 f.description.value=p?.[2]||''
 f.weight.value=p?.[5]||''
 f.big.value=p?.[6]||(p&&isPizza(id)?p[1]+290:'')
 f.largeWeight.value=p?.[7]||''
 f.group.selectedIndex=Math.max(0,groups.indexOf(p?.[3]))
 f.group.disabled=!!p&&((!isPizza(id)&&id<55)||id===8)
 for(const o of f.group.options)o.disabled=!!p&&isPizza(id)!==(o.index<3)
 f.image.value=p?p[8]??id:0
 let photo=p?.[12]||null
 const preview=$('.sample .pizza'),upload=$('#photo'),submit=$('#editor .wide')
 preview.style.background=''
 preview.className='pizza p'+(p?picture(id):0)
 f.image.onchange=()=>{
 photo=null;upload.value='';preview.style.background=''
 preview.className='pizza p'+f.image.value
 }
 upload.onchange=async()=>{
 if(!upload.files.length)return
 submit.disabled=upload.disabled=f.image.disabled=true
 $('#editor p').textContent='Подготовка фото…'
 try{
 photo=await compress(upload.files[0])
 preview.className='pizza'
 preview.style.background='center / contain no-repeat url(data:image/jpeg;base64,'+photo+')'
 $('#editor p').textContent=''
 }catch(e){$('#editor p').textContent=e.message}
 finally{submit.disabled=upload.disabled=f.image.disabled=false}
 }
 f.group.onchange=()=>{
 const pizza=f.group.selectedIndex<3
 $('#large').hidden=!pizza
 f.big.disabled=!pizza;f.big.required=pizza
 if(!p)f.image.value=[0,5,3,37,27,31,44,41,53][f.group.selectedIndex]??37
 if(!p&&!photo)f.image.onchange()
 }
 f.group.onchange()
 previewDish(form);$('dialog').showModal()
 form.onsubmit=async e=>{
 e.preventDefault()
 const data={id,photo,name:f.name.value,description:f.description.value,price:+f.price.value,weight:f.weight.value,big:+f.big.value,largeWeight:f.largeWeight.value,image:+f.image.value,group:groups[f.group.selectedIndex]}
 if(!f.big.disabled&&data.big<data.price){$('#editor p').textContent='Цена 40 см должна быть не ниже базовой';return}
 try{await api('catalog',data);flash('Блюдо сохранено');location.reload()}catch(e){$('#editor p').textContent=e.message}
 }
 }
}
