export const config={
 earn:5,spend:30,weekday:600,weekend:1200,suburb:1400,fee:0,start:10,end:20,
 categories:['Салаты','Закуски','Паста','Обеды','Напитки','Наборы'],
 prices:[],banners:[]
}
export const builtins=['Салаты','Закуски','Паста','Обеды','Напитки','Наборы']
export const keyFor=i=>builtins[i]||'section-'+i
export const labelFor=key=>config.categories.find((_,i)=>keyFor(i)===key)||key
export const hours=()=>String(config.start).padStart(2,'0')+':00 до '+String(config.end-1).padStart(2,'0')+':30'
