import {config,keyFor,labelFor,hours} from './config.js'
import {active,picture,pizzas,extras,rub,category,isPizza,pathFor,portions} from './menu.js'
const icon=d=>`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`
const brand=`<a href="/" class="brand"><svg viewBox="0 0 52 52" width="46" aria-hidden="true"><g transform="rotate(-18 26 26)" fill="currentColor"><path d="M3 11Q26 -3 49 11L46 17Q26 6 6 17ZM7 20Q26 10 45 20L26 51Z"/><g fill="white"><circle cx="19" cy="23" r="4"/><circle cx="33" cy="23" r="3"/><circle cx="26" cy="34" r="3"/></g></g></svg>Соренто</a>`
const cart=icon('M4 8h16l1 13H3L4 8ZM8 10V6a4 4 0 0 1 8 0v4')
const imagePath=(i,width=420)=>pizzas[i][12]?'/photo/'+pizzas[i][12]:'/media/'+picture(i)+'-'+width+'.webp'
const thumb=(i,small=false,lazy=false)=>`<img class="pizza preview ${isPizza(i)?'round':''}" src="${imagePath(i,small?112:420)}" width="${small?112:420}" height="${small?112:420}" alt="${small?'':pizzas[i][0]}" ${lazy?'loading="lazy" decoding="async"':'fetchpriority="high"'}>`
const pizza=i=>`<div role="img" aria-label="${pizzas[i][0]}" class="pizza p${picture(i)}"></div>`
const descriptions={
 '/':'Меню «Соренто» в Йошкар-Оле. Выбирай пиццу, пасту, салаты и обеды или составь свой рецепт в конструкторе.',
 '/terms':'Как оформить и отменить учебный заказ, использовать бонусы и отслеживать получение в личном кабинете «Соренто».',
 '/privacy':'Как учебная версия «Соренто» хранит информацию о заказах, профиле, избранном и адресах доставки.',
 '/builder':'Собери свою пиццу в «Соренто». Выбери диаметр, тесто и начинки, посмотри состав и стоимость до оформления.',
 '/about':'О пиццерии «Соренто» в Йошкар-Оле, её кухне и меню.',
 '/contacts':'Пиццерия «Соренто» в Йошкар-Оле, Кирова, 6. Адрес на карте, часы приёма заказов и телефон.',
 '/delivery':'Условия доставки и самовывоза «Соренто» в Йошкар-Оле. Как выбрать способ получения и проверить статус заказа.'
}
const origin=new URL(process.env.SITE_URL||'http://127.0.0.1:'+(process.env.PORT||3200)).origin
function metadata(path,title,id){
 const service=['/admin','/account','/cart','/checkout','/status','/404'].includes(path)
 const dish=pizzas[id]
 let description=descriptions[path]||title+' · Соренто, Йошкар-Ола.'
 if(dish&&id!==8){
 const [name,price,details,,,weight]=dish
 description=[title,isPizza(id)?'30 или 40 см':weight,(isPizza(id)?'от ':'')+price+' ₽','Соренто, Йошкар-Ола',details].filter(Boolean).join(' · ')
 if(description.length>160)description=description.slice(0,156).replace(/\s+\S*$/,'')+'…'
 }
 const url=origin+path
 const image=origin+(dish?imagePath(id):'/media/wide.webp')
 const schema=dish?{'@type':'MenuItem',url,image,name:dish[0],description:dish[2]||description,offers:{'@type':'Offer',price:dish[1],priceCurrency:'RUB'}}:
 path==='/'?{'@type':'Menu',url,name:title,description,image,hasMenuItem:pizzas.flatMap(([name],i)=>active(i)?[{'@type':'MenuItem',name,url:origin+pathFor(i)}]:[])}:
 service?null:{'@type':path==='/contacts'?'ContactPage':path==='/about'?'AboutPage':'WebPage',name:title,url,description}
 const json=schema?JSON.stringify({'@context':'https://schema.org',...schema}).replaceAll('<','\\u003c'):''
 return '<meta name="description" content="'+description.replaceAll('&','&amp;').replaceAll('"','&quot;')+'">'+
 (service?'<meta name="robots" content="noindex, nofollow">':`<link rel="canonical" href="${url}"><meta property="og:type" content="website"><meta property="og:locale" content="ru_RU"><meta property="og:site_name" content="Соренто"><meta property="og:title" content="${title} | Соренто"><meta property="og:description" content="${description.replaceAll('"','&quot;')}"><meta property="og:url" content="${url}"><meta property="og:image" content="${image}"><meta name="twitter:card" content="summary_large_image">`)+
 (json?'<script type="application/ld+json">'+json+'</script>':'')
}
export function renderPages(){
const promos=[
 [50,'Три пиццы<br>по 40 см','Для компании',[14,17,21],'forest'],
 [5,'Любимая<br>«Маргарита»','Итальянская классика',[5],'rose'],
 [51,'Пять пицц<br>по 30 см','Большая компания',[14,0,23,21,17],'plum']
].filter(([id])=>active(id))
const home=`<section class="showcase" aria-label="Предложения пиццерии" aria-roledescription="Карусель"><div class="hero frame"><div class="tag">Пиццерия в Йошкар-Оле</div><h1>Пицца по твоим<br>правилам</h1><p>Выбери тесто, размер и любимую начинку</p><a class="btn light" href="/builder">Собрать пиццу ${icon('M4 12h16m-7-7 7 7-7 7')}</a></div>
${promos.map(([id,title,tag,ids,color])=>`<div class="frame offer ${color}" hidden>
<div class="tag">${tag}</div><h2>${title}</h2><p>${id===5?'От ':''}${rub(pizzas[id][1])}</p>
<a class="btn light" href="${pathFor(id)}">${id===5?'Выбрать размер':'Открыть набор'} ${icon('M4 12h16m-7-7 7 7-7 7')}</a>
<div class="arrange" aria-hidden="true">${ids.map(n=>`<img width="420" height="420" alt="" loading="lazy" src="${imagePath(n)}">`).join('')}</div></div>`).join('')}
${promos.length?`<div class="slide-controls"><button data-move="-1" aria-label="Предыдущий слайд">${icon('M15 5l-7 7 7 7')}</button>
${['Конструктор',...promos.map(([id])=>pizzas[id][0])].map((name,i)=>`<button data-index="${i}" aria-label="${name}" aria-current="${!i}"></button>`).join('')}
<button data-move="1" aria-label="Следующий слайд">${icon('M9 5l7 7-7 7')}</button></div>`:''}</section>
${config.banners.filter(b=>b.visible).map(b=>`<div class="deal"><div><h3>${b.title}</h3><span>${b.text}</span></div>${b.code?'<button data-deal="'+b.code+'">Код '+b.code+'</button>':''}</div>`).join('')}
<section id="menu"><div class="row"><h2>Меню</h2><label class="search">${icon('M17 17l5 5M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0')}<input type="search" placeholder="Поиск по меню" aria-label="Поиск по меню"></label></div>
<div class="sections" aria-label="Разделы меню">${[0,37,27,31,44,41,53,...config.categories.slice(6).map((_,i)=>pizzas.findIndex((p,j)=>active(j)&&p[3]===keyFor(i+6))).filter(j=>j>=0)].map(id=>`<button data-section aria-label="${labelFor(category(id))}" aria-pressed="${id===0}">${thumb(id,true,true)}${labelFor(category(id))}</button>`).join('')}</div>
<div class="filters">${['Все пиццы','Мясные','Без мяса','С морепродуктами','Острые'].map((x,i)=>`<button data-cat aria-pressed="${!i}">${x}</button>`).join('')}<select id="sort" aria-label="Сортировка"><option value="0">По умолчанию</option><option value="1">Сначала дешевле</option><option value="-1">Сначала дороже</option></select></div>
<div class="grid">${pizzas.map(([name,price,desc,cat,slug,weight],i)=>i===8||!active(i)?'':`<article data-id="${i}" ${isPizza(i)?'':'hidden'}><a href="${pathFor(i)}">${thumb(i,false,true)}<h3>${name}</h3><small>${isPizza(i)?'30 / 40 см':weight||labelFor(category(i))}</small><p>${desc}</p></a><div class="row"><b>${isPizza(i)?'от ':''}${rub(price)}</b><a class="btn" href="${pathFor(i)}" aria-label="Выбрать ${name}">Выбрать</a></div></article>`).join('')}</div>
<p id="empty" hidden>Ничего не нашли. <a href="/#menu">Сбросить фильтры</a></p></section>`
function builder(i){
 const [name,,desc]=pizzas[i]
 return `<div class="build" data-pizza="${i}"><div class="board"><div id="pie">${pizzas[i][12]?pizza(i):thumb(i)}<div id="layers" aria-hidden="true"></div></div></div>
 <form id="recipe"><h1>${i===8?'Собери пиццу':name}</h1><p>${desc}</p>
 <fieldset><legend>Диаметр <small id="weight"></small></legend><div class="toggle"><label><input type="radio" name="size" value="30" checked>30 см</label><label><input type="radio" name="size" value="40">40 см · +${pizzas[i][6]?pizzas[i][6]-pizzas[i][1]:290} ₽</label></div></fieldset>
 <fieldset><legend>Тесто</legend><div class="toggle"><label><input type="radio" name="dough" value="Традиционное" checked>Традиционное</label><label><input type="radio" name="dough" value="Тонкое">Тонкое</label></div></fieldset>
 <fieldset><legend>Добавки</legend><div class="extras">${extras.map(([x,v],k)=>`<label><input type="checkbox" name="add" value="${k}"><i class="ingredient t${k}"></i><span>${x}<small>+${v} ₽</small></span></label>`).join('')}</div></fieldset>
 <button class="wide">В корзину <span id="price" aria-live="polite"></span></button></form></div>`
}
function dish(i){
 const [name,price,desc,,slug,weight]=pizzas[i]
 const options=portions(i)
 const label=i===30?'Соус':category(i)==='Закуски'?'Добавить соус':category(i)==='Напитки'?'Объём':[45,46].includes(i)?'Салат к обеду':'Порция'
 return `<div class="build dish" data-pizza="${i}"><div class="plate">${pizzas[i][12]?pizza(i):thumb(i)}</div><form id="recipe">
 <a href="/?section=${encodeURIComponent(labelFor(category(i)))}#menu">${labelFor(category(i))}</a>
 <h1>${name}</h1><p>${desc}</p>${weight&&label.includes('соус')?weight:''}
 <fieldset><legend>${label}</legend><div class="choices">${options.map(([text,cost],n)=>`<label><input type="radio" name="option" value="${n}" ${n?'':'checked'}>${text}${cost?' · +'+rub(cost):''}</label>`).join('')}</div></fieldset>
 <button class="wide">В корзину <span id="price" aria-live="polite"></span></button></form></div>`
}
function legal(title,paragraphs){
 return `<section class="legal-page"><a class="back" href="/#menu">← К меню</a><h1>${title}</h1>${paragraphs.map((p,i)=>'<h3>'+(title.startsWith('Политика')?['Какие данные сохраняются','Кто видит заказ','Хранение данных','Демонстрационный режим']:['Вход и регистрация','Оформление заказа','Файлы cookie','Условия использования'])[i]+'</h3><p>'+p+'</p>').join('')}</section>`
}
const pagesData={
 '/about':['О нас','<div class="copy"><h3>Соренто в Йошкар-Оле</h3><p>В «Соренто» готовят пиццу по итальянским и американским рецептам, адаптированным под местные вкусы. Поваров обучают по технологии бренд-шефа.</p><h3>В пиццерии и дома</h3><p>Заходи с друзьями или семьёй на второй этаж ТРК «Эссен». В меню есть пиццы на компанию, паста, салаты и обеды. Для заказа домой или в офис можно позвонить оператору.</p><a class="btn" href="/contacts">Как нас найти →</a></div>'],
 '/privacy':['Политика конфиденциальности',legal('Политика конфиденциальности',[
 'При регистрации сайт сохраняет логин, электронную почту и защищённый хеш пароля. Имя, телефон, адрес доставки, состав заказа, время получения и выбранный способ оплаты используются для оформления и отображения заказа. Платёжные реквизиты сайт не запрашивает.',
 'Имя и телефон для автозаполнения, избранное, сохранённые адреса, история операций и бонусный баланс привязаны к аккаунту. Удалить адрес или блюдо из избранного можно в личном кабинете. Удаление адреса не меняет оформленные заказы.',
 'Данные заказа доступны в личном кабинете заказчика и в панели администратора. По коду можно проверить состав, сумму и статус без просмотра контактных данных. Не сообщайте этот код посторонним.',
 'Личные рецепты хранятся в профиле. Ссылка на пиццу содержит только параметры сборки. После проверки сотрудником оценка и текст отзыва могут появиться на главной странице без имени и номера заказа.',
 'Корзина хранится в браузере. Для входа используется файл cookie со сроком действия до суток. Выход завершает сеанс, но не удаляет историю заказов. Данные аккаунта и заказов остаются в локальной базе до удаления администратором.',
 'Учебный сайт не отправляет ваши заказы пиццерии и платёжным сервисам. Для проверки используйте вымышленные данные.'
 ])],
 '/terms':['Пользовательское соглашение',legal('Пользовательское соглашение',[
 'На сайте «Соренто» можно посмотреть меню, собрать пиццу и оформить демонстрационный заказ. Для просмотра меню регистрация не требуется. Чтобы оформить заказ и следить за его статусом в личном кабинете, подтвердите почту при регистрации и войдите в аккаунт.',
 'После завершения заказа начисляется '+config.earn+'% итоговой суммы с округлением вниз. Один бонус равен одному рублю. Бонусами можно оплатить до '+config.spend+'% суммы после скидки. При отмене заказа списанные бонусы возвращаются.',
 'При оформлении выберите самовывоз или доставку, укажите имя, телефон, время и способ оплаты. Для курьера также понадобится адрес. Перед подтверждением проверьте состав блюд, количество и итоговую стоимость.',
 'Сайт использует файлы cookie для авторизации и локальное хранилище для корзины. При блокировке этих функций в браузере вход и сохранение заказа могут быть недоступны.',
 'Цены и изображения приведены для ознакомления. Оформление на этом сайте не влечёт оплаты, приготовления или доставки блюд. Не используйте чужие контактные данные. Для реального заказа обратитесь в пиццерию по телефону.'
 ])],
 '/contacts':['Контакты','<div class="copy"><h3>Пиццерия «Соренто» в Йошкар-Оле</h3><p>Заказы по телефону ежедневно с '+hours()+' по местному времени. Звонок бесплатный.</p><a class="btn" href="tel:88043339393">8-804-333-93-93</a><p>Йошкар-Ола, ул. Кирова, 6, ТРК «Эссен», 2 этаж.</p><p><a href="https://yandex.ru/maps/?text=Йошкар-Ола%20Кирова%206%20Эссен">Показать на карте ↗</a></p><p>Отдел рекламы · <a href="mailto:market@gkvn.ru">market@gkvn.ru</a></p><a href="/delivery">Условия доставки →</a></div>'],
 '/account':['Личный кабинет','<div id="account"></div>'],
 '/checkout':['Оформление заказа','<div id="checkout"></div>'],
 '/':['Пицца в Йошкар-Оле — меню и конструктор',home],
 '/cart':['Корзина','<div id="basket"></div>'],
 '/status':['Статус заказа','<form id="status"><label>Код из 16 символов<input name="code" maxlength="16" required></label><button>Проверить</button></form>'],
 '/admin':['Управление пиццерией','<div id="dashboard"></div>'],
 '/delivery':['Доставка и самовывоз',`<div class="copy"><h3>Йошкар-Ола</h3><p>Доставка — ${rub(config.fee)}. Минимум в городе от ${rub(config.weekday)} с понедельника по четверг и от ${rub(config.weekend)} с пятницы по воскресенье. Для пригородов действуют отдельные условия.</p><a href="/contacts">Контакты пиццерии →</a><h3>Как работает учебный заказ?</h3><p>Выбери курьера или самовывоз. Минимум для курьера зависит от дня получения. В обслуживаемых пригородах — от ${rub(config.suburb)}. Считаем стоимость блюд после промокода, до списания бонусов. Самовывоз без минимальной суммы. Заказ можно отменить в кабинете до начала приготовления. Демоверсия не принимает оплату и не передаёт заказы в ресторан. Сохрани код, чтобы следить за статусом.</p><a class="btn" href="/#menu">К меню</a></div>`]}
pizzas.forEach(([name],i)=>active(i)&&(pagesData[pathFor(i)]=[i===8?'Конструктор пиццы':(isPizza(i)?'Пицца ':'')+name,isPizza(i)?builder(i):dish(i),i]))
pagesData['/404']=['Страница не найдена','<section class="lost"><div aria-hidden="true">4<div class="pizza p0"></div>4</div><h1>Страница не найдена</h1><p>Проверь адрес или выбери другое блюдо в меню.</p><a class="btn" href="/#menu">Открыть меню →</a></section>']
const pages={}
for(const [path,[title,body,id]] of Object.entries(pagesData))pages[path]=`<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} | Соренто${id!=null?' в Йошкар-Оле':''}</title>${metadata(path,title,id)}<link rel="icon" href="/icon.svg">${path==="/" ? '<link rel="preload" href="/media/compact.webp" media="(max-width:720px)" as="image" fetchpriority="high"><link rel="preload" href="/media/wide.webp" media="(width > 720px)" as="image" fetchpriority="high">' : ""}${path==='/checkout'?'<link rel="stylesheet" href="/leaflet.css">':''}<link rel="preload" href="/style.css" as="style"><link rel="stylesheet" href="/style.css">${pizzas.some(p=>p[12])?'<link rel="stylesheet" href="/photos.css">':''}<link rel="modulepreload" href="/toppings.js"><link rel="modulepreload" href="/customer.js"><link rel="modulepreload" href="/checkout.js"><link rel="modulepreload" href="/club.js"><link rel="modulepreload" href="/features.js"><link rel="modulepreload" href="/menu.js"><link rel="modulepreload" href="/config.js"><script type="module" src="/app.js"></script></head><body>
<header>${brand}<nav><a href="/#menu">Меню</a><a href="/builder">Конструктор</a><a href="/delivery">Доставка</a></nav><a class="profile" href="/account" aria-label="Личный кабинет">${icon('M20 21v-2a8 7 0 0 0-16 0v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0')}<span>Войти</span></a><a class="btn" href="/cart">${cart} Корзина <span id="count">0</span></a><button id="burger" aria-expanded="false" aria-label="Навигация">${icon('M3 5h18M3 12h18M3 19h18')}</button></header>
<main>${['/','/privacy','/terms','/404'].includes(path)?'':'<a class="back" href="/#menu">← К меню</a>'}${!['/','/privacy','/terms','/admin','/404'].includes(path)&&!body.includes('<h1')?'<h1>'+title+'</h1>':''}${body}<output role="status"></output></main>
<footer>
 <div class="foot-top">
  <div>${brand}<p>Пиццерия в Йошкар-Оле</p><div class="foot-info"><a href="/about">О нас</a><a href="/contacts">Контакты</a></div></div>
  <div class="foot-links"><b>Пицца</b><a href="/#menu">Меню</a><a href="/builder">Собрать пиццу</a></div>
  <div class="foot-links"><b>Заказ</b><a href="/delivery">Доставка и самовывоз</a><a href="/status">Проверить заказ по коду</a><a href="/account">Личный кабинет</a></div>
  <div class="foot-contact"><a href="tel:88043339393">8-804-333-93-93</a><p>Ежедневно с ${hours()}</p><a href="https://www.youtube.com/channel/UC1VN22VnMi8u84X6-2CQ1TA">YouTube ↗</a></div>
 </div>
 <div class="foot-bottom"><a href="/about">© 2026 Соренто</a><a href="/privacy">Политика конфиденциальности</a><a href="/terms">Пользовательское соглашение</a></div>

</footer></body></html>`
Object.defineProperty(pages,'/404',{enumerable:false})
return pages
}
export const pages=renderPages()
