import {test} from 'node:test'
import assert from 'node:assert/strict'
import {examples,period,shift,covered,record,due,duplicate,validate,rows,load,save} from './src/model.ts'

const now='2026-03-01'
const data=examples(now)
const p=data.passports[0]

test('Календарные границы и гарантия',()=>{
  assert.deepEqual([-1,0,30,31].map(n=>period(shift(now,n),now)),[0,1,1,2])
  assert.equal(covered({...p,warranty:now},now),true)
  assert.equal(covered({...p,warranty:now},shift(now,1)),false)
  assert.equal(covered(p,now),true)
})
test('ТО, ремонт и исправления',()=>{
  const work={...p.history[1],next:shift(now,31)}
  const done=record(p,work)
  assert.equal(due(done),work.next)
  assert.equal(done.visit,'')
  assert.equal(done.status,'Нужно связаться')
  const repair=record(p,{...work,kind:'Ремонт',date:now})
  assert.equal(due(repair),due(p))
  assert.equal(repair.visit,p.visit)
  const fixed=record(p,work,1)
  assert.equal(fixed.visit,p.visit)
  assert.equal(due(fixed),work.next)
  assert.equal(due(record(done,{...work,date:shift(now,-150)},2)),due(p))
  assert.ok(validate(record(p,{...work,next:work.date}),now).next2)
})
test('Связи, дубли и сохранение',()=>{
  assert.equal(duplicate(data,p),false)
  assert.equal(duplicate(data,{...p,id:'new',serial:' '+p.serial.toLowerCase()}),true)
  assert.equal(duplicate(data,{...p,id:'new',brand:'Другая'}),false)
  let raw
  globalThis.localStorage={getItem:()=>raw,setItem:(_,s)=>raw=s}
  save(data)
  const restored=load()
  restored.cars[0].plate='Новый номер'
  assert.equal(rows(restored).filter(r=>r.car.plate==='Новый номер').length,2)
  assert.equal(rows(restored).length,8)
})
