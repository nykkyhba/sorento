import {config} from './config.js'
import {pizzas,picture,pathFor,active,stages,line,portions,isPizza,extras,rub} from './menu.js'
const $=s=>document.querySelector(s)
export function toast(message){
 const out=$('output')
 clearTimeout(toast.timer)
 out.textContent=message

 toast.timer=setTimeout(()=>out.textContent='',4500)
}
export function flash(message){sessionStorage.notice=message}
export function steps(r){
 const el=document.createElement('ol')
 el.className='progress'
 if(r.stage===4){el.classList.add('cancelled');el.textContent='Заказ отменён';return el}
 stages.slice(0,4).forEach((label,i)=>{
 const li=document.createElement('li')
 li.className=i<=r.stage?'reached':''
 if(i===r.stage)li.setAttribute('aria-current','step')
 li.textContent=label
 el.append(li)
 })
 return el
}
// Older receipts only stored the printed description.
function recover(l){
 const [name,choice,dough,...add]=l.title.split(' · ')
 const id=pizzas.findIndex((p,i)=>active(i)&&p[0]===name)
 if(id<0)throw Error()
 if(!isPizza(id))return line({id,qty:l.qty,option:portions(id).findIndex(p=>p[0]===choice)})
 return line({id,qty:l.qty,size:parseInt(choice),dough:dough.replace(' тесто',''),add:add.map(x=>extras.findIndex(p=>p[0]===x))})
}
export function repeat(r){
 try{
 const cart=JSON.parse(localStorage.sorento||'[]').filter(l=>active(l.id))
 const lines=r.recipe?r.recipe.map(line):r.lines.map(recover)
 if(lines.some(l=>l.add?.some(i=>config.off?.includes(i))))return toast('Часть начинок закончилась. Собери пиццу заново.')
 for(const l of lines){
 const existing=cart.find(x=>x.id===l.id&&x.title===l.title)
 if(existing)existing.qty+=l.qty
 else cart.push(l)
 if((existing||l).qty>20||cart.length>50)return toast('Не хватает места в корзине. Проверь количество блюд.')
 }
 localStorage.sorento=JSON.stringify(cart)
 flash('Заказ добавлен в корзину по текущим ценам')
 location.assign('/sorento/cart/')
 }catch{toast('Некоторые блюда недоступны. Корзина осталась без изменений.')}
}
export function favorites(profile,api){
 for(const el of document.querySelectorAll('article[data-id],.build[data-pizza]')){
 const id=+(el.dataset.id??el.dataset.pizza)
 const button=document.createElement('button')
 button.type='button';button.className='heart'
 button.innerHTML='<svg viewBox="0 0 24 24" width="21" height="21" stroke="currentColor" stroke-width="1.8"><path d="M12 21C9 18 2 14 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 6-7 10-10 13Z"/></svg>'
 function paint(on){
 button.setAttribute('aria-pressed',on)
 button.setAttribute('aria-label',(on?'Убрать из избранного · ':'В избранное · ')+pizzas[id][0])
 }
 paint(!!profile?.favorites.includes(id))
 button.onclick=async()=>{
 if(!profile)return toast('Войди в аккаунт покупателя, чтобы сохранить блюдо')
 button.disabled=true
 try{
 const remove=button.getAttribute('aria-pressed')==='true'
 await api('saved',{kind:'favorites',value:id,remove})
 paint(!remove);toast(remove?'Удалено из избранного':'Сохранено в избранном')
 }catch(e){toast(e.message)}finally{button.disabled=false}
 }
 el.append(button)
 }
}
export function personal(profile,api){
 const box=$('#personal')
 box.innerHTML=`<div class="points"><small>Бонусный баланс</small><strong>${profile.points} Б</strong><span>1 Б = 1 ₽ · Возвращаем ${config.earn}% за завершённые заказы</span></div>
 <details><summary>Избранное · ${profile.favorites.length}</summary><div class="saved-list"></div></details>
 <details><summary>Адреса · ${profile.addresses.length}</summary><div class="addresses"></div>
 <form><input required minlength="5" maxlength="200" placeholder="Улица, дом, квартира" aria-label="Новый адрес"><button>Добавить</button></form></details>`
 const lists=box.querySelectorAll('details')
 async function change(kind,value,remove=false){
 try{
 const states=[...lists].map(d=>d.open)
 const next=await api('saved',{kind,value,remove})
 personal(next,api)
 box.querySelectorAll('details').forEach((d,i)=>d.open=states[i])
 toast(remove?'Удалено':'Адрес сохранён')
 }catch{toast('Проверь адрес и подключение. Можно сохранить до 10 адресов.')}
 }
 for(const kind of ['favorites','addresses']){
 const list=box.querySelector(kind==='favorites'?'.saved-list':'.addresses')
 if(!profile[kind].length)list.textContent=kind==='favorites'?'Нажми на сердечко в меню, чтобы сохранить блюдо.':'Добавь адрес для быстрого оформления.'
 for(const value of profile[kind]){
 const item=document.createElement('div')
 item.className='saved-row'
 if(kind==='favorites')item.innerHTML=`<a href="${pathFor(value)}"><i class="pizza p${picture(value)}"></i>${pizzas[value][0]}</a>`
 else item.textContent=value
 const del=document.createElement('button')
 del.textContent='×';del.setAttribute('aria-label','Удалить '+(kind==='favorites'?pizzas[value][0]:value))
 del.onclick=()=>change(kind,value,true)
 item.append(del);list.append(item)
 }
 }
 box.querySelector('form').onsubmit=e=>{e.preventDefault();change('addresses',box.querySelector('input').value)}
}
export function benefits(profile,total,input,api){
 const limit=Math.min(profile.points,Math.floor(total*config.spend/100))
 const box=$('#benefits')
 box.innerHTML=`<button type="button" aria-pressed="false" ${limit?'':'disabled'}>Списать ${limit} Б</button><small>На счету ${profile.points} Б · Можно оплатить до ${config.spend}%</small><b></b>`
 const btn=box.querySelector('button')
 let spent=0
 function paint(){
 btn.setAttribute('aria-pressed',!!spent)
 btn.textContent=spent?'Вернуть '+spent+' Б':'Списать '+limit+' Б'
 const payable=total-spent+(input.form.elements.method.value==='Курьер'?config.fee:0)
 $('#payable').textContent=rub(payable)
 box.querySelector('b').textContent='+'+Math.floor(payable*config.earn/100)+' Б после получения'
 }
 btn.onclick=()=>{spent=spent?0:limit;paint()}
 paint()
 const target=$('#address')
 const options=document.createElement('div')
 options.className='quick-address'
 function draw(){
 options.replaceChildren()
 for(const address of profile.addresses){
 const btn=document.createElement('button')
 btn.type='button';btn.textContent=address
 btn.onclick=()=>{
 const zone=input.form.elements.zone
 const prefix=address.split(',')[0].trim().toLowerCase().replaceAll('ё','е')
 zone.value=Array.from(zone.options).find(o=>o.textContent.toLowerCase().replaceAll('ё','е')===prefix)?.value||''
 input.value=zone.value?address.slice(address.indexOf(',')+1).trim():address
 zone.dispatchEvent(new Event('change',{bubbles:true}))
 input.dispatchEvent(new Event('input',{bubbles:true}))
 }
 options.append(btn)
 }
 }
 target.querySelector('label').after(options);draw()
 const save=document.createElement('button')
 save.type='button';save.className='map-btn';save.textContent='Запомнить адрес'
 save.onclick=async()=>{
 if(input.value.trim().length<5)return toast('Сначала введи улицу и дом')
 const zone=input.form.elements.zone.value
 const value=zone?zone+', '+input.value.trim():input.value
 try{profile=await api('saved',{kind:'addresses',value});draw();toast('Адрес сохранён')}
 catch{toast('Не удалось сохранить адрес. Проверь лимит в 10 адресов.')}
 }
 target.querySelector('.map-btn').after(save)
 return Object.assign(()=>spent,{paint})
}

export function charts(done){
 const days=new Map(),methods=new Map()
 for(const r of done){
 const date=new Date(Date.parse(r.created.replace(' ','T')+'Z')+10800000).toISOString().slice(0,10)
 days.set(date,(days.get(date)||0)+r.total)
 methods.set(r.method,(methods.get(r.method)||0)+1)
 }
 function graph(title,list,format){
 const max=Math.max(1,...list.map(x=>x[1]))
 return '<div><strong>'+title+'</strong>'+(list.length?list.map(([name,value])=>`<div class="bar"><span>${name}</span><b>${format(value)}</b><i style="--width:${100*value/max}%"></i></div>`).join(''):'<p>Появится после первого завершённого заказа</p>')+'</div>'
 }
 $('#charts').innerHTML=graph('Выручка · последние 5 дней продаж',[...days].slice(0,5).reverse().map(([d,n])=>[d.split('-').reverse().join('.'),n]),rub)+graph('Способ получения',[...methods],n=>n+' шт.')
}
export async function promos(api,data={}){
 const list=await api('promos',data)
 const form=$('#coupon')
 form.onsubmit=async e=>{
 e.preventDefault()
 try{
 await promos(api,{code:form.elements.code.value.trim().toUpperCase(),percent:+form.elements.percent.value,enabled:true,minimum:+form.elements.minimum.value,until:form.elements.until.value,cap:+form.elements.cap.value})
 form.reset();toast('Промокод сохранён')
 }catch(e){toast(e.message)}
 }
 $('#codes').replaceChildren()
 for(const c of list){
 const row=document.createElement('div')
 row.className='coupon-row'
 const today=new Date(Date.now()+10800000).toISOString().slice(0,10)
 const status=!c.enabled?'Отключён':c.until&&c.until<today?'Истёк':c.cap&&c.used>=c.cap?'Лимит исчерпан':'Активен'
 row.innerHTML=`<b>${c.code} · −${c.percent}%<small>от ${rub(c.minimum)} · ${c.used} из ${c.cap||"∞"} ${c.until?"· до "+c.until:""}</small></b><span>${status}</span><button>Изменить</button><button>${c.enabled?'Отключить':'Включить'}</button>`
 row.querySelector('button').onclick=()=>{
 form.elements.code.value=c.code
 form.elements.percent.value=c.percent
 for(const field of ["until","minimum","cap"])form.elements[field].value=c[field]
 form.elements.percent.focus()
 }
 row.lastChild.onclick=()=>promos(api,{...c,enabled:!c.enabled}).then(()=>toast('Условия обновлены')).catch(e=>toast(e.message))
 $('#codes').append(row)
 }
}
export async function compress(file){
 if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>10485760)throw Error('Выбери JPG, PNG или WebP до 10 МБ')
 const bitmap=await createImageBitmap(file)
 const canvas=document.createElement('canvas')
 const scale=Math.min(1,1000/Math.max(bitmap.width,bitmap.height))
 canvas.width=Math.max(1,Math.round(bitmap.width*scale))
 canvas.height=Math.max(1,Math.round(bitmap.height*scale))
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height)
 ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close()
 return canvas.toDataURL('image/jpeg',.84).split(',')[1]
}
