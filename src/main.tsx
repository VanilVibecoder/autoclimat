import {useState,useEffect,useLayoutEffect,useRef, type ReactNode} from 'react'
import {createRoot} from 'react-dom/client'
import {today,load,save,examples,rows,due,period,covered,types,statuses,kinds,duplicate,validate,record,type Row,type Data,type Passport,type Work} from './model'
import './style.css'

const format=(date:string)=>new Date(date+'T12:00').toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'}).replace(' г.','')
const periods=['Просрочено','В течение 30 дней','Позже']
const scopes=['Ближайшие и просроченные','Просрочено','В течение 30 дней','Все сроки']
const carName=({car}:Row)=>car.make+' '+car.model
const equipment=({p}:Row)=>p.brand+' '+p.model

function Deadline({row,now}:{row:Row,now:string}){
  const n=period(row.date,now)
  return <div><strong>{format(row.date)}</strong><small className={'tag t'+n}>{row.date===now?'Сегодня':periods[n]}</small></div>
}

function Contact({p,now}:{p:Passport,now:string}){
  return <div>{p.status}{p.visit && <small className={p.visit<now?'late':''}>{p.visit<now?'Визит пропущен · ':''}{format(p.visit)}</small>}</div>
}

function List({items,now,active}:{items:Row[],now:string,active:boolean}){
  const [query,setQuery]=useState('')
  const [scope,setScope]=useState(0)
  const [type,setType]=useState('')
  const [hint,setHint]=useState(true)
  if(!active)return null
  const sample=items.find(r=>period(r.date,now)===1)
  const norm=(s:string)=>s.toLowerCase().replace(/\s/g,'')
  const visible=items.filter(r=>{
    const n=period(r.date,now)
    return (scope===3 || (scope===0?n<2:n===scope-1)) && (!type || r.p.type===type)
      && [r.owner.name,r.owner.person,r.car.plate,equipment(r)].some(s=>norm(s).includes(norm(query)))
  })
  return <>
    <div className="bar"><h1>План обслуживания</h1><a className="primary" href="#new">＋ Создать паспорт</a></div>
    {hint && <aside className="intro">
      <div><b>Пример для Autoclimat</b>
        <p>Попробуйте назначить визит и посмотреть паспорт глазами владельца. Данные вымышленные, изменения сохраняются в этом браузере.</p>
        {sample && <a href={'#passport/'+sample.p.id}>Открыть пример →</a>}
      </div>
      <button aria-label="Закрыть подсказку" onClick={()=>setHint(false)}>×</button>
    </aside>}
    <section>
      <div className="filters">
        <input type="search" aria-label="Поиск" placeholder="Владелец, номер, модель" value={query} onChange={e=>setQuery(e.target.value)}/>
        <select aria-label="Срок ТО" value={scope} onChange={e=>setScope(+e.target.value)}>{scopes.map((s,i)=><option key={s} value={i}>{s}</option>)}</select>
        <select aria-label="Оборудование" value={type} onChange={e=>setType(e.target.value)}><option value="">Все типы</option>{types.map(t=><option key={t}>{t}</option>)}</select>
      </div>
      <div className="grid head"><span>Срок ТО</span><span>Владелец</span><span>Автомобиль</span><span>Оборудование</span><span>Гарантия</span><span>Контакт</span></div>
      {visible.map(r=><a className="grid line" key={r.p.id} href={'#passport/'+r.p.id}>
        <Deadline row={r} now={now}/><div>{r.owner.name}</div>
        <div>{carName(r)}<small>{r.car.plate}</small></div>
        <div>{equipment(r)}<small>{r.p.type}</small></div>
        <div>{covered(r.p,now)?'Действует':'Закончилась'}<small>до {format(r.p.warranty)}</small></div>
        <Contact p={r.p} now={now}/><b className="open">Паспорт →</b>
      </a>)}
      {!visible.length && <article>По выбранным условиям паспортов нет. <button onClick={()=>{setScope(3);setQuery('');setType('')}}>Сбросить фильтры</button></article>}
    </section>
  </>
}

type FieldProps={name:string,label:string,value:string,set:(v:string)=>void,error?:string,optional?:boolean,kind?:string}
function Field({name,label,value,set,error,optional,kind='text'}:FieldProps){
  const props={name,value,onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>set(e.target.value),'aria-invalid':!!error}
  return <label>{label}{optional?' (необязательно)':''}
    {kind==='area'?<textarea {...props}/>:<input {...props} type={kind}/>}
    {error && <small role="alert" className="late">{error}</small>}
  </label>
}

function StorageError(){
  return <p role="alert" className="late">Ошибка хранения. Проверьте доступ к данным браузера.</p>
}

function Editor({data,row,now,commit}:{data:Data,row?:Row,now:string,commit:(data:Data,path:string)=>boolean}){
  const [failed,setFailed]=useState(false)
  const [ownerId,chooseOwner]=useState(row?.owner.id||'')
  const [carId,chooseCar]=useState(row?.car.id||'')
  const [owner,setOwner]=useState(row?.owner||{id:'',company:false,name:'',phone:'',person:''})
  const [car,setCar]=useState(row?.car||{id:'',owner:'',make:'',model:'',plate:''})
  const [p,setP]=useState<Passport>(row?.p||{id:'',car:'',brand:'',model:'',serial:'',type:types[0],warranty:'',status:statuses[0],visit:'',notes:'',history:[]})
  const [work,setWork]=useState(p.history[0]||{kind:kinds[0],date:now,next:'',description:'',advice:''})
  const [errors,setErrors]=useState<Record<string,string>>({})
  const form=useRef<HTMLFormElement>(null)
  useLayoutEffect(()=>{
    form.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus()
  },[errors])
  const [confirm,setConfirm]=useState(false)
  const back=row?'#passport/'+p.id:'#'
  const shared=row && rows(data).some(r=>r.p.id!==p.id && (r.owner.id===owner.id && JSON.stringify(owner)!==JSON.stringify(row.owner) || r.car.id===car.id && JSON.stringify(car)!==JSON.stringify(row.car)))
  function submit(){
    const updated=record(p,work,0)
    const issues=validate(updated,now)
    const required={name:owner.name,phone:owner.phone,person:owner.company?owner.person:'-',make:car.make,model:car.model,plate:car.plate,brand:p.brand,device:p.model,serial:p.serial,date0:work.date,next0:work.next,description:work.description,warranty:p.warranty}
    for(const [key,value] of Object.entries(required)) if(!value.trim()) issues[key]='Заполните поле'
    if(duplicate(data,p)) issues.serial='Такой серийный номер уже есть у этой марки'
    if(p.history.slice(1).some(w=>w.date<work.date))issues.date0='Установка должна быть не позже первой работы в истории'
    setErrors(issues)
    if(Object.keys(issues).length)return
    if(shared && !confirm){setConfirm(true);return}
    const o={...owner,id:ownerId||crypto.randomUUID()}
    const c={...car,id:carId||crypto.randomUUID(),owner:o.id}
    const item={...updated,id:p.id||crypto.randomUUID(),car:c.id}
    const saved=commit({owners:ownerId?data.owners.map(x=>x.id===o.id?o:x):[...data.owners,o],
      cars:carId?data.cars.map(x=>x.id===c.id?c:x):[...data.cars,c],
      passports:row?data.passports.map(x=>x.id===item.id?item:x):[...data.passports,item]},'passport/'+item.id)
    setFailed(!saved)
  }
  function field(name:string,label:string,value:string,set:(v:string)=>void,kind='text',optional=false){
    return <Field {...{name,label,value,set,kind,optional,error:errors[name]}}/>
  }
  return <form ref={form} onChange={()=>setConfirm(false)} onSubmit={e=>{e.preventDefault();submit()}}>
    <h1>{row?'Редактирование паспорта':'Новый паспорт'}</h1>
    <section><h2>Владелец</h2>
      {!row && <label>Выбрать владельца<select value={ownerId} onChange={e=>{
        const id=e.target.value
        chooseOwner(id)
        chooseCar('')
        setOwner(data.owners.find(o=>o.id===id)||{id:'',company:false,name:'',phone:'',person:''})
        setCar({id:'',owner:id,make:'',model:'',plate:''})
      }}><option value="">Добавить владельца</option>{data.owners.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>}
      {(row||!ownerId) && <>
        <label>Тип владельца<select value={+owner.company} onChange={e=>setOwner({...owner,company:!!+e.target.value})}><option value="0">Частный клиент</option><option value="1">Компания</option></select></label>
        {field('name',owner.company?'Название компании':'Имя',owner.name,name=>setOwner({...owner,name}))}
        {owner.company && field('person','Контактное лицо',owner.person,person=>setOwner({...owner,person}))}
        {field('phone','Телефон',owner.phone,phone=>setOwner({...owner,phone}),'tel')}
      </>}
    </section>
    <section><h2>Автомобиль</h2>
      {!row && ownerId && <label>Выбрать автомобиль<select value={carId} onChange={e=>{
        chooseCar(e.target.value)
        setCar(data.cars.find(c=>c.id===e.target.value)||{id:'',owner:ownerId,make:'',model:'',plate:''})
      }}><option value="">Добавить автомобиль</option>{data.cars.filter(c=>c.owner===ownerId).map(c=><option key={c.id} value={c.id}>{c.make} {c.model} · {c.plate}</option>)}</select></label>}
      {(row||!carId) && <>
        {field('make','Марка автомобиля',car.make,make=>setCar({...car,make}))}
        {field('model','Модель автомобиля',car.model,model=>setCar({...car,model}))}
        {field('plate','Госномер',car.plate,plate=>setCar({...car,plate}))}
      </>}
    </section>
    <section><h2>Оборудование</h2>
      <label>Тип<select value={p.type} onChange={e=>setP({...p,type:e.target.value})}>{types.map(t=><option key={t}>{t}</option>)}</select></label>
      {field('brand','Марка оборудования',p.brand,brand=>setP({...p,brand}))}
      {field('device','Модель оборудования',p.model,model=>setP({...p,model}))}
      {field('serial','Серийный номер',p.serial,serial=>setP({...p,serial}))}
    </section>
    <section><h2>Установка</h2>
      {field('date0','Дата установки',work.date,date=>setWork({...work,date}),'date')}
      {field('warranty','Гарантия до',p.warranty,warranty=>setP({...p,warranty}),'date')}
      {field('next0','Первое ТО',work.next,next=>setWork({...work,next}),'date')}
      {field('description','Описание работ',work.description,description=>setWork({...work,description}),'area')}
      {field('advice','Рекомендации',work.advice,advice=>setWork({...work,advice}),'area',true)}
    </section>
    {shared && <aside>Изменения владельца или автомобиля отразятся в других паспортах. {confirm && 'Подтвердите сохранение.'}</aside>}
    {!!Object.keys(errors).length && <p role="alert" className="late">Проверьте выделенные поля</p>}
    {failed && <StorageError/>}
    <div className="actions"><button className="primary">{confirm?'Подтвердить изменения':'Сохранить паспорт'}</button><a href={back}>Отмена</a></div>
  </form>
}

function Details({row,now,client=false,children}:{row:Row,now:string,client?:boolean,children?:ReactNode}){
  const {p,owner,car}=row
  return <>
    <h1>{equipment(row)}</h1>
    <section className="details">
      <div>{p.type}<small>Серийный номер {p.serial}</small></div>
      <div>{carName(row)}<small>{car.plate}</small></div>
      <div>Гарантия {covered(p,now)?'действует':'закончилась'}<small>до {format(p.warranty)}</small></div>
      <div>Срок ТО<Deadline row={row} now={now}/></div>
      {client ? p.visit && <div>Согласованный визит<small>{format(p.visit)}</small></div> : <>
        <div>{owner.name}<small>{owner.person} {owner.phone}</small></div>
        <Contact p={p} now={now}/>
      </>}
    </section>
    {children}
  </>
}

function CopyText({text}:{text:string}){
  const [message,setMessage]=useState('')
  useEffect(()=>setMessage(''),[text])
  return <article>
    <textarea rows={7} style={{width:"100%"}} aria-label="Текст сообщения" readOnly value={text} onFocus={e=>e.target.select()}/>
    <div className="actions"><button onClick={async()=>{
      try{await navigator.clipboard.writeText(text);setMessage('Скопировано')}
      catch{setMessage('Выделите текст и скопируйте вручную')}
    }}>Скопировать</button><span role="status">{message}</span></div>
  </article>
}

type Update=(p:Passport)=>boolean
function Appointment({row,now,update}:{row:Row,now:string,update:Update}){
  const [failed,setFailed]=useState(false)
  const {p}=row
  const [status,setStatus]=useState(p.status)
  const [visit,setVisit]=useState(p.visit)
  const [notes,setNotes]=useState(p.notes)
  const [error,setError]=useState('')
  const [saved,setSaved]=useState(false)
  const booked=status===statuses[2]
  return <>
    <section><article><h2>Напоминание о ТО</h2></article>
      <CopyText text={'Здравствуйте! Приглашаем на ТО '+equipment(row)+' для автомобиля '+row.car.plate+'. Срок ТО — '+format(row.date)+'. Когда вам удобно приехать в Autoclimat?'}/>
    </section>
    <form onChange={()=>setSaved(false)} onSubmit={e=>{
      e.preventDefault()
      if(booked&&!visit){setError('Укажите дату визита');return}
      setError('')
      const ok=update({...p,status,notes,visit:booked?visit:''})
      setSaved(ok)
      setFailed(!ok)
    }}>
      <section><h2>Контакт с владельцем</h2>
        {p.visit && p.visit<now && <aside className="late">Визит пропущен. Перенесите его или выберите «Нужно связаться».</aside>}
        <label>Статус контакта<select value={status} onChange={e=>{setStatus(e.target.value);if(e.target.value!==statuses[2])setVisit('')}}>{statuses.map(s=><option key={s}>{s}</option>)}</select></label>
        {booked && <Field name="visit" label="Дата визита" kind="date" value={visit} set={setVisit} error={error}/>}
        <Field name="notes" label="Внутренние заметки" kind="area" value={notes} set={setNotes} optional/>
        {failed && <StorageError/>}
        <button className="primary">Сохранить контакт</button>
        {saved && <span role="status" className="success">Контакт сохранён</span>}
      </section>
    </form>
  </>
}

function WorkForm({p,now,index,update,cancel}:{p:Passport,now:string,index:number,update:Update,cancel:()=>void}){
  const [failed,setFailed]=useState(false)
  const form=useRef<HTMLFormElement>(null)
  useEffect(()=>{
    form.current?.scrollIntoView({block:'start'})
    form.current?.querySelector('select')?.focus({preventScroll:true})
  },[])
  const [work,setWork]=useState<Work>(p.history[index]||{kind:kinds[1],date:now,next:'',description:'',advice:''})
  const [errors,setErrors]=useState<Record<string,string>>({})
  const service=work.kind===kinds[1]
  useLayoutEffect(()=>{
    form.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus()
  },[errors])
  function field(key:keyof Work,label:string,kind:string,optional=false){
    return <Field name={key} label={label} kind={kind} optional={optional} value={work[key]} set={v=>setWork({...work,[key]:v})} error={errors[key]}/>
  }
  return <form ref={form} onSubmit={e=>{
    e.preventDefault()
    const result=record(p,work,index<0?undefined:index)
    const pos=index<0?p.history.length:index
    const issues=validate(result,now)
    const fields={date:issues['date'+pos]||(!work.date?'Укажите дату':''),next:issues['next'+pos]||(service&&!work.next?'Укажите следующее ТО':''),description:work.description.trim()?'':'Опишите работы'}
    setErrors(fields)
    if(Object.values(fields).some(Boolean))return
    if(update(result))cancel()
    else setFailed(true)
  }}>
    <section><h2>{index<0?'Новая работа':'Исправление записи'}</h2>
      <label>Вид работ<select value={work.kind} onChange={e=>setWork({...work,kind:e.target.value})}>{kinds.slice(1).map(k=><option key={k}>{k}</option>)}</select></label>
      {index<0 && <small>{service?'После ТО визит закроется, а срок обслуживания обновится.':'Ремонт добавится в историю. Срок ТО и визит сохранятся.'}</small>}
      {field('date','Дата работы','date')}
      {service && field('next','Следующее ТО','date')}
      {field('description','Описание работ','area')}
      {field('advice','Рекомендации','area',true)}
      {failed && <StorageError/>}
      <div className="actions"><button className="primary">Сохранить работу</button><button type="button" onClick={cancel}>Отмена</button></div>
    </section>
  </form>
}

function History({p,now,update}:{p:Passport,now:string,update?:Update}){
  const [index,edit]=useState<number>()
  const [saved,setSaved]=useState(false)
  const start=(i:number)=>{setSaved(false);edit(i)}
  const entries=p.history.map((w,i)=>({w,i})).sort((a,b)=>b.w.date.localeCompare(a.w.date)||b.i-a.i)
  return <>
    <div className="bar"><h2>История работ</h2>{update && <button className="primary" onClick={()=>start(-1)}>Добавить работу</button>}</div>
    {saved && <p role="status" className="success">Работа сохранена. Следующее ТО — {format(due(p))}.</p>}
    {update && index!==undefined && <WorkForm key={index} {...{p,now,index}} update={value=>{
      const ok=update(value)
      setSaved(ok)
      return ok
    }} cancel={()=>edit(undefined)}/>}
    <section>{entries.map(({w,i})=><article key={i}>
      <strong>{w.kind} · {format(w.date)}</strong>
      <p>{w.description}</p>
      {w.advice && <p>Рекомендации мастера · {w.advice}</p>}
      {w.kind!==kinds[2] && <small>Следующее ТО · {format(w.next)}</small>}
      {update && (i?<button onClick={()=>start(i)}>Исправить запись</button>:<a href={'#edit/'+p.id}>Исправить установку</a>)}
    </article>)}</section>
  </>
}

function Client({row,now}:{row:Row,now:string}){
  const [show,setShow]=useState(false)
  return <>
    {row.owner.company && <a href={'#fleet/'+row.owner.id}> · Автопарк</a>}
    <p className="view-label">Паспорт владельца</p>
    <Details row={row} now={now} client>
      <div className="actions"><button className="primary" aria-expanded={show} onClick={()=>setShow(!show)}>Связаться с сервисом</button></div>
      {show && <section>
        <article><h2>Autoclimat</h2>+7 933 405 06 10<small>Москва, Солнечногорская улица, 4, стр. 12</small></article>
        <CopyText text={'Здравствуйте! Хочу записаться на обслуживание '+equipment(row)+' для автомобиля '+row.car.plate+'. Подскажите, когда можно приехать?'}/>
      </section>}
      <History p={row.p} now={now}/>
    </Details>
  </>
}

function Fleet({items,id,now}:{items:Row[],id:string,now:string}){
  const company=items.filter(r=>r.owner.company && r.owner.id===id)
  const cars=[...new Set(company.map(r=>r.car))]
  if(!cars.length)return <p>Автопарк не найден</p>
  return <>
    <h1>Автопарк · {company[0].owner.name}</h1>
    {cars.map(car=><section key={car.id}>
      <article><h2>{car.make} {car.model}</h2>{car.plate}</article>
      {company.filter(r=>r.car===car).map(r=><article key={r.p.id} className="bar">
        <a href={'#client/'+r.p.id}>{equipment(r)} · Паспорт →</a>
        <Deadline row={r} now={now}/>
      </article>)}
    </section>)}
  </>
}

function App(){
  const [data,setData]=useState<Data|null>(()=>{try{return load()}catch{return null}})
  const [error,setError]=useState(false)
  const [reset,setReset]=useState(0)
  const [route,setRoute]=useState(location.hash)
  const [now,setNow]=useState(today())
  useEffect(()=>{
    const change=()=>{setRoute(location.hash);window.scrollTo(0,0)}
    window.addEventListener('hashchange',change)
    const timer=setInterval(()=>setNow(today()),30000)
    return ()=>{window.removeEventListener('hashchange',change);clearInterval(timer)}
  },[])
  function commit(value:Data,path:string){
    try{
      save(value)
      setData(value)
      if(!path)setReset(n=>n+1)
      setError(false)
      location.hash=path
      return true
    }catch{
      if(!path)setError(true)
      return false
    }
  }
  const [page,id]=route.slice(1).split('/')
  const items=data?rows(data):[]
  const row=items.find(r=>r.p.id===id)
  function update(p:Passport){
    return !!data && commit({...data,passports:data.passports.map(item=>item.id===p.id?p:item)},'passport/'+p.id)
  }
  return <>
    <header><div><a href="#" className="brand"><span>❄</span> Autoclimat</a><b>Демо</b>
      <button onClick={()=>{if(window.confirm('Сбросить все изменения и восстановить примеры?'))commit(examples(today()),'')}}>Сбросить демо</button>
    </div></header>
    <main>
      {(error||!data) && <StorageError/>}
      {data && <List key={reset} items={items} now={now} active={!page}/>}
      {data && page && <div key={route+reset}>
        <a href="#">← В кабинет</a>
        {page==='fleet'?<Fleet {...{items,id,now}}/>:page==='client'&&row?<Client {...{row,now}}/>:
          page==='new'||page==='edit' && row?<Editor {...{data,now,commit,row}}/>:
          row?<Details row={row} now={now}><div className="actions">
              <a href={'#edit/'+id}>Редактировать паспорт</a>
              <a href={'#client/'+id}>Клиентский вид</a>
              {row.owner.company && <a href={'#fleet/'+row.owner.id}>Ссылка автопарка</a>}
              <button onClick={()=>{
                const history=document.getElementById('work-history')
                history?.focus({preventScroll:true})
                history?.scrollIntoView()
              }}>ТО и ремонт ↓</button>
            </div>
            <Appointment key={row.p.history.filter(w=>w.kind===kinds[1]).length} {...{row,now,update}}/>
            <div id="work-history" tabIndex={-1}><History {...{p:row.p,now,update}}/></div></Details>:<p>Паспорт не найден</p>}
      </div>}
    </main>
  </>
}
createRoot(document.getElementById('root')!).render(<App/>)
