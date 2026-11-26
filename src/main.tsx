import React, {useEffect, useRef, useState} from 'react'
import {createRoot} from 'react-dom/client'
import gsap from 'gsap'
import {ScrollTrigger} from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import '@fontsource-variable/oswald'
import '@fontsource-variable/manrope'
import './style.css'
import contacts from './contacts.json'
import {Game} from './game'
import {FilmFrames,filmTitles,mountFilm} from './step-film'

gsap.registerPlugin(ScrollTrigger)
const asset = import.meta.env.BASE_URL+'assets/'
const types = ['День рождения', 'Корпоратив', 'Частная вечеринка', 'Свадьба', 'Фестиваль', 'Открытие']
const pictures = ['event','pour','event','pour','event','pour']
const fields = [['name','Имя','text'],['phone','Телефон','tel'],['date','Дата','date'],['guests','Число гостей','number']] as const
const steps = [
  {title:'Расскажи о вечеринке', description:'Укажи дату, формат и число гостей. Если место уже выбрано, добавь его в комментарии.'},
  {title:'Согласуем формат', description:'Обсудим напитки, место для стойки и стоимость под твоё мероприятие.'},
  {title:'Бар приедет к тебе', description:'Привезём стойку и оборудование. Бармен соберёт бар и будет работать с гостями.'},
]
const Logo = ({round = false}: {round?: boolean}) => <img className={round ? 'round-logo' : 'wordmark'} src={asset+'branding/'+(round?'round.png':'wordmark-crop.png')} alt={round?'Community Bar Arbat':'Community Bar — Created by Fire Bat Brewing Co.'}/>

function App() {
  const page = useRef<HTMLDivElement>(null)
  const heroImage = useRef<HTMLImageElement>(null)
  const [loading, setLoading] = useState(0)
  const [step,setStep] = useState(0)
  const stepList = useRef<HTMLOListElement>(null)
  const chooseFrame = useRef<(index:number)=>void>(setStep)
  const stepVisual = useRef<HTMLDivElement>(null)
  const model = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const preview = useRef<HTMLDivElement>(null)
  const drag = useRef<{x:number; left:number}|null>(null)
  const [request,setRequest] = useState<FormData|null>(null)
  const [progress,setProgress] = useState(0)

  useEffect(() => {
    let active = true
    const advance = () => {if (active) setLoading(value => Math.min(2,value+1))}
    const timeout = window.setTimeout(() => {if (active) setLoading(2)},2800)
    void heroImage.current?.decode().then(advance,advance)
    void document.fonts.ready.then(advance,advance)
    return () => {active=false;clearTimeout(timeout)}
  },[])

  useEffect(() => {
    const motion = gsap.matchMedia()
    motion.add('(prefers-reduced-motion: no-preference)', () => {
      const lenis = new Lenis({anchors: true})
      const tick = (time:number) => lenis.raf(time*1000)
      lenis.on('scroll',ScrollTrigger.update)
      gsap.ticker.add(tick)
      gsap.from('.letter',{yPercent:105,rotate:5,duration:1,stagger:.035,ease:'power4.out'})
      gsap.timeline()
        .from('.hero-image',{xPercent:16,opacity:0,duration:1.35,ease:'expo.out'})
        .from('.stamp',{scale:.5,rotate:-24,opacity:0,duration:.68,ease:'back.out(1.5)'},.36)
        .from('.hero-ring',{scale:.82,opacity:0,duration:1.2,ease:'power2.out'},.1)
      const heroArt = page.current!.querySelector('.hero-art')!
      const hero = page.current!.querySelector('.hero')!
      const panX = gsap.quickTo(heroArt,'x',{duration:.85,ease:'power3.out'})
      const panY = gsap.quickTo(heroArt,'y',{duration:.85,ease:'power3.out'})
      const pan = (event: Event) => {
        const pointer=event as PointerEvent
        if (pointer.pointerType!=='mouse') return
        const rect=hero.getBoundingClientRect()
        panX((pointer.clientX/rect.width-.5)*23)
        panY(((pointer.clientY-rect.top)/rect.height-.5)*16)
      }
      const reset = () => {panX(0);panY(0)}
      hero.addEventListener('pointermove',pan)
      hero.addEventListener('pointerleave',reset)
      gsap.from('.hero-copy > *:not(h1)',{y:18,opacity:0,duration:.8,delay:.3,stagger:.08})
      gsap.timeline({scrollTrigger:{trigger:'.stage',start:'top top',end:'bottom bottom',scrub:.65}})
        .to('.hero-image',{xPercent:-6,yPercent:9,scale:1.12,ease:'none'},0)
        .fromTo('.story-photo',{scale:1.14},{scale:1,ease:'none'},.35)
      gsap.utils.toArray<HTMLElement>('.reveal').forEach(el =>
        gsap.from(el,{y:36,opacity:0,duration:.85,ease:'power3.out',scrollTrigger:{trigger:el,start:'top 94%'}}))
      return () => {hero.removeEventListener('pointermove',pan);hero.removeEventListener('pointerleave',reset);gsap.ticker.remove(tick);lenis.destroy()}
    }, page)
    motion.add('(min-width: 761px) and (prefers-reduced-motion: no-preference)', () => {
      let active = true
      let dispose: (()=>void)|undefined
      const container = model.current!
      const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return
        observer.disconnect()
        import('./scene').then(({mountCart}) => {
          if (active) dispose = mountCart(container)
        }).catch(() => {})
      },{rootMargin:'450px'})
      observer.observe(container)
      return () => {active=false;observer.disconnect();dispose?.()}
    })
    return () => motion.revert()
  },[])

  useEffect(() => {
    const list = stepList.current!
    const screen = stepVisual.current!
    const ending = screen.parentElement!
    const rows = [...list.children]
    const motion = gsap.matchMedia()
    const clamp = gsap.utils.clamp(0,1)
    let index = -1
    let pending = 0

    motion.add({animate:'(prefers-reduced-motion: no-preference)',still:'(prefers-reduced-motion: reduce)'},context => {
      const {animate} = context.conditions!
      const film = animate ? mountFilm(screen) : undefined
      let preview: gsap.core.Tween|undefined
      let manualSelection=false
      let cameraPosition = 0
      const moveCamera = (position:number) => {
        cameraPosition=position
        screen.style.setProperty('--reel-camera',position.toFixed(4))
      }

      const seek = (shot: number, progress: number) => {
        film?.seek(shot,progress)
        screen.style.setProperty('--film-progress',String(progress))
        screen.style.setProperty('--reel-progress',String((shot+progress)/rows.length))
        const reveal=shot===rows.length-1?clamp((progress-.87)/.13):0
        ending.style.setProperty('--booking-reveal',String(reveal))
        ending.toggleAttribute('data-booking-ready',reveal>.08)
      }
      const sync = () => {
        pending=0
        const cue=innerHeight*.72
        const rects=rows.map(row=>row.getBoundingClientRect())
        const next=rects.reduce((current, rect, i)=>rect.top<=cue+(i<=index?10:-10)?i:current,0)
        if(manualSelection)return
        if(next!==index){
          index=next
          setStep(next)
        }
        const rect=rects[next]
        const position=clamp((cue-rect.top)/rect.height)
        seek(next,animate?position:1)
        if (!film) return
        const start=rects[0].top
        moveCamera(clamp((cue-start)/(rects[rects.length-1].bottom-start)))
        const incoming=rects.findIndex((item,i)=>i>0&&Math.abs(item.top-cue)<.17*Math.min(item.height,rects[i-1].height))
        if(incoming<0){film.compose(next);return}
        const outgoing=rects[incoming-1]
        const arrival=rects[incoming]
        const overlap=.17*Math.min(outgoing.height,arrival.height)
        const blend=clamp(.5+(cue-arrival.top)/(2*overlap))
        film.seek(incoming-1,clamp((cue-outgoing.top)/outgoing.height))
        film.seek(incoming,clamp((cue-arrival.top)/arrival.height))
        film.compose(incoming,blend*blend*(3-2*blend),incoming-1)
      }
      const schedule=()=>{if(!pending)pending=requestAnimationFrame(sync)}
      const resumeScroll=()=>{
        if(!manualSelection)return
        manualSelection=false
        preview?.kill()
        schedule()
      }
      const onScrollKey=(event:KeyboardEvent)=>{
        if(['ArrowDown','ArrowUp','PageDown','PageUp','Home','End'].includes(event.code)||
          (event.code==='Space'&&event.target instanceof Element&&!event.target.closest('button,a,input,select,textarea')))resumeScroll()
      }
      const onScrollbar=(event:PointerEvent)=>{
        if(event.clientX>=document.documentElement.clientWidth)resumeScroll()
      }
      chooseFrame.current=next=>{
        preview?.kill()
        manualSelection=true
        index=next
        setStep(next)
        seek(next,animate?0:1)
        if(film){
          const previous=film.current()
          const background=previous===next?undefined:previous
          film.compose(next,background===undefined?1:0,background)
          const cameraStart=cameraPosition
          const playhead={progress:0}
          preview=gsap.to(playhead,{progress:1,duration:1.55,ease:'none',onUpdate:()=>{
            seek(next,playhead.progress)
            const blend=clamp(playhead.progress*7)
            const cameraTarget=(next+playhead.progress)/rows.length
            const settle=blend*blend*(3-2*blend)
            moveCamera(gsap.utils.interpolate(cameraStart,cameraTarget,settle))
            film.compose(next,background===undefined?1:blend,blend===1?undefined:background)
          }})
        }
      }
      sync()
      window.addEventListener('scroll',schedule,{passive:true})
      window.addEventListener('resize',schedule)
      window.addEventListener('wheel',resumeScroll,{passive:true})
      window.addEventListener('touchmove',resumeScroll,{passive:true})
      window.addEventListener('keydown',onScrollKey)
      window.addEventListener('pointerdown',onScrollbar)
      return ()=>{
        preview?.kill()
        film?.dispose()
        screen.style.removeProperty('--reel-camera')
        window.removeEventListener('scroll',schedule)
        window.removeEventListener('resize',schedule)
        window.removeEventListener('wheel',resumeScroll)
        window.removeEventListener('touchmove',resumeScroll)
        window.removeEventListener('keydown',onScrollKey)
        window.removeEventListener('pointerdown',onScrollbar)
        cancelAnimationFrame(pending)
        pending=0
      }
    },screen)
    return ()=>motion.revert()
  },[])

  useEffect(() => {
    const target=document.getElementById(location.hash.slice(1))
    if(!target)return
    const frame=requestAnimationFrame(()=>target.scrollIntoView())
    return ()=>cancelAnimationFrame(frame)
  },[])

  useEffect(() => {if (request) preview.current?.focus()},[request])

  function slide(direction:number) {
    const el = track.current!
    el.scrollBy({left:direction*(el.firstElementChild!.getBoundingClientRect().width+16),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  }

  return <div ref={page} className="site">
    <a className="skip" href="#main">К содержанию</a>
    <header className="header wrap" id="top">
      <a href="#top" className="brand"><Logo/></a>
      <nav aria-label="Навигация"><a href="#about">О мини-баре</a><a href="#events">Мероприятия</a><a href="#steps">Как это работает</a></nav>
      <a className="button outline nav-cta" href="#booking">Заказать бар <span aria-hidden="true">↗</span></a>
    </header>
    <main id="main">
      <div className="stage">
        <section className="hero">
          <div className="wrap hero-inner">
            <div className="hero-copy">
              <div className="meta"><i/> ВЫЕЗДНОЙ БАР <b>·</b> АЛМАТЫ</div>
              <h1 aria-label="Community Mini Bar">{['COMMUNITY','MINI BAR'].map(line=><span className="title-line" aria-hidden="true" key={line}>{[...line].map((letter,i)=><span className="letter" key={i}>{letter===' '?'\u00a0':letter}</span>)}</span>)}</h1>
              <h2>МАЛЕНЬКИЙ БАР.<br/>БОЛЬШОЙ ДВИЖ.</h2>
              <p>Выездной бар в Алматы. Привезём стойку,<br className="desktop"/> оборудование и бармена на твою вечеринку.</p>
              <div className="actions"><a className="button primary" href="#booking">Заказать мини-бар <span aria-hidden="true">↗</span></a><a className="button hero-guide" href="#steps"><span className="guide-icon" aria-hidden="true">↓</span> Как это работает</a></div>
            </div>
            <div className="hero-art">
              <div className="target" aria-hidden="true"><span>+</span><span>+</span><span>+</span><span>+</span></div>
              <div className="hero-ring" aria-hidden="true"/>
              <div className="hero-image"><img ref={heroImage} fetchPriority="high" src={asset+'images/hero.webp'} alt="Бармен поднимает бокал у мобильной стойки Community"/><span className="hero-logo"><Logo round/></span></div>
              <div className="stamp" aria-hidden="true"><span>COMMUNITY</span><strong>ON<br/>TOUR</strong><span>ALMATY • KZ</span></div>
            </div>
            <div className="hero-bottom"><a href="#about"><span aria-hidden="true">↓</span> ЛИСТАЙ ДАЛЬШЕ</a><span>КОНЦЕПТ-ВИЗУАЛИЗАЦИЯ</span></div>
            {loading<2&&<div className="loading-glass" role="progressbar" aria-label="Загрузка обложки" aria-valuemin={0} aria-valuemax={2} aria-valuenow={loading}><span style={{height:loading*50+'%'}}/></div>}
          </div>
        </section>
        <section className="story" id="about">
          <div className="wrap story-inner">
            <div className="story-copy reveal">
              <div className="meta"><i/> О МИНИ-БАРЕ</div>
              <h2>МЫ УМЕНЬШИЛИ БАР.<br/><em>НО НЕ АТМОСФЕРУ.</em></h2>
              <p>Привозим компактную стойку, оборудование и бармена прямо на мероприятие.</p>
              <ul className="specs"><li>Стальная стойка на колёсах</li><li>Два крана</li><li>Бармен на площадке</li></ul>
              <Game/>
            </div>
            <figure className="story-figure">
              <div className="model" ref={model}>
                <img className="story-photo" loading="lazy" src={asset+'images/pour.webp'} alt="Концепт бара. Бармен наливает напиток из крана"/>
              </div>
              <figcaption><span className="photo-caption">КОНЦЕПТ / COMMUNITY MINI BAR</span><span className="model-caption">3D-КОНЦЕПТ / ЛИСТАЙ ДЛЯ ОБЗОРА ↻</span></figcaption>
            </figure>
          </div>
        </section>
      </div>
      <section className="events" id="events">
        <div className="wrap">
          <div className="section-top reveal"><div><div className="meta"><i/> ФОРМАТЫ</div><h2>ЛЮБОЕ МЕСТО.<br/><em>ТВОЯ ВЕЧЕРИНКА.</em></h2></div>
          <div className="gallery-controls"><button onClick={()=>slide(-1)} aria-label="Предыдущий формат">←</button><button onClick={()=>slide(1)} aria-label="Следующий формат">→</button></div></div>
          <div className="track" ref={track} tabIndex={0} aria-label="Галерея форматов" onScroll={e=>{
            const el=e.currentTarget
            setProgress(el.scrollLeft/Math.max(1,el.scrollWidth-el.clientWidth))
          }} onPointerDown={e=>{
            if(e.pointerType!=='mouse'||e.button!==0)return
            drag.current={x:e.clientX,left:e.currentTarget.scrollLeft}
            e.currentTarget.setPointerCapture(e.pointerId)
          }} onPointerMove={e=>{if(drag.current)e.currentTarget.scrollLeft=drag.current.left+drag.current.x-e.clientX}}
          onLostPointerCapture={()=>{drag.current=null}}>
            {types.map((type,i)=><figure key={type} className="event-card"><img loading="lazy" draggable={false} style={{objectPosition:[ '27% center','65% center','86% center','20% center','48% center','92% center'][i]}} src={asset+'images/'+pictures[i]+'.webp'} alt=""/><figcaption>{type}</figcaption></figure>)}
          </div>
          <div className="gallery-note"><span className="gallery-progress"><span style={{width:(28+progress*72)+'%'}}/></span><span>КОНЦЕПТЫ МЕРОПРИЯТИЙ</span></div>
        </div>
      </section>
      <section className="steps" id="steps" aria-labelledby="steps-heading">
        <div className="wrap">
          <div className="step-intro reveal">
            <div><div className="meta"><i/> КАК ЭТО РАБОТАЕТ</div>
            <h2 id="steps-heading">ОТ ЗАЯВКИ<br/>ДО <em>ВЕЧЕРИНКИ.</em></h2></div>
            <p>Ты выбираешь повод и место. Мы берём на себя бар.</p>
          </div>
          <div className="step-layout">
            <div>
              <ol className="step-list" ref={stepList} aria-label="Этапы заказа">
                {steps.map(({title,description},i)=><li key={title}>
                  <button type="button" className="step-button" aria-pressed={step===i} aria-controls="step-visual" onClick={()=>chooseFrame.current(i)}>
                    <span className="step-number" aria-hidden="true">0{i+1}</span>
                    <span><strong>{title}</strong><small>{description}</small></span>
                    <span className="step-arrow" aria-hidden="true">{step===i?'↗':'→'}</span>
                  </button>
                </li>)}
              </ol>
            </div>
            <div className="step-screen">
              <div className="step-visual" id="step-visual" ref={stepVisual}>
              <FilmFrames step={step}/>
              <div className="step-shot-label" aria-hidden="true"><span>{filmTitles[step]}</span><strong>0{step+1} / 03</strong></div>
              <div className="film-progress" aria-hidden="true"/>
              </div>
              <div className="film-ending">
                <a className="button primary step-cta" href="#booking">Обсудить мероприятие <span aria-hidden="true">↗</span></a>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="booking" id="booking">
        <div className="wrap booking-inner">
          <div className="booking-copy reveal"><div className="meta"><i/> ЗАЯВКА</div><h2>НЕ ИДИ В БАР.<br/><em>БАР ПРИЕДЕТ<br/>К ТЕБЕ.</em></h2><p className="booking-pitch">Расскажи о мероприятии, чтобы собрать заявку на выездной бар.</p><img className="booking-portrait" loading="lazy" src={asset+'character/portrait.webp'} alt="Вымышленный бармен Community"/></div>
          <form onSubmit={e=>{e.preventDefault();setRequest(new FormData(e.currentTarget))}}>
            <h3>Заказать мини-бар</h3><p id="demo-note">Тестовая форма. Данные остаются на этой странице.</p>
            <div className="form-grid">{fields.map(([name,label,type])=><label key={name}>{label}<input required name={name} type={type} min={type==='number'?1:undefined} autoComplete={type==='tel'?'tel':name==='name'?'name':undefined} pattern={type==='tel'?String.raw`[+0-9\(\) .\-]{7,24}`:undefined} placeholder={name==='name'?'Как к тебе обращаться?':type==='tel'?'+7 700 000 00 00':type==='number'?'Например, 30':undefined}/></label>)}
              <label className="full">Тип мероприятия<select name="type" required defaultValue=""><option value="" disabled>Выбери формат</option>{types.map(t=><option key={t}>{t}</option>)}<option>Другой формат</option></select></label>
              <label className="full">Комментарий <span>· необязательно</span><textarea name="comment" rows={3} placeholder="Место, время или пожелания"/></label>
            </div><button className="button primary" type="submit" aria-describedby="demo-note">Показать заявку <span aria-hidden="true">↗</span></button>
            {request&&<div className="preview" ref={preview} tabIndex={-1}><h4>Предпросмотр заявки</h4><dl>{[...fields.map(([n,l])=>[n,l]),['type','Формат'],['comment','Комментарий']].filter(([n])=>request.get(n)).map(([n,l])=><React.Fragment key={n}><dt>{l}</dt><dd>{String(request.get(n))}</dd></React.Fragment>)}</dl><button type="button" className="text-button" onClick={e=>{const form=e.currentTarget.form;setRequest(null);form?.querySelector('input')?.focus()}}>Вернуться к полям ↑</button></div>}
          </form>
        </div>
      </section>
    </main>
    <footer><div className="wrap footer-inner"><div className="footer-brand"><Logo round/><div><Logo/><p>Алматы, Казахстан · 18+</p></div></div><div className="developer"><strong>Разработка сайта</strong><p>{contacts.developer.name}</p><div><a href={contacts.developer.tel}>Телефон</a><a href={contacts.developer.whatsapp}>WhatsApp</a><a href={contacts.developer.telegram}>Telegram</a><a href={'mailto:'+contacts.developer.email}>Email</a></div></div><a className="top-link" href="#top" aria-label="Наверх">↑</a></div></footer>
  </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
