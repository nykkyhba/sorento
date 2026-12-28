import {extras,rub,stages} from './menu.js'
import {toast,flash} from './features.js'
const $=s=>document.querySelector(s)
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const pages=[['reviews','Отзывы','reviewsTab','M3 4h18v13H9l-6 4zM7 9h10M7 13h6'],['orders','Заказы','salesTab','M5 3h14v18l-4-2-3 2-3-2-4 2zM9 8h6M9 12h5'],['menu','Меню','foodTab','M3 16a9 9 0 0 1 18 0H3M2 20h20M12 7V4'],['codes','Промокоды','promoTab','M5 19 19 5M6 5a2 2 0 1 0 .1 0M18 15a2 2 0 1 0 .1 0'],['analytics','Аналитика','analyticsTab','M4 20V10m8 10V4m8 16v-7'],['clients','Покупатели','clientsTab','M4 21a8 8 0 0 1 16 0M12 3a4 4 0 1 0 .1 0'],['banners','Акции','bannersTab','M3 6h18v13H3zM4 17l6-6 4 4 3-3 4 4'],['categories','Категории','categoriesTab','M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],['prices','Ингредиенты','pricesTab','M4 20Q1 4 21 3q0 20-17 17M4 20l11-11'],['rewards','Бонусы','rewardsTab','M4 10v11h16V10M2 6h20v4H2zM12 6v15M12 6 8 2m4 4 4-4'],['delivery','Доставка','deliveryTab','M3 5h11v12H3zM14 9h4l4 5v3h-8M7 17v3m11-3v3'],['events','Журнал','eventsTab','M3 12a9 9 0 1 0 2-6L3 8M3 3v5h5m4-1v6l4 2']]
pages.push(pages.shift(),['staff','Кухня и почта','staffTab','M3 5h18v14H3zM3 5l9 8 9-8'])
pages.unshift(['overview','Обзор','overviewTab','M3 10l9-7 9 7v11h-7v-7h-4v7H3z'])
for(let i=pages.length-1;i>=0;i--)if(!['overview','orders','analytics','reviews'].includes(pages[i][0]))pages.splice(i,1)
export const sidebar=`<div class="rail"><strong>Управление</strong>${pages.map(([key,title,id,d])=>`<button data-tab="${key}" id="${id}"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>${title}</button>`).join('')}<button id="more" aria-expanded="false">Ещё</button></div>`
export function navigate(key){
 const item=pages.find(p=>p[0]===key)||pages[0]
 $('.heading h1').textContent=item[1]
 document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===item[0]))
 $('.rail').classList.remove('expanded')
 $('#more').setAttribute('aria-expanded','false')
 $('#more').onclick=()=>$('#more').setAttribute('aria-expanded',$('.rail').classList.toggle('expanded'))
 return item[0]
}
export function paginate(box,reset=false){
 const children=[...box.children]
 const count=children.length
 const id=box.id+'Pager'
 $('#'+id)?.remove()
 const max=Math.ceil(count/12)
 const page=Math.min(max||1,reset?1:+box.dataset.page||1)
 box.dataset.page=page
 children.forEach((c,i)=>c.hidden=Math.floor(i/12)!==page-1)
 if(max<2)return
 const controls=document.createElement('div')
 controls.id=id;controls.className='pager'
 controls.innerHTML=`<button aria-label="Назад" ${page===1?'disabled':''}>←</button><span>${page} из ${max} · Всего ${count}</span><button aria-label="Далее" ${page===max?'disabled':''}>→</button>`
 box.after(controls)
 controls.onclick=e=>{
 if(!e.target.matches('button'))return
 box.dataset.page=page+(e.target===controls.firstChild?-1:1)
 paginate(box);box.scrollIntoView({block:'start'})
 }
}
export function trends(done){
 const map=new Map()
 for(const r of done){
 const date=new Date(Date.parse(r.created.replace(' ','T')+'Z')+10800000).toISOString().slice(0,10)
 const v=map.get(date)||[0,0];v[0]++;v[1]+=r.total;map.set(date,v)
 }
 const daily=[...map].slice(0,7).reverse()
 $('#trends').innerHTML=['Заказы по дням','Средний чек'].map((title,i)=>{
 const values=daily.map(([,v])=>i?Math.round(v[1]/v[0]):v[0])
 return '<div><strong>'+title+'</strong>'+daily.map(([d],j)=>`<div class="bar"><span>${d.split('-').reverse().join('.')}</span><b>${i?rub(values[j]):values[j]}</b><i style="--width:${100*values[j]/Math.max(...values,1)}%"></i></div>`).join('')+(daily.length?'':'<p>Пока нет завершённых заказов</p>')+'</div>'
 }).join('')
}
const number=(label,k,v,max=100000)=>`<label>${label}<input required type="number" min="0" max="${max}" name="${k}" value="${v}"></label>`
function banner(b={}){
 return `<fieldset class="banner"><label>Заголовок<input name="title" required maxlength="50" value="${esc(b.title)}"></label><label>Описание<input name="text" required maxlength="140" value="${esc(b.text)}"></label><label>Промокод, если есть<input name="code" maxlength="24" value="${esc(b.code)}"></label><label>Показ<select name="visible"><option value="yes">На главной</option><option value="no" ${b.visible===false?'selected':''}>Скрыто</option></select></label><button type="button" class="quiet drop">Убрать баннер</button></fieldset>`
}
export async function officePanel(key,api,rows,confirm){
 const panel=$('#workspace')
 panel.innerHTML='<p>Загружаем…</p>'
 const data=await api(['events','clients'].includes(key)?key:'settings',{})
 if(location.hash!=='#'+key)return
 if(key==='events'){
 panel.innerHTML='<div id="events">'+data.map(r=>'<div class="event"><small>'+new Date(r.created.replace(' ','T')+'Z').toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})+'</small>'+esc(r.action)+'</div>').join('')+'</div>'
 if(!data.length)panel.textContent='Изменения администратора появятся здесь.'
 else paginate($('#events'))
 return
 }
 if(key==='clients'){
 panel.innerHTML='<input type="search" aria-label="Поиск покупателей" placeholder="Логин, почта, имя или телефон" id="lookup"><div id="clients"></div>'
 function render(){
 const q=$('#lookup').value.trim().toLowerCase()
 const records=data.map(c=>{
 const list=rows.filter(r=>r.owner===c.id)
 const last=list[0]
 const fields=[c.login,c.email,c.name||last?.name,c.phone||last?.phone].filter(Boolean)
 if(!fields.join(' ').toLowerCase().includes(q))return ''
 return `<details><summary><b>${esc(c.login)}</b><span>Заказов · ${list.length}</span><strong>${c.points} Б</strong></summary><p>${esc(fields.slice(1).join(' · '))}</p>${list.map(r=>`<div class="event"><b>№ ${r.id} · ${stages[r.stage]} · ${rub(r.total)}</b><small>${esc(r.slot)} · ${esc(r.lines.map(l=>l.title+' × '+l.qty).join(', '))}</small></div>`).join('')||'Ещё нет заказов'}</details>`
 }).join('')
 $('#clients').innerHTML=records||'Покупатели не найдены'
 paginate($('#clients'),true)
 }
 $('#lookup').oninput=render;render();return
 }
 const info={
 delivery:'Часы получения по Москве. Последний интервал начинается за 30 минут до закрытия.',
 rewards:'Новые правила применяются к новым заказам. Баланс покупателей сохраняется.',
 prices:'Стоимость одной порции в конструкторе и карточках пиццы.',
 categories:'Раздел «Пицца» закреплён. Новый раздел появится в меню вместе с первым доступным блюдом.',
 banners:'До шести предложений над меню. Сначала создай промокод в разделе «Промокоды».'
 }
 let html=''
 if(key==='delivery')html=Object.entries({weekday:'Пн–чт · минимум, ₽',weekend:'Пт–вс · минимум, ₽',suburb:'Пригород · минимум, ₽',fee:'Доставка, ₽',start:'Открытие, час',end:'Закрытие, час'}).map(([k,label])=>number(label,k,data[k],k==='start'?23:k==='end'?24:100000)).join('')
 if(key==='rewards')html=number('Начисление, %','earn',data.earn,100)+number('Максимум списания, %','spend',data.spend,100)
 if(key==='prices')html=extras.map(([name],i)=>number(name+' · ₽',i,data.prices[i])).join('')
 const category=v=>'<label>Название раздела<input maxlength="32" required name="category" value="'+esc(v)+'"></label>'
 if(key==='categories')html=data.categories.map(category).join('')
 if(key==='banners')html=data.banners.map(banner).join('')||banner()
 const add=['categories','banners'].includes(key)
 panel.innerHTML=`<p>${info[key]}</p><form id="settings"><div class="fields">${html}</div><div class="actions">${add?'<button type="button" class="quiet" id="addRow">+ Добавить</button>':''}<button id="saveSettings">Сохранить</button></div></form>`
 const form=$('#settings')
 if(key==='prices')form.querySelectorAll('input').forEach((input,i)=>{
 const b=document.createElement('button')
 b.type='button';b.dataset.off=i
 const paint=disabled=>{b.setAttribute('aria-pressed',disabled);b.textContent=disabled?'Нет в наличии':'В наличии'}
 paint(!!data.off?.includes(i));b.onclick=e=>{e.preventDefault();paint(b.getAttribute('aria-pressed')!=='true')}
 input.after(b)
 })
 if(add)$('#addRow').onclick=()=>{
 if($('.fields').children.length>=(key==='categories'?32:6))return toast('Достигнут лимит')
 $('.fields').insertAdjacentHTML('beforeend',key==='categories'?category(''):banner())
 $('.fields').lastElementChild.querySelector('input').focus()
 }
 form.onclick=e=>{if(e.target.matches('.drop'))e.target.closest('fieldset').remove()}
 form.onsubmit=async e=>{
 e.preventDefault()
 const values=key==='categories'?new FormData(form).getAll('category'):key==='prices'?Array.from(new FormData(form).values(),Number):key==='banners'?[...form.querySelectorAll('fieldset')].map(({elements:f})=>({title:f.title.value,text:f.text.value,code:f.code.value.trim().toUpperCase(),visible:f.visible.value==='yes'})):Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,+v]))
 if(key==='delivery'&&values.start>=values.end)return toast('Закрытие должно быть позже открытия')
 if(!await confirm('Сохранить изменения?','Новые настройки появятся на сайте после обновления страницы.','Сохранить'))return
 try{await api('settings',{section:key,values,off:key==='prices'?[...form.querySelectorAll('[data-off][aria-pressed=true]')].map(b=>+b.dataset.off):undefined});flash('Настройки сохранены');location.reload()}catch(err){toast(err.message)}
 }
}
