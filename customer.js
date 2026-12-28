import {fields,countdown} from './profile.js'
import {config} from './config.js'
import {toast,flash} from './features.js'
import {shipping,suburbs} from './checkout.js'
import {rub} from './menu.js'
const $=s=>document.querySelector(s)

export function recovery(root,api,back){
 root.innerHTML=`<div class="auth panel"><h3>Восстановление пароля</h3>
 <p role="status">Введи почту, которую указал при регистрации.</p>
 <form><label>Электронная почта<input type="email" name="email" required autocomplete="email" placeholder="name@example.ru"></label>
 <div hidden><label>Код из письма<input name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required disabled autocomplete="one-time-code"></label>
 <label>Новый пароль<input type="password" name="password" required disabled minlength="8" maxlength="128" autocomplete="new-password" placeholder="Не менее 8 символов"></label><label>Повтори пароль<input type="password" name="confirm" required disabled minlength="8" maxlength="128" autocomplete="new-password"></label></div>
 <button class="wide">Получить код</button></form>
 <button class="quiet" id="resend" hidden>Запросить код повторно</button>
 <button class="quiet" id="backLogin">Вернуться ко входу</button></div>`
 const form=root.querySelector('form'),f=form.elements,btn=form.querySelector('.wide'),resend=$('#resend')
 fields(form)
 let challenge
 $('#backLogin').onclick=back
 async function request(){
 btn.disabled=resend.disabled=true
 f.email.readOnly=true
 try{
 const result=await api('recover',{email:f.email.value})
 challenge=result.id;f.email.readOnly=true
 root.querySelector('p').textContent=result.local?'Локальная проверка. Код в .mail-preview.txt в папке проекта. Письмо не отправлялось.':'Если почта зарегистрирована, код придёт на неё. Он действует 10 минут.'
 form.querySelector('div').hidden=resend.hidden=f.code.disabled=f.password.disabled=f.confirm.disabled=false
 countdown(resend)
 btn.textContent='Изменить пароль'
 f.code.value='';f.code.focus()
 }catch(e){toast(e.message);f.email.readOnly=!!challenge}
 finally{btn.disabled=false;if(!challenge)resend.disabled=false}
 }
 resend.onclick=request
 form.onsubmit=async e=>{
 e.preventDefault()
 if(!challenge)return request()
 btn.disabled=resend.disabled=true
 try{
 await api('reset',{...Object.fromEntries(new FormData(form)),challenge})
 back();toast('Пароль изменён. Войди с новым паролем.')
 }catch(err){toast(err.message)}
 finally{btn.disabled=resend.disabled=false}
 }
 f.email.focus()
}

export function contact(profile,api){
 const form=$('#contact')
 const f=form.elements
 f.name.value=profile.name
 f.phone.value=profile.phone
 f.phone.oninput=()=>{f.phone.value=f.phone.value.replace(/\D/g,'').slice(0,11)}
 f.phone.onpaste=e=>{
 e.preventDefault()
 f.phone.setRangeText(e.clipboardData.getData('text').replace(/\D/g,''),f.phone.selectionStart,f.phone.selectionEnd,'end')
 f.phone.dispatchEvent(new Event('input',{bubbles:true}))
 }
 form.onsubmit=async e=>{
 e.preventDefault()
 const button=form.querySelector('button')
 button.disabled=true
 try{
 await api('contact',{name:f.name.value,phone:f.phone.value})
 const header=document.querySelector('.identity')
 if(header){
 header.querySelector('strong').textContent=f.name.value.trim()
 header.querySelector('.avatar').textContent=f.name.value.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase()
 }
 form.parentElement.open=false
 toast('Данные для заказа сохранены')
 }catch(err){toast(err.message)}
 finally{button.disabled=false}
 }
}
export async function ledger(api){
 const list=$('#movements')
 list.textContent='Загружаем операции…'
 try{
 const rows=await api('points',{})
 list.textContent=rows.length?'':'После первого завершённого заказа здесь появятся начисления.'
 if(rows.length){
 const summary=document.createElement('section')
 summary.className='ledger-total'
 for(const kind of ['Начисление','Списание','Возврат']){
 const amount=rows.filter(x=>x.kind===kind).reduce((s,r)=>s+Math.abs(r.amount),0)
 const part=document.createElement('span');part.textContent=kind
 const n=document.createElement('strong');n.textContent=amount+' Б';part.append(n);summary.append(part)
 }
 list.append(summary)
 }
 for(const r of rows){
 const row=document.createElement('div')
 const date=r.created?new Date(r.created.replace(' ','T')+'Z').toLocaleString('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):'Ранее'
 row.innerHTML=`<span>${r.kind} · № ${r.order_id}<small>${date}</small></span><b class="${r.amount>0?'plus':'debit'}">${r.amount>0?'+':''}${r.amount} Б</b>`
 list.append(row)
 }
 }catch(e){list.textContent=e.message}
}
export function cancelButton(r,api){
 const btn=document.createElement('button')
 btn.className='quiet cancel-order';btn.textContent='Отменить заказ'
 btn.onclick=()=>{
 const dialog=document.createElement('dialog')
 dialog.className='customer-modal'
 dialog.innerHTML=`<form method="dialog"><h3>Отменить заказ № ${r.id}?</h3><p>Восстановить заказ нельзя. ${r.spent?'Вернём на баланс '+r.spent+' Б.':''}</p>
 <div><button autofocus class="quiet" value="back">Оставить</button><button value="yes">Да, отменить</button></div></form>`
 document.body.append(dialog)
 dialog.onclose=async()=>{
 dialog.remove()
 if(dialog.returnValue!=='yes')return
 btn.disabled=true
 try{await api('cancel',{id:r.id});flash('Заказ № '+r.id+' отменён');location.reload()}
 catch(e){toast(e.message);btn.disabled=false}
 }
 dialog.showModal()
 }
 return btn
}

export function delivery(form,total){
 const f=form.elements
 for(const name of suburbs)f.zone.add(new Option(name,name))
 const info=$('#shipping')
 return ()=>{
 const courier=f.method.value==='Курьер'
 f.zone.disabled=!courier
 $('#address .map-btn').hidden=!!f.zone.value
 if(f.zone.value){$('#map-panel').hidden=true;$('#address .map-btn').textContent='Выбрать улицу на карте'}
 const {missing,minimum}=shipping(f.method.value,f.slot.value,f.zone.value,total)
 info.classList.toggle('short',!!missing)
 info.innerHTML=!courier?'<b>Самовывоз · 0 ₽</b><small>Кирова, 6 · ТРК «Эссен», 2 этаж</small>':
 '<b>Доставка · '+rub(config.fee)+'</b><small>Минимум на выбранную дату — '+rub(minimum)+' после скидки, до списания бонусов.</small>'+
 (missing?'<strong>Не хватает '+rub(missing)+'</strong><a href="/sorento/#menu">Добавить блюда</a> или <button type="button">выбрать самовывоз</button>':'')
 if(missing)info.querySelector('button').onclick=()=>form.querySelector('[name=method]').click()
 $('#confirm').disabled=!!missing
 }
}
