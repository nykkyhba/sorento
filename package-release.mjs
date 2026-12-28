import JSZip from 'jszip'
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs'
const files=`package.json package-lock.json .env.example .gitignore .dockerignore Dockerfile README.md SEO.md AUDIT.md
pages/build.mjs pages/test.mjs pages/demo.js pages/demo.css
staff.js market.js profile.js server.js MailRu.cmd mail-start.js club.js club-server.js views.js menu.js app.js config.js features.js catalog.js checkout.js console.js customer.js dashboard.js office.js report.js store.js street-map.js toppings.js verification.js
audit.js staff-test.js market-test.js profile-test.js touch-test.js club-test.js test.js seo-check.js optimize.mjs package-release.mjs
style.css icon.svg roads.json hero.webp pizza.webp toppings.webp dishes0.webp dishes1.webp dishes2.webp bonaqua.png cola.png`.split(/\s+/)
const zip=new JSZip()
for(const path of files)zip.file(path,readFileSync(path))
for(const file of readdirSync('media'))if(/^[a-z0-9-]+\.webp$/.test(file))zip.file('media/'+file,readFileSync('media/'+file))
mkdirSync('release',{recursive:true})
writeFileSync('release/sorento.zip',await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'}))
console.log('release/sorento.zip',Object.keys(zip.files).length)
