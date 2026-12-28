import {toast,flash} from './features.js'
const $=s=>document.querySelector(s)
export function countdown(b){
 clearInterval(b.timer)
 const end=Date.now()+60000
 function update(){
 const left=Math.max(0,Math.ceil((end-Date.now())/1000))
 b.disabled=!!left
 b.textContent=left?'Повторная отправка через '+left+' с':'Запросить новый код'
 if(!left||!b.isConnected)clearInterval(b.timer)
 }
 b.timer=setInterval(update,500);update()
}
export function fields(form){
 for(const i of form.querySelectorAll('input[type=password]')){
 const box=document.createElement('span')
 box.className='passbox'
 i.before(box);box.append(i)
 const b=document.createElement('button')
 b.type='button';b.textContent='Показать';b.className='eye';box.append(b)
 b.onclick=()=>{i.type=i.type==='password'?'text':'password';b.textContent=i.type==='password'?'Показать':'Скрыть'}
 if(i.name!=='password')continue
 const meter=document.createElement('span')
 meter.className='strength';meter.setAttribute('aria-live','polite');box.after(meter)
 const grade=()=>{
 const v=i.value,n=[/[a-zа-яё]/,/[A-ZА-ЯЁ]/,/\d/,/[^\p{L}\d]/u].filter(x=>x.test(v)).length
 const level=v.length<8||new Set(v).size<4?1:v.length>=12&&n>=3?3:2
 meter.hidden=!v||i.autocomplete!=='new-password'
 meter.dataset.level=level;meter.textContent=['',v.length<8?'Минимум 8 символов':'Слишком много повторов','Средняя сложность','Высокая сложность'][level]
 }
 i.addEventListener('input',grade);grade()
 new MutationObserver(grade).observe(i,{attributes:true,attributeFilter:['autocomplete']})
 }
 const code=form.elements.code
 if(code){
 const wrap=document.createElement('span')
 wrap.className='digits'
 code.before(wrap);wrap.append(code)
 for(let j=0;j<6;j++)wrap.insertAdjacentHTML('beforeend','<i aria-hidden="true"></i>')
 const paint=()=>{
 code.value=code.value.replace(/\D/g,'').slice(0,6)
 const pos=Math.min(code.selectionStart??code.value.length,5)
 wrap.querySelectorAll('i').forEach((el,k)=>{el.textContent=code.value[k]||'';el.classList.toggle('here',k===pos)})
 }
 for(const evt of ['input','focus','click','keyup'])code.addEventListener(evt,paint)
 code.onpaste=e=>{e.preventDefault();code.value=e.clipboardData.getData('text').replace(/\D/g,'').slice(0,6);code.dispatchEvent(new Event('input',{bubbles:true}))}
 }
 if(form.elements.confirm){
 const {password,confirm}=form.elements
 const validate=()=>confirm.setCustomValidity(confirm.value&&password.value!==confirm.value?'Пароли не совпадают':'')
 password.addEventListener('input',validate);confirm.addEventListener('input',validate)
 }
}
export function identity(profile,login){
 const box=document.createElement('div')
 box.className='identity'
 box.innerHTML='<span class="avatar"></span><div><strong></strong><small></small></div><a href="/sorento/account/?settings">Настройки</a>'
 const name=profile.name||login
 box.querySelector('.avatar').textContent=name.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase()
 box.querySelector('strong').textContent=profile.name||'Мой профиль'
 box.querySelector('small').textContent=profile.email||'Почта не указана'
 return box
}
export function settings(root,profile,login,api){
 const head=identity(profile,login)
 head.querySelector('a').remove()
 $('.back').href='/sorento/account/';$('.back').textContent='← В кабинет'
 $('main h1').textContent='Настройки профиля'
 root.innerHTML=`<div class="preferences">
 <div><form id="dataPrefs"><h3>Данные для заказа</h3>
 <label>Имя<input name="name" required minlength="2" maxlength="60" autocomplete="given-name"></label>
 <label>Телефон<input type="tel" name="phone" inputmode="numeric" required pattern="[78][0-9]{10}" maxlength="11" autocomplete="tel"></label>
 <button type="submit" class="wide">Сохранить данные</button></form>
 <form id="alertsPrefs"><h3>Письма о заказах</h3><p>Сообщим о принятии заказа и каждом изменении статуса. Коды подтверждения и восстановления приходят независимо от этой настройки.</p><button class="wide" type="submit"></button></form></div>
 <div><form id="mailPrefs"><h3>Смена почты</h3>
 <label>Новая почта<input type="email" name="email" required maxlength="254" autocomplete="email"></label>
 <label>Текущий пароль<input name="current" type="password" required autocomplete="current-password"></label>
 <div hidden><label>Код с новой почты<input name="code" disabled required inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code"></label><p role="status"></p><button type="button" class="quiet"></button></div>
 <button type="submit" class="wide">Получить код</button></form>
 <form id="passPrefs"><h3>Смена пароля</h3>
 <label>Текущий пароль<input name="current" type="password" required autocomplete="current-password"></label>
 <label>Новый пароль<input name="password" type="password" required minlength="8" maxlength="128" autocomplete="new-password"></label>
 <label>Повтори пароль<input name="confirm" type="password" required minlength="8" maxlength="128" autocomplete="new-password"></label>
 <button type="submit" class="wide">Изменить пароль</button></form></div></div>`
 root.prepend(head)
 const info=$('#dataPrefs'),mail=$('#mailPrefs'),pass=$('#passPrefs'),alerts=$('#alertsPrefs')
 info.elements.name.value=profile.name;info.elements.phone.value=profile.phone
 info.elements.phone.oninput=e=>e.target.value=e.target.value.replace(/\D/g,'').slice(0,11)
 fields(mail);fields(pass)
 const label=()=>alerts.querySelector('button').textContent=profile.alerts?'Отключить письма':'Включить письма'
 label()
 function bind(form,run){
 form.onsubmit=async e=>{
 e.preventDefault()
 const b=form.querySelector('[type=submit]')
 if(b.disabled)return
 b.disabled=true
 try{await run(Object.fromEntries(new FormData(form)),b)}catch(err){toast(err.message)}finally{b.disabled=false}
 }}
 const done=m=>{flash(m);location.reload()}
 bind(info,async d=>{await api('contact',d);done('Данные сохранены')})
 bind(alerts,async()=>{await api('alerts',{enabled:!profile.alerts});profile.alerts=!profile.alerts;label();toast(profile.alerts?'Письма включены':'Письма отключены')})
 bind(pass,async({current,password})=>{await api('change-pass',{current,password});done('Пароль изменён. Другие сеансы завершены.')})
 const f=mail.elements,again=mail.querySelector('.quiet')
 let challenge
 async function request(){
 again.disabled=true;f.email.readOnly=true
 try{
 const r=await api('change-email',{email:f.email.value,current:f.current.value})
 challenge=r.id;mail.querySelector('div').hidden=f.code.disabled=false
 mail.querySelector('p').textContent=r.local?'Тестовый код в .mail-preview.txt':'Код отправлен на новую почту. Он действует 10 минут.'
 mail.querySelector('.wide').textContent='Подтвердить почту'
 f.code.value='';f.code.focus();countdown(again)
 }catch(e){again.disabled=false;f.email.readOnly=!!challenge;throw e}
 }
 again.onclick=()=>request().catch(e=>toast(e.message))
 bind(mail,async d=>{if(!challenge)return request();await api('change-email',{...d,challenge});done('Почта изменена. Уведомления можно включить заново.')})
}
