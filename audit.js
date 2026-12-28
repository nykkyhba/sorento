import {chromium} from 'playwright-core'
import lighthouse from 'lighthouse'
import {writeFileSync} from 'node:fs'
const b=await chromium.launch({channel:'chrome',ignoreDefaultArgs:['--disable-back-forward-cache'],args:['--remote-debugging-port=9333']})
try{
const {lhr,report}=await lighthouse('http://127.0.0.1:'+(process.env.PORT||3200)+'/',{port:9333,output:'html',onlyCategories:['performance','accessibility','seo','best-practices']})
writeFileSync('audit.html',report)
console.log(Object.values(lhr.categories).map(x=>[x.title,x.score]))
console.log(Object.values(lhr.audits).filter(x=>x.score===0).map(x=>x.id))
}finally{await b.close()}
