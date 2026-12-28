import assert from 'node:assert/strict'
const base=new URL(process.env.SITE_URL||'http://127.0.0.1:'+(process.env.PORT||3200)).origin
const read=async path=>{
 const res=await fetch(new URL(path,base))
 assert.equal(res.status,200,path)
 return res.text()
}
assert((await read('/robots.txt')).includes('Sitemap: '+base+'/sitemap.xml'))
const urls=[...(await read('/sitemap.xml')).matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1])
const titles=new Set(),descriptions=new Set(),refs=new Set(),sources=new Map()
for(const url of urls){
 assert.equal(new URL(url).origin,base)
 const html=await read(url)
 sources.set(url,html)
 const title=html.match(/<title>(.*?)<\/title>/)?.[1]
 const description=html.match(/name="description" content="([^"]+)"/)?.[1]
 assert(title&&description&&!titles.has(title)&&!descriptions.has(description),url)
 titles.add(title);descriptions.add(description)
 assert.equal(html.split('<h1>').length,2,url)
 assert(!html.includes('noindex')&&html.includes('rel="canonical" href="'+url+'"'),url)
 assert(html.includes('property="og:url" content="'+url+'"'),url)
 const schema=JSON.parse(html.match(/application\/ld\+json">([^<]+)<\/script>/)[1])
 assert.equal(schema.url,url)
 assert(schema['@type']&&schema['@context']==='https://schema.org')
 for(const img of html.matchAll(/<img [^>]+>/g))assert(img[0].includes('alt="'),url)
 for(const m of html.matchAll(/(?:src|href)="(\/[^"]*)"|property="og:image" content="([^"]+)"/g))refs.add(m[1]||m[2])
}
for(const path of ['/admin','/account','/checkout','/cart','/status']){
 assert(!urls.includes(base+path))
 assert((await read(path)).includes('noindex'))
}
for(const ref of refs){
 const url=new URL(ref,base)
 assert.equal(url.origin,base)
 const fragment=url.hash.slice(1)
 url.hash=''
 const res=await fetch(url)
 assert.equal(res.status,200,ref)
 if(fragment)assert((await res.text()).includes('id="'+fragment+'"'),ref)
 else await res.arrayBuffer()
}
const css=await fetch(base+'/style.css',{headers:{'Accept-Encoding':'br'}})
assert.equal(css.headers.get('content-encoding'),'br')
assert.equal((await fetch(base+'/style.css',{headers:{'If-None-Match':css.headers.get('etag')}})).status,304)
assert(!sources.get(base+'/').match(/<header>.*href="\/status"/))
console.log('OK',urls.length,'pages,',refs.size,'links and assets, unique metadata, canonical, JSON-LD, noindex, Brotli, ETag')
