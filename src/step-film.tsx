export const filmTitles = ['Бармен выкатывает стойку', 'Наполняем бокал', 'Подаём гостю']
const shots = ['setup','pour','serve']
const source = (shot:string, kind:string) => import.meta.env.BASE_URL+'assets/film/'+shot+'-'+kind+'.webp'
const width = 576
const height = 384
const lastFrame = 24

export function FilmFrames({step}: {step:number}) {
  return shots.map((shot,i)=><div className="step-picture" key={shot} data-current={step===i} aria-hidden="true">
    <img loading="lazy" src={source(shot,'poster')} alt=""/>
  </div>)
}

export function mountFilm(screen: HTMLDivElement) {
  const panels = [...screen.querySelectorAll<HTMLElement>('.step-picture')]
  let alive = true
  const players = panels.map((panel) => {
    const atlas = new Image()
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d',{alpha:false})
    let ready = false
    let requested = 0
    let displayed = -1

    const draw = (frame: number, alpha: number) => {
      ctx!.globalAlpha = alpha
      ctx!.drawImage(atlas, frame%5*width,Math.floor(frame/5)*height,width,height,0,0,width,height)
    }
    const render = (progress:number) => {
      requested = progress
      const frame = progress*lastFrame
      if (!ready || Math.abs(frame-displayed)<.025) return
      const first = Math.floor(frame)
      draw(first,1)
      if (first<lastFrame && first!==frame) draw(first+1,frame-first)
      displayed = frame
      canvas.dataset.frame = frame.toFixed(2)
    }
    const load = (shot:string) => {
      if (!ctx || atlas.src) return
      atlas.src = source(shot,'frames')
      void atlas.decode().then(()=>{
        if (!alive) return
        ready = true
        render(requested)
        panel.append(canvas)
      }).catch(()=>{})
    }
    return {load,render,dispose:()=>{canvas.remove();atlas.removeAttribute('src')}}
  })
  const observer = new IntersectionObserver(([entry])=>{
    if (!entry.isIntersecting) return
    players.forEach((player,i)=>player.load(shots[i]))
    observer.disconnect()
  },{rootMargin:'350px'})
  observer.observe(screen)

  let top = -1
  let below: number|undefined
  let lastMix = 1
  return {
    current:()=>lastMix>=.5 ? Math.max(0,top) : (below ?? top),
    seek:(shot:number, progress:number)=>players[shot].render(progress),
    compose:(shot:number, mix=1, background?:number)=>{
      if (shot!==top || background!==below) {
        panels.forEach((panel,i)=>{
          panel.style.opacity=i===shot || i===background ? '1' : '0'
          panel.style.zIndex=i===shot ? '2' : i===background ? '1' : '0'
        })
        top=shot
        below=background
        lastMix=1
      }
      if (mix!==lastMix) panels[shot].style.opacity=mix.toFixed(3)
      lastMix=mix
    },
    dispose:()=>{
      alive=false
      observer.disconnect()
      players.forEach(player=>player.dispose())
      panels.forEach(panel=>{panel.style.removeProperty('opacity');panel.style.removeProperty('z-index')})
    },
  }
}
