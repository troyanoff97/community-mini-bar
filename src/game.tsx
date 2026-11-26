import {useEffect,useRef,useState} from 'react'

export function Game(){
  const dialog=useRef<HTMLDialogElement>(null)
  const arena=useRef<HTMLDivElement>(null)
  const actor=useRef<HTMLDivElement>(null)
  const status=useRef<HTMLParagraphElement>(null)
  const launch=useRef<HTMLButtonElement>(null)
  const [mission,setMission]=useState(0)
  const keys=useRef(new Set<string>())
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
  useEffect(()=>{
    const stage=arena.current!, figure=actor.current!, panel=dialog.current!, message=status.current!
    let x=15, y=0, velocity=0, direction=1, frame=0, last=0, until=0, action='', served=0, phase=-1
    const update=(time:number)=>{
      const dt=Math.min((time-(last||time))/1000,.035)
      last=time
      const held=keys.current
      const move=Number(held.has('right'))-Number(held.has('left'))
      const running=held.has('shift')
      const limit=Math.max(15,stage.clientWidth-figure.offsetWidth-15)
      x=Math.max(15,Math.min(limit,x+move*dt*(running?305:165)))
      if(move)direction=move
      if(held.delete('jump')&&y===0)velocity=430
      if(velocity||y){y=Math.max(0,y+velocity*dt);velocity=y===0?0:velocity-1150*dt}
      const near=Math.abs(x+figure.offsetWidth/2-stage.clientWidth*.74)<Math.min(100,stage.clientWidth*.29)
      stage.dataset.near=String(near)
      if(held.delete('act')){
        if(near&&served<3){
          action=served===2?'serve':'pour'
          served=served===0?2:3
          setMission(served)
          until=time+(action==='pour'?620:520)
        } else if(!near&&served===0) {
          action='wave'
          until=time+450
        }
      }
      const next=served===0&&near?1:served
      const hints=['Иди вправо к подсвеченной стойке.','Ты у стойки. Нажми E или «Налить».','Бокал готов. Нажми E или «Подать».','Заказ подан. Первая смена закрыта!']
      const hint=next===2&&!near?'Вернись к стойке, чтобы подать бокал.':hints[next]
      if(message.textContent!==hint)message.textContent=hint
      if(next!==phase){
        phase=next
        if(next===1)setMission(1)
        if(next===0)setMission(0)
      }
      figure.dataset.pose=time<until?action:y?'jump':move?(running?'run':'walk'):'idle'
      figure.style.transform=`translate3d(${x}px,${reduced()?0:-y}px,0) scaleX(${direction})`
      frame=requestAnimationFrame(update)
    }
    const names:Record<string,string>={KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'jump',KeyE:'act',ShiftLeft:'shift',ShiftRight:'shift'}
    const down=(event:KeyboardEvent)=>{
      if(!panel.open||!names[event.code]||(event.code==='Space'&&event.target instanceof HTMLButtonElement))return
      event.preventDefault()
      if(!event.repeat)keys.current.add(names[event.code])
    }
    const up=(event:KeyboardEvent)=>{if(!['jump','act'].includes(names[event.code]))keys.current.delete(names[event.code])}
    const pause=()=>{keys.current.clear();cancelAnimationFrame(frame);last=0;if(panel.open&&!document.hidden)frame=requestAnimationFrame(update)}
    const start=()=>{
      x=15;y=0;velocity=0;direction=1;until=0;action='';served=0;phase=-1
      setMission(0)
      pause()
    }
    const close=()=>{pause();document.body.classList.remove('game-open');launch.current?.focus({preventScroll:true})}
    document.addEventListener('keydown',down)
    document.addEventListener('keyup',up)
    document.addEventListener('visibilitychange',pause)
    window.addEventListener('blur',pause)
    panel.addEventListener('close',close)
    panel.addEventListener('game-start',start)
    return ()=>{
      cancelAnimationFrame(frame)
      document.removeEventListener('keydown',down)
      document.removeEventListener('keyup',up)
      document.removeEventListener('visibilitychange',pause)
      window.removeEventListener('blur',pause)
      panel.removeEventListener('close',close)
      panel.removeEventListener('game-start',start)
      document.body.classList.remove('game-open')
    }
  },[])
  const actionLabel=mission===3?'Готово':mission===2?'Подать':'Налить'
  return <>
    <button className="game-launch" ref={launch} onClick={()=>{const panel=dialog.current!;panel.showModal();arena.current?.focus();document.body.classList.add('game-open');panel.dispatchEvent(new Event('game-start'))}}><span aria-hidden="true">✦</span> Мини-игра «За стойкой»</button>
    <dialog ref={dialog} className="game" aria-labelledby="game-title" aria-describedby="game-help">
      <div className="game-header"><h2 id="game-title">ПЕРВАЯ СМЕНА</h2><button type="button" onClick={()=>dialog.current!.close()} aria-label="Выйти из игры">×</button></div>
      <p id="game-help">Обслужи первого гостя. Подойди к стойке, налей и подай бокал.</p>
      <ol className="game-mission" aria-label="Ход смены">{['К стойке','Налить','Подать'].map((label,i)=><li key={label} data-done={i<mission} aria-current={i===mission?'step':undefined}>{label}</li>)}</ol>
      <div className="arena" ref={arena} tabIndex={0} aria-label="Игровая зона"><div className="game-cart"><img src={import.meta.env.BASE_URL+'assets/branding/round.png'} alt="Стойка Community"/></div><div className="actor" ref={actor}><img src={import.meta.env.BASE_URL+'assets/character/portrait.webp'} alt="Бармен"/><span aria-hidden="true"/></div></div>
      <p className="game-status" ref={status} role="status">Иди вправо к подсвеченной стойке.</p>
      <p className="game-keys">← → или A/D — идти · пробел — прыгнуть · E — действие</p>
      <div className="touch-controls">{[['left','←','Идти влево'],['right','→','Идти вправо'],['jump','↑','Прыжок'],['act',actionLabel,actionLabel]].map(([key,icon,label])=><button key={key} className={key==='act'?'game-action':undefined} aria-label={label} disabled={key==='act'&&mission===3}
        onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);keys.current.add(key)}}
        onLostPointerCapture={()=>{if(key==='left'||key==='right')keys.current.delete(key)}}
        onClick={e=>{if(e.detail===0)keys.current.add(key)}}
      >{icon}</button>)}
      {mission===3&&<button type="button" className="game-replay" onClick={()=>{arena.current?.focus();dialog.current?.dispatchEvent(new Event('game-start'))}}>Сыграть ещё</button>}
      </div>
    </dialog>
  </>
}
