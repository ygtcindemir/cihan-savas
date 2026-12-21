// Yalnızca test başlatıldığında yüklenir. Normal oyunun modeli ve çizim önbelleği korunur.
'use strict'
const perfCases=[
  [false,''],[true,''],[true,'kis'],[true,'gece'],[true,'yagmur']
]
const perfSettings={seed:1453,osmanli:150,dusman:100}
function perfVerdict(avg,low,hz){
  if(avg>=hz*.9&&low>=45)return 'Akıcı'
  return avg>=45?'Kabul edilebilir':'Takılıyor'
}
function perfStats(times,tick,draw,hz){
  times.sort((a,b)=>a-b)
  const n=times.length
  // rAF farklarının kayan nokta hatası tam eşikteki kararı değiştirmesin.
  const fps=list=>Number((1000*list.length/list.reduce((sum,t)=>sum+t,0)).toFixed(8))
  const avg=fps(times),low=fps(times.slice(-Math.ceil(n*.01)))
  const round=x=>Number(x.toFixed(2))
  return {valid:true,frames:n,avgFps:round(avg),low1Fps:round(low),
    p95Ms:round(times[Math.ceil(.95*n)-1]),over33:times.filter(t=>t>33).length,
    tickMs:round(tick/n),drawMs:round(draw/n),verdict:perfVerdict(avg,low,hz)}
}

// Arka planda rAF durabilir. İlk görünür karede kesintiyi işle, aralığı ölçme.
function perfFrames(step){
  return new Promise((resolve,reject)=>{
    let interrupted=document.hidden
    function visibility(){if(document.hidden)interrupted=true}
    document.addEventListener('visibilitychange',visibility)
    function frame(now){
      try{
        if(!document.hidden){
          const result=step(now,interrupted)
          interrupted=false
          if(result){
            document.removeEventListener('visibilitychange',visibility)
            resolve(result)
            return
          }
        }
        requestAnimationFrame(frame)
      }catch(error){
        document.removeEventListener('visibilitychange',visibility)
        reject(error)
      }
    }
    requestAnimationFrame(frame)
  })
}
function perfRefresh(){
  let start,prev
  const times=[]
  return perfFrames((now,interrupted)=>{
    if(start===undefined||interrupted){
      times.length=0
      start=prev=now
      return
    }
    if(now>prev)times.push(now-prev)
    prev=now
    if(now-start<1000)return
    times.sort((a,b)=>a-b)
    const mid=Math.floor(times.length/2)
    const median=times.length%2?times[mid]:(times[mid-1]+times[mid])/2
    const rate=1000/median
    return [30,60,90,120].reduce((a,b)=>Math.abs(rate-a)<=Math.abs(rate-b)?a:b)
  })
}
function perfBattle(battle,draw,hz){
  const times=[],ui={info:null,sound:false,fps:0}
  let start,prev,acc=0,tickMs=0,drawMs=0,lastFps,frames=0
  battle.begin()
  return perfFrames((now,interrupted)=>{
    if(interrupted)return {valid:false,reason:'Sekme arka plana geçti'}
    if(start===undefined)start=prev=lastFps=now
    const dt=now-prev
    const collect=prev-start>=500&&dt>0
    prev=now
    // Simülasyon aynı sabit adımlarla ilerler. Ölçülen rAF aralığı sınırlanmaz.
    acc+=dt/1000
    const before=performance.now()
    while(acc+1e-9>=STEP&&battle.state==='fight'){
      acc-=STEP
      if(battle.ready&&battle.green)battle.fire()
      battle.tick()
    }
    const after=performance.now()
    battle.events.length=0
    if(now-lastFps>=1000){
      ui.fps=Math.round(frames*1000/(now-lastFps))
      lastFps=now
      frames=0
    }
    frames++
    const paint=performance.now()
    draw(battle,ui)
    const end=performance.now()
    if(collect){
      times.push(dt)
      tickMs+=after-before
      drawMs+=end-paint
    }
    if(battle.state!=='fight'){
      if(!times.length)return {valid:false,reason:'Yeterli kare yok'}
      return perfStats(times,tickMs,drawMs,hz)
    }
  })
}
async function perfRun(draw,prepare,status){
  status('Ekran yenileme hızı ölçülüyor…')
  const hz=await perfRefresh()
  const rows=[]
  const {seed,osmanli,dusman}=perfSettings
  for(const [wide,season] of perfCases){
    const name=(wide?'Geniş':'Mevcut')+' · '+(MEVSIMLER[season]?.ad||'Varsayılan')
    const title=(rows.length+1)+' / '+perfCases.length+'   ·   '+name
    status(title+' hazırlanıyor…')
    try{
      await prepare(season)
    }catch(error){
      console.error('Sahne yüklenemedi',error)
      rows.push({name,valid:false,reason:'Sahne yüklenemedi'})
      continue
    }
    const battle=new Battle(wide,255,1,seed,'bizans',osmanli,dusman,undefined,season)
    const previous=rows[rows.length-1]
    status(title,previous&&!previous.valid?'Önceki ölçüm geçersiz · '+previous.reason:'')
    rows.push({name,...await perfBattle(battle,draw,hz)})
  }
  return {hz,...perfSettings,rows}
}

function perfDevice(){
  const ua=navigator.userAgent
    .replace(/^Mozilla\/5\.0 /,'').replace(/AppleWebKit\/\S+ \(KHTML, like Gecko\) /,'')
    .replace(/Mobile\/\S+ /,'').replace(/(Chrome|Safari)\/(\d+)\S*/g,'$1/$2')
  return {userAgent:ua.length>58?ua.slice(0,36)+'…'+ua.slice(-21):ua,
    width:screen.width,height:screen.height,dpr:devicePixelRatio,cores:navigator.hardwareConcurrency}
}
function perfCard(canvas,result,copied=false){
  const {device:d,rows,hz}=result
  const c=canvas.getContext('2d')
  const gold='#efc888',cream='#ffefd1',muted='#d9bf9b',ink='#291508'
  const colors={'Akıcı':'#92e7ab','Kabul edilebilir':'#ffd477','Takılıyor':'#ff9383'}
  function fill(x,y,w,h,color){
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
  function gradient(y,h,from,to){
    const g=c.createLinearGradient(0,y,0,y+h)
    g.addColorStop(0,from)
    g.addColorStop(1,to)
    return g
  }
  function text(value,x,y,size,color=cream,align='center',width=398,font='Arial'){
    c.font='bold '+size+'px '+font+','+(font==='Georgia'?'serif':'sans-serif')
    c.fillStyle=color
    c.textAlign=align
    c.textBaseline='middle'
    c.fillText(value,x,y,width)
  }
  function box(x,y,w,h,bg,stroke,r=6){
    c.beginPath()
    if(c.roundRect)c.roundRect(x,y,w,h,r)
    else c.rect(x,y,w,h)
    c.fillStyle=bg;c.fill()
    c.lineWidth=1;c.strokeStyle=stroke;c.stroke()
  }
  c.save()
  c.setTransform(canvas.width/432,0,0,canvas.height/768,0,0)
  fill(0,0,432,768,'#160f0b')
  box(7,7,418,754,gradient(0,768,'#39281c','#1e1511'),'#ae8252',10)
  text(result.sample?'CİHAN FETHİ   ·   ÖRNEK VERİ':'CİHAN FETHİ   ·   1453',26,31,13,gold,'left')
  text('Performans testi',25,63,28,cream,'left',275,'Georgia')
  box(307,23,99,55,'#211611','#a67a46')
  text('TAHMİNİ',356,39,11,muted)
  text(hz+' Hz',356,62,22,gold)
  text(d.userAgent,25,101,14,cream,'left',382)
  text(d.width+' × '+d.height+'   ·   DPR '+d.dpr+(d.cores?'   ·   '+d.cores+' mantıksal çekirdek':''),25,124,15,muted,'left',382)
  fill(19,144,394,1,'#89633f')
  const centers=[52,119,184,249,314,379]
  ;['Ort.','%1 alt','P95','>33 ms','Mantık','Çizim'].forEach((s,i)=>{
    text(s,centers[i],165,15,gold)
    text(i<2?'FPS':i===3?'kare':'ms',centers[i],183,13,muted)
  })
  rows.forEach((row,i)=>{
    const y=200+i*80,color=colors[row.verdict]||muted
    box(19,y,394,73,i%2?'#2c201a':'#231914','#62452e')
    fill(19,y+10,3,53,color)
    text(row.name,32,y+20,17,cream,'left',215)
    text(row.valid?row.verdict:'Geçersiz',400,y+20,16,color,'right',153)
    if(!row.valid){
      text(row.reason,32,y+51,16,'#ffb196','left')
      return
    }
    const values=[row.avgFps.toFixed(1),row.low1Fps.toFixed(1),row.p95Ms.toFixed(1),
      row.over33,row.tickMs.toFixed(2),row.drawMs.toFixed(2)]
    values.forEach((v,j)=>text(v,centers[j],y+51,j?17:19,j?cream:color,'center',58))
  })
  if(hz===30){
    text('Düşük güç modu açık olabilir, kapatıp tekrar dene',216,619,16,'#ffd477')
  }else{
    text('Kuvvetler '+result.osmanli+' / '+result.dusman+'    ·    Tohum '+result.seed,216,619,15,muted)
  }
  const invalid=rows.some(r=>!r.valid)
  text(invalid?'Geçersiz satırlar için testi tekrarla.':'Her savaşta ilk 0,5 saniye ölçüm dışında.',216,646,14,invalid?'#ffb196':muted)
  text('Mantık ve çizim süreleri kare başına ortalamadır.',216,669,14,muted)
  box(22,696,249,49,gradient(696,49,'#ffe6a5','#d69c4e'),'#ffdf96')
  text(copied?'Kopyalandı':'Sonucu kopyala',146,721,19,ink,'center',230,'Georgia')
  box(281,696,129,49,'#39291e','#aa8050')
  text('Panele dön',345,721,16,gold)
  c.restore()
}

async function runPerformanceTest(overlay,images,initialSeason){
  const surface=overlay.querySelector('canvas')
  const progress=overlay.querySelector('#progress'),share=overlay.querySelector('#share')
  const copy=overlay.querySelector('#copy'),back=overlay.querySelector('#back')
  const draw=makeView(surface,images)
  progress.hidden=false
  share.hidden=copy.hidden=back.hidden=true
  let current=null
  async function prepare(season){
    if(season===current)return
    const pair=season===initialSeason?images.slice(0,2):await Promise.all(backgrounds(season).map(loadImage))
    await draw.setSeason(season,...pair)
    current=season
  }
  function status(title,warning){
    progress.textContent=title+(warning?'\n'+warning:' · Sekmeyi açık tut')
  }
  const result=await perfRun(draw,prepare,status)
  result.device=perfDevice()
  const json=JSON.stringify(result)
  progress.hidden=true
  perfCard(surface,result)
  copy.hidden=back.hidden=false
  surface.setAttribute('aria-label',json)
  copy.onclick=async()=>{
    try{
      await navigator.clipboard.writeText(json)
      if(copy.hidden)return
      share.hidden=true
      perfCard(surface,result,true)
    }catch{
      if(copy.hidden)return
      share.value=json
      share.hidden=false
      share.focus()
      share.select()
      share.setSelectionRange(0,json.length)
    }
  }
  await new Promise(resolve=>{back.onclick=resolve})
  share.hidden=copy.hidden=back.hidden=true
  copy.onclick=back.onclick=null
  surface.removeAttribute('aria-label')
  surface.width=surface.width // Sonraki testte makeView ölçeği yeniden kurar.
}
