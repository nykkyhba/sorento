// Distances use the pizza diameter as 100 units. Keep existing pieces in place.
const sizes=[14,13,8,11,10,12,14,10,12,12,13,9,13,10,10,8]
const tau=Math.PI*2
function place(id,j,points){
 const angle=id*2.39996+j*tau/9
 let best,score=-Infinity
 // Sample a sector, favouring free space and spacing between like ingredients.
 for(let n=0;n<75;n++){
  const a=angle+((n*0.618034)%1-.5)*tau/10
  const r=38*Math.sqrt((n+.5)/75)
  const x=r*Math.cos(a),y=r*Math.sin(a)
  let free=1.5,same=1
  for(const p of points){
   const distance=Math.hypot(p.x-x,p.y-y)
   free=Math.min(free,2*distance/(p.size+sizes[id]))
   if(p.id===id)same=Math.min(same,distance/22)
  }
  const target=[14,32,31][j%3]
  const quality=free+same*.7-Math.abs(r-target)*.033
  if(quality>score){best={id,x,y,size:sizes[id]};score=quality}
 }
 return best
}
export function toppings(layer,ids,saved=[]){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 for(const el of [...layer.children]){
  if(ids.includes(el.point.id)||el.classList.contains('leaving'))continue
  if(reduced){el.remove();continue}
  el.classList.add('leaving')
  el.onanimationend=()=>el.remove()
 }
 const points=[...layer.querySelectorAll('i:not(.leaving)')].map(e=>e.point)
 for(const id of ids){
  if(points.some(p=>p.id===id))continue
  for(let j=0;j<9;j++){
   const pos=saved[id]?.[j]
   const point=Array.isArray(pos)&&pos.every(Number.isFinite)&&pos.length===2&&Math.hypot(...pos)<39
     ? {id,x:pos[0],y:pos[1],size:sizes[id]} : place(id,j,points)
   points.push(point)
   const {x,y,size}=point
   const el=document.createElement('i')
   el.point=point
   el.className='ingredient t'+id
   el.style.cssText='left:'+(50+x)+'%;top:'+(50+y)+'%;width:'+size*(1+.07*Math.sin(j*7+id))+'%;rotate:'+((137*j+51*id)%360)+'deg;--delay:'+j*44+'ms;--drift:'+Math.round(Math.sin(j*4)*60)+'%'
   layer.append(el)
  }
 }
 layer.style.setProperty('--density',Math.min(1,Math.sqrt(4/Math.max(1,ids.length))))
}
export function layout(layer){
 const result={}
 for(const el of layer.querySelectorAll('i:not(.leaving)')){
  const {id,x,y}=el.point
  ;(result[id]??=[]).push([x,y])
 }
 return result
}
