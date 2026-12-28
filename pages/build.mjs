import {readFileSync,writeFileSync,mkdirSync,copyFileSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join,dirname} from 'node:path'

// Generate only public storefront files. Never start the server or read SQLite.
const root=fileURLToPath(new URL('../',import.meta.url))
export const out=join(root,'release','pages')
const base='/sorento'
process.env.SITE_URL='https://nykkyhba.github.io'
const {pages}=await import('../views.js')
pages['/kitchen']=pages['/admin'].replace('<title>','<title>Кухня · ')
const read=f=>readFileSync(join(root,f),'utf8')
function write(file,content){
 const dest=join(out,file)
 mkdirSync(dirname(dest),{recursive:true})
 writeFileSync(dest,content)
}
function replace(source,pattern,value){
 if(!source.match(pattern))throw Error('Проверь шаблон '+pattern)
 return source.replace(pattern,value)
}
const links=[['/account','Профиль'],['/kitchen','Кухня'],['/admin','Админка']]
const bar=route=>`<div class="demo-strip"><span>Демо<span class="demo-detail"> · Заказы остаются в браузере</span></span><div>${links.map(([href,title])=>`<a href="${href}" ${route===href?'aria-current="page"':''}>${title}</a>`).join('')}</div></div>`
const terms={
 '/privacy':'Демоверсия хранит корзину, тестовые заказы, рецепты и отзывы в браузере на этом устройстве. Все три роли используют одни и те же данные. Не вводи настоящие адреса и другие личные сведения. Чтобы очистить историю, открой профиль и нажми «Сбросить демо».',
 '/terms':'Это учебный проект. Пиццерия не получает заказы, оплата не проводится. Переключайся между профилем, кухней и админкой в одном браузере. Для знакомства с сайтом регистрация и пароль не нужны.'
}
const pageUrl=path=>base+path+(pages[path]&&path!=='/'?'/':'')
for(const route of Object.getOwnPropertyNames(pages)){
 const role=route==='/admin'?'admin':route==='/kitchen'?'kitchen':'buyer'
 let html=pages[route]
 if(terms[route])html=replace(html,/<h3>[\s\S]*?<\/section>/,'<p>'+terms[route]+'</p></section>')
 html=html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g,'')
  .replace(/<meta name="robots"[^>]*>/g,'')
  .replace('<title>','<meta name="robots" content="noindex,nofollow"><title>Демо · ')
  .replace('<body>',`<body data-demo="${role}">${bar(route)}`)
  .replaceAll(process.env.SITE_URL+'/',process.env.SITE_URL+base+'/')
  .replace(/(href|src)="(\/[^"?#]*)/g,(_,attr,path)=>attr+'="'+pageUrl(path))
  .replace('>Войти</span>','>Профиль</span>')
 if(route==='/checkout'||route==='/account'){
  const notice=route==='/checkout'?'Учебный заказ. Используй вымышленные данные. Платить не нужно.':'После оформления открой «Кухню» или «Админку», чтобы изменить статус заказа. Вводить личные данные не нужно.'
  html=html.replace('<main>','<main><p class="demo-note">'+notice+'</p>')
 }
 write(route==='/404'?'404.html':route.slice(1)+(route==='/'?'':'/')+'index.html',html)
}

for(const name of ['app','club','checkout','config','console','customer','dashboard','features','market','menu','profile','report','staff','street-map','toppings','demo']){
 let js=read((name==='demo'?'pages/':'')+name+'.js')
 if(name==='app'){
  js=replace(js,/async function api\(path,data\)\{[\s\S]*?\n\}/,"import {demoApi as api,setupDemo} from './demo.js'")
  js=replace(js,/session\(\)\.catch/,'session().then(setupDemo).catch')
  js=replace(js,/ if\(\$\('#account'\)&&new URLSearchParams[^\n]+/,'')
  js=js.replace('Заказ № \'+result.id+\' принят','Тестовый заказ № \'+result.id+\' создан')
 }
 if(name==='console'){
  js=replace(js,/export const sidebar=/,"for(let i=pages.length-1;i>=0;i--)if(!['overview','orders','analytics','reviews'].includes(pages[i][0]))pages.splice(i,1)\nexport const sidebar=")
 }
 if(name==='menu')js=replace(js,/\+pizzas\[id\]\[4\]/,"+pizzas[id][4]+'/'")
 // Rewrite root-relative URL literals only, keeping module imports and Excel paths intact.
 js=js.replace(/(['"])(\/(?:cart|builder|checkout|account|admin|terms|privacy|pizza\/|dish\/|leaflet\.js|zip\.js|roads\.json|(?=[#?])))(?=['"?#])/g,
  (_,q,path)=>q+pageUrl(path))
 write(name+'.js',js)
}
const css=read('style.css').replace(/url\((['"]?)\//g,'url($1'+base+'/')
write('style.css',css+'\n'+read('pages/demo.css'))
for(const name of ['pizza.webp','toppings.webp','hero.webp','dishes0.webp','dishes1.webp','dishes2.webp','bonaqua.png','cola.png','icon.svg','roads.json'])copyFileSync(join(root,name),join(out,name))
for(const f of readdirSync(join(root,'media')))if(/^[a-z0-9-]+\.webp$/.test(f))write('media/'+f,readFileSync(join(root,'media',f)))
for(const [file,source] of Object.entries({'leaflet.js':'leaflet/dist/leaflet-src.esm.js','leaflet.css':'leaflet/dist/leaflet.css','zip.js':'jszip/dist/jszip.min.js','leaflet-LICENSE.txt':'leaflet/LICENSE','jszip-LICENSE.txt':'jszip/LICENSE.markdown'})){
 copyFileSync(join(root,'node_modules',source),join(out,file))
}
write('.nojekyll','')
console.log('GitHub Pages:',Object.keys(pages).length,'маршрутов и 404')
