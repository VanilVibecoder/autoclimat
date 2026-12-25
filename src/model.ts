export type Owner = {id:string, name:string, person:string, phone:string, company:boolean}
export type Car = {id:string, owner:string, make:string, model:string, plate:string}
export type Work = {kind:string, date:string, description:string, advice:string, next:string}
export type Passport = {
  id:string, car:string, type:string, brand:string, model:string, serial:string,
  warranty:string, status:string, visit:string, notes:string, history:Work[]
}
export type Data = {owners:Owner[], cars:Car[], passports:Passport[]}

export const types = ['Авторефрижератор','Автокондиционер']
export const statuses = ['Нужно связаться','Напомнили','Записан']
export const kinds = ['Установка','ТО','Ремонт']
export const key = 'autoclimat.v1'

export function today(){
  const now = new Date()
  return new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
}
export function shift(date:string, days:number){
  return new Date(Date.parse(date)+days*86400000).toISOString().slice(0,10)
}
export function due(p:Passport){
  return p.history.reduce((last,w)=>w.kind===kinds[1] && w.date>=last.date ? w:last).next
}
export function period(date:string, now:string){
  return date<now ? 0 : date<=shift(now,30) ? 1 : 2
}
export function covered(p:Passport, now:string){
  return p.warranty>=now
}
export function record(p:Passport, work:Work, index?:number){
  const history = p.history.slice()
  if(index===undefined) history.push(work)
  else history[index]=work
  return index===undefined && work.kind===kinds[1]
    ? {...p,history,status:statuses[0],visit:''}
    : {...p,history}
}
export function duplicate(data:Data,p:Passport){
  const norm = (s:string)=>s.trim().toLowerCase()
  return data.passports.some(other=>other.id!==p.id && norm(other.brand)===norm(p.brand) && norm(other.serial)===norm(p.serial))
}
export function validate(p:Passport,now:string){
  const errors:Record<string,string>={}
  const start=p.history[0].date
  if(p.warranty<start) errors.warranty='Укажите дату от дня установки'
  p.history.forEach((w,i)=>{
    if(w.date<start || w.date>now) errors['date'+i]='Укажите дату от установки до сегодняшнего дня'
    if(w.kind===kinds[0] && w.next<start) errors['next'+i]='Укажите дату от дня установки'
    if(w.kind===kinds[1] && w.next<=w.date) errors['next'+i]='Укажите дату после выполненного ТО'
  })
  return errors
}

export function examples(now:string):Data{
  const owners=[
    {id:'fleet',name:'ООО «Север Логистик»',person:'Илья Миронов',phone:'+7 000 111-22-33',company:true},
    {id:'private',name:'Анна Ветрова',person:'',phone:'+7 000 112-22-33',company:false},
    {id:'cargo',name:'ООО «Фреш Доставка»',person:'Олег Павлов',phone:'+7 000 113-22-33',company:true},
    {id:'owner',name:'Максим Орлов',person:'',phone:'+7 000 114-22-33',company:false}
  ]
  const cars=[
    ['fleet','ГАЗ','Газель Next','А 412 МК 77'],
    ['fleet','Ford','Transit','К 205 ВТ 199'],
    ['private','Kia','Rio','М 743 ОР 77'],
    ['cargo','Hyundai','HD78','В 132 АТ 97'],
    ['owner','Toyota','Camry','Р 571 ЕК 77'],
    ['fleet','Mercedes-Benz','Sprinter','Е 863 ОА 799'],
    ['cargo','ГАЗ','Соболь','С 912 УМ 77']
  ].map(([owner,make,model,plate],i)=>({id:'c'+i,owner,make,model,plate}))
  const passports=[-8,3,0,-2,12,30,45,19].map((days,i)=>{
    const ac=[1,3,5].includes(i)
    const brand=ac?'Denso':i%2?'Carrier':'Thermo King'
    const model=['V-300','DCP 170','Xarios 350','DCP 210','V-500','DCP 150','V-200','Xarios 500'][i]
    const date=shift(now,-240)
    const history=[{kind:kinds[0],date,description:'Установка оборудования, проверка герметичности и запуск',advice:'Следить за чистотой конденсатора',next:shift(now,-100)}]
    history.push({kind:kinds[1],date:shift(now,-110),description:'Проверка давления и очистка конденсатора',advice:'Проверить крепления при следующем ТО',next:shift(now,days)})
    return {id:'p'+i,car:cars[Math.max(0,i-1)].id,type:types[+ac],brand,model,serial:'AC-2026-'+(101+i),
      warranty:shift(now,i===3?-1:150),status:statuses[[2,0,1,0,2,0,0,1][i]],
      visit:i===0?shift(now,-3):i===4?shift(now,7):'',notes:i===0?'Позвонить после обеда':'',history}
  })
  return {owners,cars,passports}
}

export function load(){
  const raw=localStorage.getItem(key)
  if(raw) return JSON.parse(raw) as Data
  const data=examples(today())
  save(data)
  return data
}
export function save(data:Data){
  localStorage.setItem(key,JSON.stringify(data))
}

export function rows(data:Data){
  return data.passports.map(p=>{
    const car=data.cars.find(c=>c.id===p.car)!
    const owner=data.owners.find(o=>o.id===car.owner)!
    return {p,car,owner,date:due(p)}
  }).sort((a,b)=>a.date.localeCompare(b.date))
}
export type Row=ReturnType<typeof rows>[number]
