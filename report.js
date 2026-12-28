import {stages} from './menu.js'
const escapeXML=s=>String(s??'').replace(/[\x00-\x08\x0b-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export async function exportOrders(orders){
 if(!window.JSZip)await new Promise((resolve,reject)=>{
 const script=document.createElement('script')
 script.src='/sorento/zip.js';script.onload=resolve;script.onerror=reject;document.head.append(script)
 })
 const zip=new window.JSZip()
 const ns='http://schemas.openxmlformats.org/'
 const rel=ns+'officeDocument/2006/relationships'
 const sheet=ns+'spreadsheetml/2006/main'
 const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.'
 const link=(type,path)=>`<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/${type}" Target="${path}"/></Relationships>`
 zip.file('[Content_Types].xml',`<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${mime}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${mime}worksheet+xml"/></Types>`)
 zip.file('_rels/.rels',link('officeDocument','xl/workbook.xml'))
 zip.file('xl/_rels/workbook.xml.rels',link('worksheet','worksheets/sheet1.xml'))
 zip.file('xl/workbook.xml',`<workbook xmlns="${sheet}" xmlns:r="${rel}"><sheets><sheet name="Заказы" sheetId="1" r:id="rId1"/></sheets></workbook>`)
 const data=[['Номер','Создан · МСК','Статус','Получение','Время','Оплата','Промокод','Скидка ₽','Бонусы','Доставка ₽','Итого ₽','Состав'],...orders.map(r=>[r.id,new Date(r.created.replace(' ','T')+'Z').toLocaleString('ru-RU',{timeZone:'Europe/Moscow'}),stages[r.stage],r.method,r.slot,r.payment,r.promo,r.discount,r.spent,r.fee,r.total,r.lines.map(l=>l.title+' × '+l.qty).join(', ')])]
 const rows=data.map((row,i)=>'<row r="'+(i+1)+'">'+row.map(v=>typeof v==='number'?'<c><v>'+v+'</v></c>':'<c t="inlineStr"><is><t>'+escapeXML(v)+'</t></is></c>').join('')+'</row>').join('')
 zip.file('xl/worksheets/sheet1.xml',`<worksheet xmlns="${sheet}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="11" width="23" customWidth="1"/><col min="12" max="12" width="65" customWidth="1"/></cols><sheetData>${rows}</sheetData><autoFilter ref="A1:L${data.length}"/></worksheet>`)
 const a=document.createElement('a')
 a.href=URL.createObjectURL(await zip.generateAsync({type:'blob',compression:'DEFLATE'}))
 a.download='Sorento-'+new Date().toISOString().slice(0,10)+'.xlsx'
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
