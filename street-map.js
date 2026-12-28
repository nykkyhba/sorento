import * as L from '/sorento/leaflet.js'
let map
export async function initMap(input){
 if(map){map.invalidateSize();return}
 const roads=await fetch('/sorento/roads.json').then(r=>r.json())
 const host=document.getElementById('street-map'),note=document.getElementById('map-note')
 map=L.map(host,{preferCanvas:true,minZoom:12,maxZoom:18,maxBounds:[[56.565,47.79],[56.705,48.02]],attributionControl:false}).setView([56.632,47.897],14)
 L.control.attribution({prefix:false}).addTo(map).addAttribution('<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap · ODbL</a>')
 const labels=L.layerGroup().addTo(map)
 const tracks=roads.map(([name,type,path])=>{
 const major=['primary','secondary','trunk','tertiary'].includes(type)
 const line=L.polyline(path,{interactive:false,weight:major?6:3,color:major?'#ffd18d':'#fff',opacity:1}).addTo(map)
 return {line,name,major,path}
 }).sort((a,b)=>Number(b.major)-Number(a.major))
 let marker,selected=''
 function label(){
 labels.clearLayers()
 const size=map.getSize(),used=[],names=new Set()
 for(const {name,path} of tracks){
 if(names.has(name))continue
 for(const ll of path){
 const {x,y}=map.latLngToContainerPoint(ll)
 if(x<70||y<18||x>size.x-64||y>size.y-24||used.some(p=>Math.abs(p.x-x)<128&&Math.abs(p.y-y)<31))continue
 const text=document.createElement('span');text.textContent=name
 L.marker(ll,{interactive:false,keyboard:false,icon:L.divIcon({className:'street-name',html:text,iconSize:[130,18]})}).addTo(labels)
 used.push({x,y});names.add(name);break
 }
 }
 }
 function select(name,latlng){
 for(const t of tracks)if(t.name===selected||t.name===name)t.line.setStyle({color:t.name===name?'#c52a19':t.major?'#ffd18d':'#fff'})
 selected=name
 marker?.remove()
 marker=L.circleMarker(latlng,{radius:7,color:'white',fillColor:'#c52a19',fillOpacity:1,interactive:false}).addTo(map)
 input.value=name+', '
 input.dispatchEvent(new Event('input',{bubbles:true}))
 note.textContent=name+' · Допиши номер дома и квартиру в поле адреса.'
 }
 map.on('click',e=>{
 let best,dist=26
 for(const t of tracks){
 const point=t.line.closestLayerPoint(e.layerPoint)
 if(point&&point.distance<dist){best={name:t.name,ll:map.layerPointToLatLng(point)};dist=point.distance}
 }
 if(best)select(best.name,best.ll)
 else note.textContent='Нажми ближе к линии улицы или увеличь масштаб.'
 })
 const search=document.createElement('input')
 search.type='search';search.placeholder='Найти улицу на карте';search.setAttribute('aria-label',search.placeholder)
 const results=document.createElement('div')
 results.className='street-results'
 host.before(search,results)
 search.oninput=()=>{
 results.replaceChildren()
 const q=search.value.toLowerCase().trim().replaceAll('ё','е')
 if(!q)return
 for(const name of [...new Set(tracks.map(t=>t.name))].filter(n=>n.toLowerCase().replaceAll('ё','е').includes(q)).slice(0,5)){
 const b=document.createElement('button');b.type='button';b.textContent=name
 b.onclick=()=>{
 const road=tracks.find(t=>t.name===name)
 const ll=road.line.getCenter()
 map.setView(ll,16);select(name,ll);results.replaceChildren();search.value=name
 }
 results.append(b)
 }}
 search.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();results.firstChild?.click()}}
 map.on('moveend',label);label()
}

