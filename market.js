import {pizzas,rub,portions,pathFor,isPizza,line} from './menu.js'
const $=s=>document.querySelector(s)
const node=(tag,cls,text='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;return e}
const btn=(text,cls,fn)=>{const b=node('button',cls,text);b.type='button';b.onclick=fn;return b}
function modal(label,cls){
 const d=node('dialog','market-dialog '+cls)
 d.setAttribute('aria-label',label)
 const close=btn('×','market-close',()=>d.close())
 close.setAttribute('aria-label','Закрыть')
 d.append(close);document.body.append(d)
 d.onclose=()=>{d.remove();document.documentElement.classList.remove('market-open')}
 d.onclick=e=>{if(e.target===d&&e.clientX!==0){
 const r=d.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()
 }}
 document.documentElement.classList.add('market-open')
 return d
}
const ingredients=[
 ['Сыр',/сыр|моцарел|пармезан|фетакс|креметте|дорблю|гауд/],
 ['Грибы',/гриб|шампиньон/],['Курица',/куриц|курин|цыпл/],['Ветчина',/ветчин/],
 ['Бекон',/бекон/],['Колбаски',/колбас|пепперони|салями/],['Креветки',/кревет/],
 ['Ананас',/ананас/],['Томаты',/томат|помидор/],['Лук',/лук/],
 ['Перец',/перец|перц|халапень/],['Маслины',/маслин/],['Майонез',/майонез/]]
let rules=new Map(),stats={},refresh
export function matches(id,selection=rules){
 const text=(pizzas[id][0]+' '+pizzas[id][2]).toLowerCase()
 return [...selection].every(([i,include])=>ingredients[i][1].test(text)===include)
}
export function rank(a,b){
 return $('#sort').value==='popular'?(stats[b]?.sold||0)-(stats[a]?.sold||0):+$('#sort').value*(pizzas[a][1]-pizzas[b][1])
}
function rating(id){
 const r=stats[id]
 return r?.votes?'★ '+(r.sum/r.votes).toFixed(1).replace('.',',')+' · '+r.votes+' '+(r.votes%10===1&&r.votes%100!==11?'оценка':[2,3,4].includes(r.votes%10)&&![12,13,14].includes(r.votes%100)?'оценки':'оценок'):''
}
export function setStats(data){
 stats=data||{}
 for(const card of document.querySelectorAll('article[data-id],.build[data-pizza]')){
 const text=rating(+(card.dataset.id??card.dataset.pizza))
 if(text)card.querySelector('h3,h1')?.after(node('span','market-rating',text))
 }
 if($('#sort')?.value==='popular')refresh?.()
}
export function catalogUI(filter,add){
 refresh=filter
 $('#sort').add(new Option('По популярности','popular'))
 const toggle=btn('Состав','by-food',open)
 $('#sort').before(toggle)
 const tags=node('div','picked')
 $('.filters').after(tags)
 function apply(next){
 rules=next;tags.replaceChildren()
 toggle.setAttribute('aria-pressed',!!rules.size)
 for(const [id,include] of rules){
 const label=(include?'Содержит · ':'Исключить · ')+ingredients[id][0]
 tags.append(btn(label+' ×','',()=>{rules.delete(id);apply(rules)}))
 }
 if(rules.size)tags.append(btn('Сбросить','reset-picks',()=>apply(new Map())))
 filter()
 }
 function open(){
 const d=modal('Фильтр по составу','food-filter'),draft=new Map(rules)
 d.append(node('h2','','Состав'),node('p','','Фильтр учитывает указанные ингредиенты. Если у тебя аллергия, уточни полный состав в пиццерии.'))
 const groups=[],actions=node('div','market-actions')
 const ok=btn('Применить','wide',()=>{d.close();apply(draft)})
 for(const [include,label] of [[true,'Хочу в составе'],[false,'Исключить']]){
 const g=node('div','picked');groups.push(g)
 ingredients.forEach(([name],i)=>g.append(btn(name,'',()=>{if(draft.get(i)===include)draft.delete(i);else draft.set(i,include);paint()})))
 d.append(node('h3','',label),g)
 }
 function paint(){
 groups.forEach((g,k)=>[...g.children].forEach((b,i)=>b.setAttribute('aria-pressed',draft.get(i)===(k===0))))
 }
 paint()
 actions.append(btn('Сбросить','soft',()=>{draft.clear();paint()}),ok);d.append(actions);d.showModal()
 }
 for(const card of document.querySelectorAll('article[data-id]')){
 const id=+card.dataset.id
 const quick=btn('Быстрый просмотр','peek',()=>preview(card,id,add))
 quick.setAttribute('aria-label','Быстрый просмотр · '+pizzas[id][0])
 card.querySelector('.row').after(quick)
 }
 return ()=>apply(new Map())
}
function preview(card,id,add){
 const [name,,desc,,,weight,,large]=pizzas[id]
 const d=modal(name,'quick-view'),image=card.querySelector('img').cloneNode(),side=node('div','peek-body')
 image.loading='eager';image.removeAttribute('id')
 const data={id,qty:1,size:30,dough:'Традиционное',option:0,add:[]}
 const info=node('small',''),buy=btn('В корзину','wide',()=>{
 if(add(line(data))){d.close();fly(card.querySelector('img'))}
 })
 function paint(){
 const r=line(data)
 link.href=pathFor(id)+'?'+new URLSearchParams(isPizza(id)?{size:data.size,thin:data.dough==='Тонкое'?1:0}:{option:data.option})
 info.textContent=(data.size===40?large:weight)||''
 buy.textContent='В корзину · '+rub(r.price)
 }
 side.append(node('h2','',name),info)
 if(rating(id))side.append(node('span','market-rating',rating(id)))
 side.append(node('p','',desc))
 function choose(key,label,options){
 const g=node('div','picked')
 options.forEach(([v,text],i)=>{
 const b=btn(text,'',()=>{data[key]=v;for(const x of g.children)x.setAttribute('aria-pressed',x===b);paint()})
 b.setAttribute('aria-pressed',!i);g.append(b)
 })
 side.append(node('strong','',label),g)
 }
 if(isPizza(id)){
 choose('size','Диаметр',[[30,'30 см'],[40,'40 см']])
 choose('dough','Тесто',[['Традиционное','Традиционное'],['Тонкое','Тонкое']])
 }else if(portions(id).length>1)choose('option','Вариант',portions(id).map(([v],i)=>[i,v]))
 const link=node('a','full-dish',isPizza(id)?'Выбрать дополнительные начинки →':'Подробнее о блюде →')
 link.href=pathFor(id)
 side.append(link,buy);d.append(image,side);paint();d.showModal()
}
export function cartBar(items){
 if(!$('#menu'))return
 let a=$('.mobile-order')
 if(!a){a=node('a','mobile-order');a.href='/sorento/cart/';document.body.append(a)}
 a.hidden=!items.length
 document.body.classList.toggle('has-order',!!items.length)
 a.replaceChildren(node('span','','Корзина · '+items.reduce((s,l)=>s+l.qty,0)),node('b','',rub(items.reduce((s,l)=>s+l.qty*l.price,0))+' →'))
}
export function fly(source){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||!source)return
 const cart=$('.mobile-order')?.offsetWidth?$('.mobile-order'):$('header a[href="/sorento/cart/"]')
 if(!cart)return
 const a=source.getBoundingClientRect(),b=cart.getBoundingClientRect()
 const image=source.cloneNode()
 image.className='flight';image.removeAttribute('id');image.alt=''
 image.style.left=a.left+a.width/2-36+'px';image.style.top=a.top+a.height/2-36+'px'
 document.body.append(image)
 const x=b.left+b.width/2-a.left-a.width/2,y=b.top+b.height/2-a.top-a.height/2
 const anim=image.animate([{transform:'scale(1)'},{transform:'translate('+x*.45+'px,'+(y*.45-55)+'px) scale(.9)'},{transform:'translate('+x+'px,'+y+'px) scale(.23)',opacity:.15}],{duration:480,easing:'ease-in-out'})
 anim.onfinish=()=>image.remove()
}
export function clearCart(container,clear){
 const b=btn('Очистить корзину','clear-cart',()=>{
 const d=modal('Очистить корзину?','erase')
 const row=node('div','market-actions')
 row.append(btn('Оставить','soft',()=>d.close()),btn('Очистить','wide',()=>{d.close();clear()}))
 d.append(node('h2','','Очистить корзину?'),node('p','','Все позиции будут удалены. Сохранённые рецепты останутся в профиле.'),row)
 d.showModal()
 })
 container.querySelector('.back').after(b)
}
