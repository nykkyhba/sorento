import nodemailer from 'nodemailer'
import {randomInt,randomUUID} from 'node:crypto'
import {writeFileSync} from 'node:fs'
const smtp=process.env.SMTP_HOST?nodemailer.createTransport({
 connectionTimeout:10000,greetingTimeout:10000,socketTimeout:20000,host:process.env.SMTP_HOST,port:Number(process.env.SMTP_PORT||465),
 secure:Number(process.env.SMTP_PORT||465)===465,requireTLS:true,
 auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS}
}):null
export async function verifyMail(){
 if(!smtp)return {message:'Почта не настроена. Запусти сервер с параметрами SMTP.'}
 try{await smtp.verify();return {message:'Соединение установлено. Почтовый сервер принял данные входа.'}}
 catch{return {message:'Подключиться не удалось. Проверь сеть, адрес сервера и пароль приложения.'}}
}
const pending=new Map(), cooldown=new Map()
setInterval(()=>{
 for(const [id,p] of pending)if(p.exp<Date.now())pending.delete(id)
 for(const [id,t] of cooldown)if(t<Date.now())cooldown.delete(id)
},60000).unref()
export async function issue(email,login,reset=false){
 const key=(reset?'reset:':'register:')+email
 if(!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)||email.length>254)return {error:'Проверь адрес почты'}
 if(cooldown.get(key)>Date.now())return {error:'Запроси новый код через минуту'}
 const id=randomUUID(),code=String(randomInt(100000,1000000))
 cooldown.set(key,Date.now()+60000)
 if(smtp){
 const change=login.startsWith('change:')
 const title=change?'Подтверждение новой почты':reset?'Смена пароля':'Подтверждение регистрации'
 const html='<div style="background:#faf5ee;padding:30px;font:16px Arial;color:#281e19"><div style="background:white;padding:28px;border-radius:20px;max-width:440px;margin:auto"><b style="color:#c52a19;font-size:23px">Соренто</b><h2>'+title+'</h2><p>Введи этот код на сайте в течение 10 минут.</p><div style="font-size:30px;letter-spacing:5px;font-weight:bold;color:#c52a19">'+code+'</div><p>Никому не сообщай код. Если это не ты, просто проигнорируй письмо.</p></div></div>'
 try{await smtp.sendMail({html,from:process.env.SMTP_FROM||process.env.SMTP_USER,to:email,subject:change?'Соренто · новая почта':reset?'Соренто · восстановление пароля':'Соренто · подтверждение регистрации',text:(change?'Код смены почты ':reset?'Код для смены пароля ':'Код регистрации ')+code+'. Срок действия — 10 минут. Если вы не запрашивали код, проигнорируйте письмо.'})}
 catch{cooldown.delete(key);return {error:'Не удалось отправить письмо. Проверьте настройки SMTP.'}}
 }else{
 if(!['127.0.0.1','localhost','::1'].includes(process.env.HOST||'127.0.0.1')||process.env.NODE_ENV==='production')return {error:'Отправка писем ещё не настроена'}
 writeFileSync(process.env.PREVIEW_FILE||'.mail-preview.txt',code,{mode:0o600})
 }
 for(const [old,p] of pending)if(p.email===email&&p.login===login)pending.delete(old)
 pending.set(id,{email,login,code,exp:Date.now()+600000,attempts:5})
 return {id,local:!smtp}
}
export function verify(id,email,login,code){
 const p=pending.get(id)
 if(!p||p.exp<Date.now()||p.login!==login||p.email!==email)return false
 if(--p.attempts===0||code===p.code)pending.delete(id)
 return code===p.code
}

export async function orderMail(to,id,stage,total){
 if(!smtp)return
 const subject='Соренто · Заказ № '+id+' · '+stage
 const text='Заказ № '+id+' · '+stage+'. Сумма '+total+' ₽. Учебный заказ без списания денег и доставки. Отключить письма можно в настройках профиля.'
 await smtp.sendMail({from:process.env.SMTP_FROM||process.env.SMTP_USER,to,subject,text,html:'<div style="background:#fff7ef;padding:32px;font:16px Arial;color:#281e19"><b style="color:#c52a19">Соренто</b><h2>'+stage+'</h2><p>'+text+'</p></div>'})
}
