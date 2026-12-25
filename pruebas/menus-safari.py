# Los menús en el motor de Safari (WebKitGTK): que ninguna página corte un botón, una foto o un título.
# Chrome respeta cosas que Safari no, y en el iPhone los menús salían partidos sin que las otras pruebas lo vieran.
#   apt-get install webkit2gtk-driver xvfb
#   WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS=1 xvfb-run -a -s "-screen 0 1600x1200x24" python3 pruebas/menus-safari.py 740x380
# Tamaños útiles: 740x380 (móvil tumbado) y 390x780 (de pie; la ventana no baja de 447 de ancho).
# Deja en /tmp una captura de cada ventana (ok…) y de cada fallo (mal…).
import json,urllib.request,base64,time,sys,subprocess,os
B='http://127.0.0.1:4455'
def rq(m,p,d=None):
    r=urllib.request.Request(B+p,method=m,data=None if d is None else json.dumps(d).encode(),headers={'Content-Type':'application/json'})
    try: return json.loads(urllib.request.build_opener(urllib.request.ProxyHandler({})).open(r,timeout=120).read())['value']
    except urllib.error.HTTPError as e: print('ERR',e.read()[:400].decode()); raise
class W:
    def __init__(s,w,h):
        s.d=subprocess.Popen(['WebKitWebDriver','--port=4455'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
        v=rq('POST','/session',{'capabilities':{'alwaysMatch':{'webkitgtk:browserOptions':{'binary':'/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser','args':['--automation']}}}})
        s.s='/session/'+v['sessionId']; print(v['capabilities'].get('browserVersion'))
        s.size(w,h)
    def size(s,w,h):
        rq('POST',s.s+'/window/rect',{'width':w,'height':h}); time.sleep(.5)
        a,b=s.js('return [innerWidth,innerHeight]'); 
        rq('POST',s.s+'/window/rect',{'width':w+(w-a),'height':h+(h-b)}); time.sleep(.6); print('ventana',s.js('return [innerWidth,innerHeight]'))
    def go(s,u): rq('POST',s.s+'/url',{'url':u})
    def js(s,c,*a): return rq('POST',s.s+'/execute/sync',{'script':c,'args':list(a)})
    def shot(s,f): open(f,'wb').write(base64.b64decode(rq('GET',s.s+'/screenshot')))
    def end(s):
        try: rq('DELETE',s.s)
        finally: s.d.terminate()
def abre(w,h):
    x=W(w,h); u='file://'+os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'index.html')
    x.go(u); time.sleep(3)
    x.js("localStorage.setItem('evergrove:visita:hecha','true');localStorage.setItem('evergrove:idioma-app','\"es\"')"); x.go(u)
    for i in range(30):
        time.sleep(2)
        if x.js("return !!globalThis.Evergrove?.api && (document.getElementById('loader')?.className||'').includes('done')"): break
    time.sleep(1); return x
AB="const t=arguments[0];const b=[...document.querySelectorAll('button')].find(b=>[t].flat().includes(b.textContent.trim())&&b.getClientRects().length);b?.click();return !!b"
SIG="const b=document.querySelector('dialog[open] .mn-pie>.mn-flecha:last-child');if(!b||b.disabled||!b.getClientRects().length)return false;b.click();return true"
MAL='''const d=document.querySelector('dialog[open]');if(!d)return ['sin ventana'];const c=d.querySelector('.mn-cols');const out=[];
const D=d.getBoundingClientRect();if(D.bottom>innerHeight+1||D.top<-1||D.right>innerWidth+1||D.left<-1)out.push('VENTANA FUERA '+[D.top,D.bottom].map(Math.round));
let T=0,B=innerHeight;if(c){const r=c.getBoundingClientRect();const m=/inset\\((\\S+) (\\S+) ([\\d.]+)px/.exec(c.style.clipPath);T=r.top;B=r.bottom-(m?+m[3]:0)}
let n=0;const vis=[];for(const e of d.querySelectorAll('button,h3,h4,input,select,label,img,canvas,li,p,dt,dd,td')){if(e.closest('.mn-pie')||e.closest('.map')||/^(range|color|file|checkbox)$/.test(e.type)||getComputedStyle(e).opacity==='0')continue;const r=e.getBoundingClientRect();if(r.width<2||r.height<2||e.closest('details:not([open])>:not(summary)'))continue;const en=c&&c.contains(e);
 if(en){if(r.bottom<=T+1||r.top>=B-1)continue;n++;if(e.tagName!=='P'&&(r.top<T-2||r.bottom>B+2))out.push('CORTADO '+e.tagName+' '+(e.textContent||'').trim().slice(0,30)+' '+[r.top-T,r.bottom-B].map(Math.round))}
 else if(!c||!d.querySelector('.mn-cols')){n++;if(r.bottom>D.bottom+2&&getComputedStyle(e).position!=='absolute')out.push('SE SALE '+e.tagName+' '+(e.textContent||'').trim().slice(0,30)+' '+Math.round(r.bottom-D.bottom))}
 if((r.right>D.right+2||r.left<D.left-2)&&!e.hidden)out.push('ANCHO '+(e.textContent||'').trim().slice(0,30));
 if(e.tagName==='BUTTON'&&(!en||(r.top>=T-2&&r.bottom<=B+2)))vis.push([e,r])}
for(let i=0;i<vis.length;i++)for(let j=i+1;j<vis.length;j++){const [a,p]=vis[i],[b,q]=vis[j];if(a.contains(b)||b.contains(a))continue;const x=Math.min(p.right,q.right)-Math.max(p.left,q.left),y=Math.min(p.bottom,q.bottom)-Math.max(p.top,q.top);if(x>3&&y>3)out.push('ENCIMA '+a.textContent.trim().slice(0,20)+' / '+(b.textContent.trim()||b.getAttribute('aria-label')||'').slice(0,20))}
if(!n)out.push('PAGINA VACIA');return out.slice(0,6)'''
sz=sys.argv[1]; w=abre(*map(int,sz.split('x'))); tot=0; g=0
def recorre(nom,foto=False):
    global tot,g
    k=0
    while k<25:
        time.sleep(.55); m=w.js(MAL)
        if m: print(sz,nom,'pág',k+1,m); tot+=len(m); w.shot(f'/tmp/mal{sz[:3]}_{g}.png'); g+=1
        elif foto and k<1: w.shot(f'/tmp/ok{sz[:3]}_{nom[:9].replace(" ","")}.png')
        k+=1
        if not w.js(SIG): break
    return k
CI="document.querySelector('dialog[open] .close')?.click()"
try:
    for m in ['Mapa','Recuerdos','Crear su recuerdo','Ajustes']:
        if not w.js(AB,[m]): print('NO',m); continue
        time.sleep(1.2)
        if m=='Mapa' and w.js("const b=[...document.querySelectorAll('.mn-tabs button')].find(b=>b.textContent==='Lugares'&&b.getClientRects().length);b?.click();return !!b"): time.sleep(.6)
        print(m,recorre(m,True),'páginas')
        if m=='Ajustes':
            t=w.js("return [...document.querySelectorAll('.mn-ficha')].map(e=>e.textContent)")
            print(t)
            for x in t:
                w.js(CI); time.sleep(.4); w.js(AB,['Ajustes']); time.sleep(.8)
                w.js("[...document.querySelectorAll('.mn-ficha')].find(e=>e.textContent===arguments[0])?.click()",x); time.sleep(.7)
                print(' ',x,recorre(x,True))
        w.js(CI); time.sleep(.5)
    AJ=lambda ficha,b: (w.js(AB,['Ajustes']),time.sleep(.8),w.js("[...document.querySelectorAll('.mn-ficha')].find(e=>e.textContent===arguments[0])?.click()",ficha),time.sleep(.6),w.js(AB,[b]))
    # «Crear su recuerdo», hasta el paso n: 1 raza, 2 cómo es, 3 lápida, 4 palabras
    SG="[...document.querySelectorAll('dialog[open] button')].find(e=>e.textContent.trim()==='Siguiente').click()"
    DET="document.querySelectorAll('.lv-det-tabs button')[arguments[0]].click()"
    def PASO(n):
        w.js(AB,['Crear su recuerdo']); time.sleep(1)
        w.js("const i=[...document.querySelectorAll('dialog[open] input')].find(e=>e.type!=='file'&&e.type!=='checkbox');i.value='Brisa';i.dispatchEvent(new Event('input',{bubbles:true}))")
        for k in range(n):
            w.js(SG); time.sleep(.9)
            if k==0: w.js("[...document.querySelectorAll('.lv-razas button')].find(e=>/Husky/.test(e.textContent))?.click()"); time.sleep(.4)
    casos=[(b,(lambda a=a,b=b:AJ(a,b))) for a,b in [('Tu paseo','Cancionero'),('Tu paseo','Cuaderno de pesca'),('Tu paseo','Tus pasos'),('Copia y privacidad','Privacidad'),('Viajero','Jugar con mando'),('Viajero','Personalizar viajero')]]
    casos+=[('Ficha ejemplo',lambda:w.js("Evergrove.ui.card(Evergrove.api.memorials.parcelas('burgueira').find(p=>p.quien).quien,false)")),
     ('Ficha mia',lambda:w.js("const M=Evergrove.api.memorials,q=M.parcelas('eiras').find(p=>!p.quien);const id=M.add({name:'Brisa',species:'Perra',epitaph:'Siempre al sol.'},{x:q.x,z:q.z,yaw:q.yaw});Evergrove.ui.card(M.get(id),true)")),
     ('Su raza',lambda:PASO(1)),('Sus ojos',lambda:PASO(2)),
     ('Su color',lambda:(PASO(2),w.js(DET,1))),('Su cuerpo',lambda:(PASO(2),w.js(DET,2))),('Sus detalles',lambda:(PASO(2),w.js(DET,3))),
     ('Forma lapida',lambda:PASO(3)),('Palabras',lambda:PASO(4)),
     ('Hueco libre',lambda:(w.js("Evergrove.recuerdos.rpcPublico=async(f,a)=>f==='eg_nicho_libre'?[{nicho:a.p_quiero??0}]:[];Evergrove.panteon.comprueba();Evergrove.galeria.entra()"),time.sleep(4),w.js("const V=Evergrove.api.pantheon,n=V.list().find(n=>n.empty);V.pick(n.i);V.open(n.i)"))),
     ('Donde descansa',lambda:PASO(4)),
     ('Ficha panteon',lambda:(w.js("Evergrove.panteon.pon({name:'Brisa',species:'Gata',epitaph:'Siempre al sol.'}).then(i=>globalThis.__i=i)"),time.sleep(1),w.js("Evergrove.ui.card(Evergrove.api.memorials.get(__i),true)"))),
     ('Libro',lambda:w.js("Evergrove.cementerios.libro('burgueira')")),
     ('Panteon',lambda:(w.js("Evergrove.galeria.cambia(false);Evergrove.api.pantheon.enter({land:'oak',level:1})"),time.sleep(4),w.js(AB,['Panteón · buscar y pisos']))),
     ('Panteon redondo',lambda:(w.js("Evergrove.galeria.entra()"),time.sleep(4),w.js(AB,['Panteón · buscar y pisos'])))]
    for nom,f in casos:
        f(); time.sleep(1.3)
        if nom=='Personalizar viajero':
            ts=w.js("return [...document.querySelectorAll('.outfit-tabs>button')].map(e=>e.textContent)"); print(ts)
            for t in ts:
                w.js("[...document.querySelectorAll('.outfit-tabs>button')].find(e=>e.textContent===arguments[0])?.click()",t); time.sleep(.6); print('  traje',t,recorre('Traje'+t,True))
        else: print(nom,recorre(nom,True),w.js("return document.querySelector('dialog[open] h2')?.textContent"))
        w.js(CI); time.sleep(.4); w.js(CI); time.sleep(.4)
    print('TOTAL FALLOS',tot)
finally: w.end()
sys.exit(1 if tot else 0)
