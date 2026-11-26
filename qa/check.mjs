import assert from 'node:assert/strict'
import {chromium} from '@playwright/test'

const browser=await chromium.launch({channel:'chrome',args:process.env.SOFTWARE_WEBGL?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]})
const url=process.env.PREVIEW_URL??'http://127.0.0.1:5174/'
try {
  for(const mobile of [false,true]){
    const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile})
    const page=await context.newPage()
    page.setDefaultTimeout(18000)
    const errors=[]
    const submissions=[]
    page.on('pageerror',error=>errors.push(error.message))
    page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
    page.on('request',request=>{if(request.method()==='POST')submissions.push(request.url())})
    await page.goto(url)
    await page.locator('h1').waitFor()
    await page.waitForFunction(()=>document.fonts.status==='loaded')
    await page.waitForTimeout(2400)
    assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth))
    if(mobile) assert(await page.evaluate(()=>document.querySelector(".hero-image").getBoundingClientRect().top-document.querySelector(".hero-guide").getBoundingClientRect().bottom>=12),"Hero guide should clear the illustration")

    assert.equal(await page.locator('main').getByText('Даниил Троянов').count(),0)
    assert.equal(await page.locator('footer').getByText('Даниил Троянов').count(),1)
    assert.equal(await page.locator('footer .developer a').count(),4)
    await page.screenshot({path:`qa/${mobile?'mobile':'desktop'}.png`})
    if(!mobile){
      const model=page.locator('.model')
      await model.scrollIntoViewIfNeeded()
      await model.locator('canvas').waitFor()
      await page.waitForTimeout(650)
      const y=await page.evaluate(()=>scrollY)
      const canvas=model.locator('canvas')
      await page.waitForTimeout(650)
      const angle=Number(await canvas.getAttribute('data-orbit'))
      const moved=delta=>page.waitForFunction(([initial,change])=>{
        const orbit=Number(document.querySelector('.model canvas').dataset.orbit)
        return change ? Math.abs(orbit-initial)>.15 : Math.abs(orbit-initial)<.02
      },[angle,delta])
      await page.evaluate(y=>window.scrollTo(0,y+155),y)
      await moved(true)
      await page.evaluate(y=>window.scrollTo(0,y),y)
      await moved(false)
      await canvas.screenshot({path:'qa/cart.png'})
    }
    await page.getByRole('button',{name:'Следующий формат'}).click()
    await page.waitForTimeout(500)
    assert(await page.locator('.track').evaluate(el=>el.scrollLeft>0))
    if(!mobile){
      const track=page.locator('.track')
      const previous=await track.evaluate(el=>el.scrollLeft)
      const box=await track.boundingBox()
      await page.mouse.move(box.x+box.width*.72,box.y+box.height/2)
      await page.mouse.down()
      await page.mouse.move(box.x+box.width*.43,box.y+box.height/2,{steps:8})
      await page.mouse.up()
      assert(await track.evaluate(el=>el.scrollLeft)>previous,'Mouse drag should advance the gallery')
    }
    await page.locator('.hero-guide').click()
    const steps=page.locator('#steps')
    const second=steps.getByRole('button',{name:/Согласуем формат/})
    const first=steps.getByRole('button',{name:/Расскажи о вечеринке/})
    const third=steps.getByRole('button',{name:/Бар приедет к тебе/})
    const aim=async(button)=>{
      await page.waitForFunction(()=>!document.documentElement.classList.contains("lenis-scrolling"))

      await button.evaluate(el=>window.scrollTo(0,scrollY+el.closest('li').getBoundingClientRect().top-innerHeight*.66))
      await page.waitForFunction(el=>el.getAttribute('aria-pressed')==='true',await button.elementHandle())
    }
    await page.waitForTimeout(850)
    await aim(first)
    await aim(second)
    const film=steps.locator('.step-visual')
    const filmCta=steps.getByRole('link',{name:'Обсудить мероприятие'})
    assert(!(await filmCta.isVisible()),'Closing CTA should wait for the handoff')
    const frame=steps.locator('.step-picture[data-current=true] canvas')
    await frame.waitFor()
    const initial=Number(await frame.getAttribute('data-frame'))
    const initialCamera=await frame.evaluate(el=>getComputedStyle(el).transform)
    const scroll=await page.evaluate(()=>scrollY)
    const samples=await frame.evaluate(async canvas=>{
      const start=scrollY
      const samples=[]
      for(let i=1;i<=12;i++){
        window.scrollTo(0,start+i*8)
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
        samples.push(Number(canvas.dataset.frame))
      }
      return samples
    })
    assert.equal(await second.getAttribute('aria-pressed'),'true')
    assert(new Set(samples).size>=8,'Continuous scroll should advance through intermediate frames')
    assert(samples.at(-1)>initial+5,'Scroll should advance the shot')
    assert.notEqual(await frame.evaluate(el=>getComputedStyle(el).transform),initialCamera,'Scroll should move the camera')
    await page.waitForTimeout(580)
    await page.screenshot({path:`qa/film-pour-${mobile?'mobile':'desktop'}.png`})
    await page.evaluate(y=>window.scrollTo(0,y),scroll)
    await page.waitForFunction(([canvas,start,matrix])=>Math.abs(Number(canvas.dataset.frame)-start)<.1&&getComputedStyle(canvas).transform===matrix,[await frame.elementHandle(),initial,initialCamera])
    for(const [boundary,layer] of [[second,1],[third,2]]){
      const edge=await boundary.evaluate(el=>scrollY+el.closest('li').getBoundingClientRect().top-innerHeight*.72)
      const incoming=steps.locator('.step-picture').nth(layer)
      const outgoing=steps.locator('.step-picture').nth(layer-1)
      const waitMix=async(low,high)=>page.waitForFunction(([el,low,high])=>{
        const mix=Number(getComputedStyle(el).opacity)
        return mix>low&&mix<high
      },[await incoming.elementHandle(),low,high])
      await page.evaluate(y=>window.scrollTo(0,y-15),edge)
      await waitMix(.03,.47)
      const before=Number(await incoming.evaluate(el=>el.style.opacity))
      assert.equal(await outgoing.evaluate(el=>el.style.opacity),'1')
      await page.evaluate(y=>window.scrollTo(0,y+15),edge)
      await waitMix(.53,.97)
      const after=Number(await incoming.evaluate(el=>el.style.opacity))
      assert(after>before)
      await page.evaluate(y=>window.scrollTo(0,y-15),edge)
      await waitMix(.03,.47)
      assert.equal(Number(await incoming.evaluate(el=>el.style.opacity)),before)
    }
    await aim(third)
    await aim(second)
    if(mobile)await first.tap()
    else {await first.focus();await page.keyboard.press('Enter')}
    assert.equal(await first.getAttribute('aria-pressed'),'true')
    assert.match(await steps.locator('.step-picture[data-current=true] > img').getAttribute('src'),/setup-poster\.webp$/)
    await third.click()
    assert.equal(await third.getAttribute('aria-pressed'),'true')
    assert.match(await steps.locator('.step-picture[data-current=true] > img').getAttribute('src'),/serve-poster\.webp$/)
    await page.waitForFunction(el=>Number(el.style.getPropertyValue('--film-progress'))>.94,await film.elementHandle())
    assert(Number(await frame.getAttribute('data-frame'))>22,'Manual choice should play through the scene')
    await filmCta.waitFor()
    assert(await filmCta.evaluate(link=>link.getBoundingClientRect().top>=link.closest('.step-screen').querySelector('.step-visual').getBoundingClientRect().bottom),'Booking CTA must stay outside the shot')
    if(mobile) {
      assert(await frame.evaluate(canvas=>{
        const box=canvas.getBoundingClientRect()
        const stage=canvas.closest('.step-visual').getBoundingClientRect()
        const fit=Math.min(canvas.clientWidth/canvas.width,canvas.clientHeight/canvas.height)
        const imageWidth=canvas.width*fit*box.width/canvas.clientWidth
        const imageHeight=canvas.height*fit*box.height/canvas.clientHeight
        const left=box.x+(box.width-imageWidth)/2
        const top=box.y+(box.height-imageHeight)/2
        // The source area contains both hands and the glass throughout the handoff.
        return getComputedStyle(canvas).objectFit==='contain'&&
          left+imageWidth*.38>=stage.left&&left+imageWidth*.86<=stage.right&&
          top+imageHeight*.30>=stage.top&&top+imageHeight*.72<=stage.bottom
      }),'Mobile camera should keep the handoff inside the visible frame')
      await film.screenshot({path:'qa/film-handoff-mobile.png'})
    }
    await page.screenshot({path:`qa/steps-${mobile?'mobile':'desktop'}.png`})
    if(mobile) await page.screenshot({path:'qa/film-booking-mobile.png'})
    await page.waitForFunction(()=>!document.documentElement.classList.contains('lenis-scrolling'))
    await page.evaluate(()=>window.dispatchEvent(new WheelEvent('wheel')))
    await third.evaluate(el=>{
      const row=el.closest('li').getBoundingClientRect()
      window.scrollTo(0,scrollY+row.top+row.height*.62-innerHeight*.72)
    })
    await filmCta.waitFor({state:'hidden'})
    await third.click()
    await filmCta.waitFor()
    await filmCta.click()
    await page.waitForTimeout(800)
    const form=page.locator('form')
    await form.locator('[name=name]').fill('Демо')
    await form.locator('[name=phone]').fill('abc')
    assert.equal(await form.locator('[name=phone]').evaluate(el=>el.validity.patternMismatch),true)
    await form.locator('[name=phone]').fill('+7 (700) 000-00-00')
    await form.locator('[name=date]').fill('2027-01-17')
    await form.locator('[name=guests]').fill('30')
    await form.locator('select').selectOption({label:'Корпоратив'})
    await form.getByRole('button',{name:'Показать заявку'}).click()
    await form.getByRole('heading',{name:'Предпросмотр заявки'}).waitFor()
    assert.deepEqual(submissions,[])
    await page.getByRole('button',{name:'Мини-игра «За стойкой»'}).click()
    const game=page.getByRole('dialog')
    await game.waitFor()
    if(mobile){
      const right=game.getByRole('button',{name:'Идти вправо'})
      const box=await right.boundingBox()
      const cdp=await context.newCDPSession(page)
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]})
      await game.getByText('Ты у стойки.',{exact:false}).waitFor()
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      await game.getByRole('button',{name:'Налить'}).tap()
    } else {
      await page.keyboard.press('Space')
      await page.locator('[data-pose=jump]').waitFor()
      await page.keyboard.down('KeyD')
      await game.getByText('Ты у стойки.',{exact:false}).waitFor()
      await page.keyboard.up('KeyD')
      await page.keyboard.press('KeyE')
    }
    await game.getByText('Бокал готов.',{exact:false}).waitFor()
    await page.waitForTimeout(700)
    if(mobile)await game.getByRole('button',{name:'Подать'}).tap()
    else await page.keyboard.press('KeyE')
    await game.getByText('Первая смена закрыта!',{exact:false}).waitFor()
    await game.screenshot({path:`qa/game-${mobile?'mobile':'desktop'}.png`})
    await game.getByRole('button',{name:'Сыграть ещё'}).click()
    await game.getByText('Иди вправо',{exact:false}).waitFor()
    if(mobile)await game.getByRole('button',{name:'Выйти из игры'}).tap()
    else await page.keyboard.press('Escape')
    await game.waitFor({state:'hidden'})
    console.log('Gallery, booking steps, form, and game passed', mobile ? 'mobile' : 'desktop')
    assert.deepEqual(errors,[])
    await context.close()
    console.log(mobile?'390×844 touch passed':'1440×900 desktop passed')
  }
  for(const reducedMotion of ['reduce','no-preference']){
    const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion})
    if(reducedMotion==='no-preference')await page.addInitScript(()=>{
      const getContext=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(type,...args){return /^webgl/.test(type)?null:getContext.call(this,type,...args)}
    })
    await page.goto(url)
    await page.locator('.model').scrollIntoViewIfNeeded()
    await page.waitForTimeout(600)
    assert.equal(await page.locator('.model canvas').count(),0)
    assert(await page.locator('.photo-caption').isVisible())
    await page.close()
  }
  console.log('Reduced motion and unavailable WebGL passed')
} finally {await browser.close()}
