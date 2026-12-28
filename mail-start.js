import {createInterface} from 'node:readline/promises'
import {Writable} from 'node:stream'
import {createServer} from 'node:net'
import nodemailer from 'nodemailer'
import {stdin,stdout} from 'node:process'
import {readFileSync,existsSync} from 'node:fs'

async function start(){
 if(!stdin.isTTY||!stdout.isTTY)throw Error('Для настройки открой терминал на своём компьютере.')
 const port=Number(process.env.PORT||3200)
 const probe=createServer()
 await new Promise((resolve,reject)=>{
 probe.once('error',()=>reject(Error('Порт '+port+' занят. Сначала останови локальный сервер.')))
 probe.listen(port,'127.0.0.1',()=>probe.close(resolve))
 })
 let silent=false
 const output=new Writable({write(chunk,encoding,next){if(!silent)stdout.write(chunk);next()}})
 const input=createInterface({input:stdin,output,terminal:true,historySize:0})
 let user,pass
 try{
 const local=new URL('./.env.mail-address',import.meta.url)
 user=existsSync(local)?readFileSync(local,'utf8').trim():''
 if(!user)user=(await input.question('Адрес отправителя Mail.ru: ')).trim()
 if(!/^[^\s@<>]+@(mail\.ru|bk\.ru|inbox\.ru|list\.ru|internet\.ru|mail\.ua)$/i.test(user))throw Error('Введи полный адрес ящика Mail.ru.')
 stdout.write('Пароль приложения Mail.ru (Ctrl+V или правая кнопка мыши): ')
 silent=true
 const mask=()=>stdout.write('\r\x1b[2KПароль приложения Mail.ru: '+'*'.repeat(input.line.length))
 stdin.on('data',mask)
 try{pass=(await input.question('')).trim()}finally{stdin.off('data',mask)}
 stdout.write('\n')
 if(!pass)throw Error('Пароль не указан.')
 }finally{input.close()}
 const host='smtp.mail.ru'
 const smtp=nodemailer.createTransport({host,port:465,secure:true,auth:{user,pass},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:20000})
 try{await smtp.verify()}catch(e){
 throw Error(e.code==='EAUTH'?'Mail.ru отклонил вход. Проверь адрес и пароль для внешнего приложения.':'Не удалось подключиться к серверу Mail.ru. Проверь интернет и доступность порта 465.')
 }finally{smtp.close()}
 console.log('Вход в Mail.ru подтверждён. Проверочные письма не отправлялись.')
 Object.assign(process.env,{SMTP_HOST:host,SMTP_PORT:'465',SMTP_USER:user,SMTP_FROM:user,SMTP_PASS:pass,HOST:'127.0.0.1'})
 await import('./server.js')
}
start().catch(e=>{console.error(e.message);process.exitCode=1})
