import {toppings} from './toppings.js'
import {pizzas,picture,pathFor,active,stages,line,rub,extras} from './menu.js'
import {timeLabel} from './checkout.js'
import {config} from './config.js'
import {toast} from './features.js'
const $=s=>document.querySelector(s)
function el(tag,text='',cls=''){
 const e=document.createElement(tag);e.className=cls;e.textContent=text;return e
}
function button(text,run){
 const b=el('button',text,'chip-action');b.type='button'
 b.onclick=async()=>{b.disabled=true;try{await run(b)}catch(e){toast(e.message)}finally{b.disabled=false}}
 return b
}
function link(text,url){const a=el('a',text);a.href=url;return a}
function popup(title){
 const d=el('dialog','','club-dialog'),top=el('div','','club-row')
 top.append(el('h3',title),button('Закрыть',()=>d.close()));d.append(top)
 document.body.append(d);d.onclose=()=>d.remove();d.showModal();return d
}
const encode=r=>'/sorento/builder/?'+new URLSearchParams({size:r.size,thin:r.dough==='Тонкое'?1:0,add:r.add.join(',')})
async function share(url){
 const value=new URL(url,location.origin).href
 if(navigator.share)try{await navigator.share({title:'Моя пицца в Соренто',url:value});return}catch(e){if(e.name==='AbortError')return}
 try{await navigator.clipboard.writeText(value);toast('Ссылка на рецепт скопирована')}
 catch{const d=popup('Ссылка на рецепт'),i=el('input');i.readOnly=true;i.value=value;d.append(i);i.select()}
}
export function builderTools(form,get,api,draw,original){
 const check=[...form.querySelectorAll('[name=add]')]
 if(!check.length)return
 const params=new URLSearchParams(location.search)
 if(get().id===8&&!original&&params.has('add')){
 form.elements.size.value=params.get('size')==='40'?'40':'30'
 form.elements.dough.value=params.get('thin')==='1'?'Тонкое':'Традиционное'
 const adds=params.get('add').split(',')
 check.forEach(i=>i.checked=adds.includes(i.value))
 }
 let skipped=false
 for(const i of check)if(config.off?.includes(+i.value)){
 skipped||=i.checked;i.checked=false;i.disabled=true
 i.closest('label').querySelector('small').textContent='Закончился'
 }
 if(skipped)form.prepend(el('p','Недоступные начинки убраны. Проверь состав и цену.','club-note'))
 if(get().id!==8)return
 const bar=el('div','','club-row')
 bar.append(button('Сохранить рецепт',async()=>{
 const r=get()
 if(!(await api('me',{})).profile){
 const d=popup('Сохрани пиццу в профиле')
 const a=link('Войти в новой вкладке','/sorento/account/');a.target='_blank';a.rel='noopener'
 d.append(el('p','После входа вернись к этой вкладке и нажми «Сохранить рецепт» ещё раз.'),a);return
 }
 const d=popup('Новый рецепт'),f=el('form'),i=el('input'),msg=el('p'),save=el('button','Сохранить','wide')
 i.placeholder='Например, «Пятничная»';i.maxLength=40;i.required=true;i.setAttribute('aria-label','Название рецепта')
 f.append(el('p',r.title),i,msg,save);d.append(f);i.focus()
 f.onsubmit=async e=>{e.preventDefault();save.disabled=true
 try{await api('recipes',{name:i.value,recipe:r});d.close();toast('Рецепт сохранён в профиле')}catch(err){msg.textContent=err.message}finally{save.disabled=false}}
 }),button('Поделиться',()=>share(encode(get()))))
 form.append(bar)
}
export async function profileTools(api){
 const box=el('details','','cookbook'),title=el('summary','Мои рецепты'),list=el('div')
 box.append(title,list);$('#personal').after(box)
 function paint(rows){
 title.textContent='Мои рецепты · '+rows.length;list.replaceChildren()
 if(!rows.length)list.append(el('p','Сохрани сочетание теста и начинок, чтобы собрать его снова.'),link('Открыть конструктор','/sorento/builder/'))
 for(const row of rows){
 const r=JSON.parse(row.recipe),card=el('div','','club-entry'),actions=el('div','','club-row')
 const off=r.add.filter(i=>config.off?.includes(i))
 const mini=el('div','','mini recipe-image'+(r.dough==='Тонкое'?' thin':'')),layer=el('div','','mini-layer')
 mini.append(el('div','','pizza p'+picture(8)),layer);card.append(mini);toppings(layer,r.add)
 card.append(el('strong',row.name),el('p',r.title))
 if(off.length)card.append(el('p','Сейчас недоступны: '+off.map(i=>extras[i][0]).join(', ')))
 if(active(8))actions.append(link(off.length?'Изменить рецепт':'Собрать · '+rub(line(r).price),encode(r)),button('Поделиться',()=>share(encode(r))))
 actions.append(button('Удалить',()=>{
 const d=popup('Удалить рецепт?');d.append(el('p',row.name),button('Удалить навсегда',async()=>{paint(await api('recipes',{remove:row.id}));d.close()}))
 }))
 card.append(actions);list.append(card)
 }
 }
 try{paint(await api('recipes',{}))}catch(e){list.textContent=e.message}
}
function suggestions(ids,title){
 const box=el('div','','club-suggest'),grid=el('div','','suggest')
 for(const id of ids.filter(active).slice(0,3)){
 const a=link('',pathFor(id));a.append(el('div','','pizza p'+picture(id)),pizzas[id][0],el('small',rub(pizzas[id][1])));grid.append(a)
 }
 if(grid.children.length)box.append(el('h3',title),grid)
 return box
}
export function extrasUI(profile,rows,render){
 window.picks=profile?.picks||[]
 if($('#basket')&&window.picks.length)render()
 if($('.lost'))$('.lost').after(suggestions([0,5,37,41,27],'Попробуй из меню'))
 if(!$('.showcase'))return
 if(window.picks.length)$('#menu').after(suggestions(window.picks,'Ты уже заказывал'))
 const box=el('div','','club-reviews')
 $('main').append(box)
 if(!rows?.length)return
 box.append(el('h2','Отзывы покупателей'))
 const grid=el('div','','quotes');box.append(grid)
 for(const r of rows){
 const q=el('div','','club-entry');q.append(el('b','★'.repeat(r.stars)+'  '+r.stars+'/5'),el('p',r.body));grid.append(q)
 }
}
const stamp=t=>new Date(t.replace(' ','T')+'Z').toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Moscow'})
export function orderTools(body,r,api){
 if(!r.events)return
 const history=el('div','','club-log')
 for(const a of r.events)history.append(el('span',stages[a.stage]+' · '+stamp(a.at)))
 body.append(history)
 if($('#dashboard')){
 body.append(button('Печать для кухни',()=>{
 const paper=el('div','','kitchen-print')
 paper.append(el('h2','Соренто · № '+r.id),el('h3',r.method+' · '+r.slot))
 for(const l of r.lines)paper.append(el('p',l.qty+' × '+l.title))
 document.body.append(paper);window.print();paper.remove()
 }));return
 }
 if(r.stage!==3||!$('#account'))return
 if(r.review){body.append(el('p','★'.repeat(r.review.stars)+' · '+['На проверке','Опубликован','Скрыт'][r.review.state]+' · '+r.review.body));return}
 body.append(button('Оставить отзыв',()=>{
 const d=popup('Заказ № '+r.id),stars=el('div','','rating'),note=el('textarea'),msg=el('p','Текст будет виден на сайте после проверки. Не указывай личные данные.')
 const ratings={},dishes=el('div','','dish-votes')
 let score=0
 for(const id of new Set((r.recipe||[]).map(l=>l.id))){
 if(!active(id))continue
 if(!dishes.children.length)dishes.append(el('small','Оценки блюд · по желанию'))
 const row=el('div','','rating'),name=pizzas[id][0]
 dishes.append(el('strong',name),row)
 for(let n=1;n<=5;n++){
 const b=button('★',()=>{
 if(ratings[id]===n)delete ratings[id];else ratings[id]=n
 ;[...row.children].forEach((x,j)=>x.setAttribute('aria-pressed',j<ratings[id]))
 })
 b.setAttribute('aria-label',name+' · '+n);row.append(b)
 }
 }
 for(let i=1;i<=5;i++){
 const b=button('★',()=>{score=i;[...stars.children].forEach((x,j)=>x.setAttribute('aria-pressed',j<i))})
 b.setAttribute('aria-label','Оценка '+i);stars.append(b)
 }
 note.maxLength=500;note.placeholder='Как всё прошло?';note.setAttribute('aria-label','Текст отзыва')
 d.append(el("strong","Заказ в целом"),stars,note,dishes,msg,button('Отправить отзыв',async()=>{
 try{await api('review',{id:r.id,stars:score,ratings,body:note.value});d.close();location.reload()}catch(e){msg.textContent=e.message}
 }))
 }))
}
export async function moderate(api){
 const panel=$('#workspace'),list=el('div')
 panel.replaceChildren(list)
 function paint(rows){
 list.replaceChildren(el('p',rows.length?'После публикации отзыв появится на главной без имени и номера заказа.':'Здесь появятся отзывы о завершённых заказах.'))
 for(const r of rows){
 const card=el('div','','club-entry'),bar=el('div','','club-row')
 for(const [id,n] of Object.entries(JSON.parse(r.ratings||'{}')))card.append(el('p',(pizzas[id]?.[0]||'Блюдо')+' · '+n+'/5'))
 card.append(el('strong','№ '+r.order_id+' · '+'★'.repeat(r.stars)+' · '+['На проверке','Опубликован','Скрыт'][r.state]),el('p',r.body))
 for(const state of [1,2])if(r.state!==state)bar.append(button(state===1?'Опубликовать':'Скрыть',async()=>paint(await api('moderate',{id:r.order_id,state}))))
 card.append(bar);list.append(card)
 }
 }
 paint(await api('moderate',{}))
}
import {timer} from './staff.js'
export function board(rows,redraw){
 const history=$('#history')
 if(!$('#club-switch')){
 const bar=el('div','','club-row');bar.id='club-switch'
 for(const mode of ['Список','Доска'])bar.append(button(mode,()=>{sessionStorage.orderView=mode;redraw()}))
 history.before(bar)
 }
 const on=sessionStorage.orderView==='Доска'
 for(const b of $('#club-switch').children)b.setAttribute('aria-pressed',(b.textContent==='Доска')===on)
 history.hidden=on
 if($('#historyPager'))$('#historyPager').hidden=on
 $('#lanes')?.remove()
 if(!on)return
 const lanes=el('div');lanes.id='lanes';history.after(lanes)
 for(let stage=0;stage<3;stage++){
 const col=el('div'),orders=rows.filter(r=>r.stage===stage)
 col.ondragover=e=>{
 if(+lanes.dataset.from+1===stage){e.preventDefault();col.classList.add('landing')}
 }
 col.ondragleave=e=>{if(!col.contains(e.relatedTarget))col.classList.remove('landing')}
 col.ondrop=e=>{
 e.preventDefault();col.classList.remove('landing')
 if(+lanes.dataset.from+1!==stage)return
 const select=history.querySelector('[data-order="'+Number(lanes.dataset.order)+'"]')?.closest('.ticket')?.querySelector('select')
 if(select&&!select.disabled){select.selectedIndex=stage;select.onchange()}
 }
 col.append(el('strong',stages[stage]+' · '+orders.length))
 if(!orders.length)col.append(el('p','Заказов пока нет'))
 for(const r of orders){
 const item=el('div','','club-entry')
 item.draggable=stage<2
 item.ondragstart=e=>{
 lanes.dataset.order=r.id;lanes.dataset.from=stage
 e.dataTransfer.setData('text/plain',String(r.id))
 e.dataTransfer.effectAllowed='move'
 }
 item.ondragend=()=>{delete lanes.dataset.from;lanes.querySelector('.landing')?.classList.remove('landing')}
 item.append(timer(r))
 item.append(el('strong','№ '+r.id+' · '+rub(r.total)),el('p',r.method+' · '+timeLabel(r.slot)))
 for(const l of r.lines)item.append(el('p',l.qty+' × '+l.title))
 const ticket=history.querySelector('[data-order="'+r.id+'"]').closest('.ticket')
 item.append(button('Подробнее',()=>{sessionStorage.orderView='Список';history.dataset.page=1+Math.floor(rows.indexOf(r)/12);redraw()
 const d=history.querySelector('[data-order="'+r.id+'"]');d.open=true;d.scrollIntoView({block:'center'})}),
 button(['Начать готовить','Готов','Завершить'][stage],async b=>{
 const select=ticket.querySelector('select');if(select.disabled)return
 select.selectedIndex=stage+1;await select.onchange()
 }))
 col.append(item)
 }
 lanes.append(col)
 }

 const done=rows.filter(r=>r.stage>=3).length
 if(done)lanes.append(el('small','Завершённые и отменённые заказы доступны в списке · '+done))
}
export function backupTool(confirm){
 const b=button('Копия базы',async()=>{
 if(!await confirm('Скачать копию базы?','Файл содержит данные покупателей и заказов. Храни его в закрытой папке и не добавляй в GitHub.','Скачать'))return
 const r=await fetch('/api/backup',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})
 if(!r.ok)return toast('Не удалось получить копию базы')
 const url=URL.createObjectURL(await r.blob()),a=link('',url)
 a.download='sorento-'+Date.now()+'.sqlite';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
 })
 b.id='copyDB';$('#leave').before(b)
}
export function previewDish(form){
 if($('#previewDish'))return
 const b=button('Предпросмотр',()=>{
 const d=popup('Карточка блюда'),f=form.elements
 const img=form.querySelector('.sample .pizza').cloneNode(true)
 img.classList.add('dish-look')
 d.append(img,el('h3',f.name.value||'Название блюда'),el('small',f.weight.value),el('p',f.description.value),el('strong',f.price.value?rub(+f.price.value)+(f.big.disabled||!f.big.value?'':' · 40 см за '+rub(+f.big.value)):'Укажи цену в редакторе'))
 })
 b.id='previewDish';form.querySelector('.wide').before(b)
}
