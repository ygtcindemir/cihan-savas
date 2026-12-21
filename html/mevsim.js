// Cihan Fethi • klasik script, dış bağımlılığı yok. Zaman milisaniye.
(function (root) {
  'use strict';
  const script = typeof document !== 'undefined' && document.currentScript;
  const dizin = '../mevsim/gorseller/';
  const base = script && script.src ? new URL(dizin, script.src).href : dizin;
  function sahne(id, ad, askerTonu, efekt) {
    return {ad, meydan: base + id + '-meydan.jpg', gecit: base + id + '-gecit.jpg', askerTonu, efekt};
  }
  const MEVSIMLER = {
    kis: sahne('kis', 'Kış', 'rgba(124,179,239,.13)', {tur:'kar', adet:72}),
    ilkbahar: sahne('ilkbahar', 'İlkbahar', 'rgba(255,239,165,.055)', {tur:'tac', adet:14}),
    yaz: sahne('yaz', 'Yaz öğle', 'rgba(255,188,73,.04)', {tur:'toz', adet:12}),
    sonbahar: sahne('sonbahar', 'Sonbahar', 'rgba(238,107,33,.105)', {tur:'yaprak', adet:24}),
    gece: sahne('gece', 'Gece', 'rgba(106,152,244,.12)', {
      tur:'ates', adet:16, karartma:'rgba(7,14,54,.075)',
      // Işık merkezleri, tam resmin genişlik ve yüksekliğine göre.
      meydan:[[.222,.026],[.781,.026],[.332,.155],[.666,.155]],
      gecit:[[.062,.059],[.94,.059],[.231,.393],[.771,.393]]
    }),
    yagmur: sahne('yagmur', 'Yağmur', 'rgba(73,120,154,.13)', {tur:'yagmur', adet:80, sis:3})
  };

  // Yalnızca şeffaf asker katmanına veya önbelleğe alınan sprite'a uygula.
  function askerTonuUygula(ctx, w, h, ad) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = MEVSIMLER[ad].askerTonu;
    ctx.fillRect(0,0,w,h);
    ctx.restore();
  }

  // Sabit dağılım. Sahne değişiminde de aynı zaman aynı kareyi verir.
  const kesir = n => n - Math.floor(n);
  const sin = Math.sin;
  const izler = Array.from({length:80}, (_,i) => ({
    x:kesir(.618034*i+.09), y:kesir(.414214*i+.37),
    z:kesir(.754878*i+.19), faz:6.28*kesir(.56984*i)
  }));
  const renk = ['#da511b','#ffad32','#9e2714','#f78323'];
  // Savaş boyunca aynı üç dokuyu kullan. Kare içinde gradient oluşturma.
  let ates, koz, sis;
  function doku(document,bas,son) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const c = canvas.getContext('2d'), x=128, y=128, r=128;
    const g = c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,bas);
    g.addColorStop(1,son);
    c.fillStyle = g;
    c.fillRect(x-r,y-r,2*r,2*r);
    return canvas;
  }
  function mevsimHazirla(document) {
    if (ates) return;
    ates = doku(document,'rgba(255,109,22,.48)','rgba(255,77,6,0)');
    koz = doku(document,'rgba(255,190,65,.64)','rgba(255,97,6,0)');
    sis = doku(document,'rgba(211,228,238,.15)','rgba(204,222,239,0)');
  }
  function hale(c,x,y,r,resim) {
    c.drawImage(resim,x-r,y-r,2*r,2*r);
  }
  function gece(c,w,h,t,e,s,sol,ust,en,boy) {
    c.fillStyle = e.karartma;
    c.fillRect(0,0,w,h);
    const noktalar = e[s];
    c.globalCompositeOperation = 'lighter';
    for (let i=0;i<noktalar.length;i++) {
      const x = sol+en*noktalar[i][0], y = ust+boy*noktalar[i][1];
      const u = t*8+i*27;
      const r = en*(i<noktalar.length-2 ? .047 : s==='gecit' ? .115 : .072)*(1+.08*sin(u)+.05*sin(2.43*u));
      c.globalAlpha = .53+.14*sin(2*u);
      hale(c,x,y,r,ates);
      hale(c,x,y,r*.34,koz);
    }
    c.fillStyle = '#ffba50';
    for (let i=0;i<e.adet;i++) {
      const p = izler[i], a = noktalar[i%noktalar.length];
      const k = kesir(t*(.65+p.z*.6)+p.y);
      c.globalAlpha = 1-k;
      c.fillRect(sol+en*(a[0]+k*(.009*sin(t*3+p.faz)+.016*p.x)), ust+boy*a[1]-en*k*.064, en*.003, en*.004);
    }
  }
  function yagis(c,w,h,t,e,s,ust,boy) {
    const kar = e.tur==='kar';
    if (e.sis) {
      c.save();
      c.scale(1,.18);
      for (let i=0;i<e.sis;i++) {
        const x = w*(.17+i*.34+.12*sin(t*.33+i));
        const y = ust+boy*((s==='gecit' ? .54:.228)+.01*sin(t*.65+i*4));
        hale(c,x,y/.18,w*.4,sis);
      }
      c.restore();
    }
    // İki derinlik katmanı için yalnızca iki fill / stroke.
    for (let j=0;j<2;j++) {
      c.beginPath();
      c.globalAlpha = kar ? .5+j*.24 : .27+j*.2;
      c.lineWidth = w*(.0016+j*.0009);
      c.strokeStyle = '#d7eeff';
      c.fillStyle = '#fff';
      for (let i=j;i<e.adet;i+=2) {
        const p = izler[i];
        const v = t*(kar ? .043+.038*p.z+.02*j:.58+.36*p.z+.14*j);
        const y = h*kesir(p.y+v);
        const x = w*kesir(p.x+(kar ? .047*t+.03*sin(t*1.4+p.faz):-.38*v));
        if (kar) {
          const r = w*(.0016+.0012*p.z+.001*j);
          c.moveTo(x+r,y);
          c.arc(x,y,r,0,2*Math.PI);
        } else {
          const d = h*(.01+.009*p.z+.005*j);
          c.moveTo(x,y);
          c.lineTo(x-d*.38*w/h,y+d);
        }
      }
      if (kar) c.fill(); else c.stroke();
    }
  }
  function ruzgar(c,w,h,t,e) {
    const yaprak = e.tur==='yaprak', toz = e.tur==='toz';
    const esinti = t+.41*sin(t*1.8)+.22*sin(t*.59);
    for (let i=0;i<e.adet;i++) {
      const p = izler[i], u = t*(1.6+p.z)+p.faz;
      const x = w*kesir(p.x+esinti*(.065+.075*p.z)*(yaprak?1:.4));
      const y = h*kesir(p.y+t*(toz?-.02:.038+.032*p.z)+.022*sin(u));
      const r = w*(.005+.006*p.z)*(yaprak?.96:.78);
      c.globalAlpha = toz ? .24+.17*sin(u):.72+.17*sin(u);
      c.fillStyle = yaprak ? renk[i%4] : toz ? '#fff4af' : i%2 ? '#fff0da' : '#ffb1c0';
      c.beginPath();
      c.ellipse(x,y,r,r*(.15+.45*Math.abs(sin(2*u))),u+.55*sin(u),0,Math.PI*2);
      c.fill();
    }
  }
  // Arka plan ve askerlerden sonra, HUD'dan önce. Aynı kamera dönüşümünü kullanın.
  // Yağış ekranı kaplar. Meşaleler ve sis, surların kamera dönüşümünü izler.
  function mevsimEfekti(ctx,w,h,zaman,mevsimAdi,sahneAdi='meydan',sol=0,ust=0,en=w,boy=h) {
    const secim = MEVSIMLER[mevsimAdi];
    if (!secim || !secim.efekt || w<=0 || h<=0) return;
    const e = secim.efekt, t = zaman*.001;
    const s = sahneAdi==='gecit'?'gecit':'meydan';
    ctx.save();
    if (e.tur==='ates') gece(ctx,w,h,t,e,s,sol,ust,en,boy);
    else if (e.tur==='kar'||e.tur==='yagmur') yagis(ctx,w,h,t,e,s,ust,boy);
    else ruzgar(ctx,w,h,t,e);
    ctx.restore();
  }
  Object.assign(root,{MEVSIMLER,mevsimEfekti,askerTonuUygula,mevsimHazirla});
})(globalThis);
