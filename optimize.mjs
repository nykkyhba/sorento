import sharp from 'sharp'
import {mkdirSync} from 'node:fs'
mkdirSync('media',{recursive:true})
for(const [name,width] of [['compact',1050],['wide',1800]]){
 await sharp('hero.webp').resize(width).webp({quality:79,effort:5}).toFile('media/'+name+'.webp')
}
// Match the original CSS sprite grid, including its fractional cell boundaries.
for(let id=0;id<55;id++){
 const size=id<9?3:4
 const start=id<9?0:id<24?9:id<40?24:40
 const index=id-start
 const pos=n=>Math.round(1254*n/size)
 const x=index%size,y=Math.floor(index/size)
 const sprite=sharp(id<9?'pizza.webp':'dishes'+[9,24,40].indexOf(start)+'.webp')
 const image=id===42?sharp('bonaqua.png'):id===43?sharp('cola.png'):sprite.extract({left:pos(x),top:pos(y),width:pos(x+1)-pos(x),height:pos(y+1)-pos(y)})
 for(const width of [112,420]){
 await image.clone().resize(width,width,{fit:'fill',withoutEnlargement:true}).webp({quality:width===112?75:84}).toFile('media/'+id+'-'+width+'.webp')
 }
}

