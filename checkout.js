import {config} from './config.js'
export const payments=['Наличными','Картой при получении','Онлайн (демо)']
export function slots(now=Date.now()){
 const local=new Date(now+3*3600000)
 local.setUTCHours(config.start,0,0,0)
 const times=[]
 for(let day=0;day<2;day++)for(let i=0;i<2*(config.end-config.start);i++){
  const t=local.getTime()+day*86400000+i*1800000
  if(t>=now+3*3600000+3600000)times.push(new Date(t).toISOString().slice(0,16).replace('T',' '))
 }
 return times
}
export function timeLabel(t){
 if(!t)return 'По готовности'
 const [date,time]=t.split(' ')
 return date.split('-').reverse().join('.')+' в '+time
}

export const suburbs=['Медведево','Семёновка','Знаменский','Большое Чигашево','Дорожный','Сенькино','Сидорово','Шоядур','Черепаново','Савино','Рузм','Большой Шаплак','Новый']
export function shipping(method,slot,zone,total){
 if(method!=='Курьер')return {minimum:0,missing:0}
 const day=new Date(slot.slice(0,10)+'T00:00:00Z').getUTCDay()
 const minimum=zone?config.suburb:(day>=1&&day<=4?config.weekday:config.weekend)
 return {minimum,missing:Math.max(0,minimum-total)}
}
