import numpy as np, json, subprocess, sys
SR=44100
def env(n,a=0.005,d=1.2):
    t=np.arange(n)/SR; e=np.exp(-t/d); k=int(a*SR); e[:k]*=np.linspace(0,1,k); return e
def tone(f,dur,kind='piano',vel=0.6):
    n=int(dur*SR); t=np.arange(n)/SR
    if kind=='piano':
        s=sum((0.6**h)*np.sin(2*np.pi*f*(h+1)*np.sqrt(1+0.0004*(h+1)**2)*t) for h in range(8))*env(n,0.004,0.9)
    elif kind=='saw':
        s=sum(np.sin(2*np.pi*f*(h+1)*t)/(h+1) for h in range(12))*env(n,0.01,3)
        s*=np.minimum(1,(n-np.arange(n))/(0.03*SR))
    elif kind=='bass':
        s=(np.sin(2*np.pi*f*t)+0.4*np.sin(4*np.pi*f*t))*env(n,0.005,0.6)
    elif kind=='pad':
        s=sum(np.sin(2*np.pi*f*(h+1)*t+h)/(h+1)**1.5 for h in range(6))*np.minimum(1,t/0.2)*np.minimum(1,(dur-t)/0.2)
    return s*vel
def mf(m): return 440*2**((m-69)/12)
# public-domain melody (Beethoven, Ode to Joy), beats
mel=[64,64,65,67,67,65,64,62,60,60,62,64,64,62,62, 64,64,65,67,67,65,64,62,60,60,62,64,62,60,60]
dur=[1,1,1,1,1,1,1,1,1,1,1,1,1.5,.5,2, 1,1,1,1,1,1,1,1,1,1,1,1,1.5,.5,2]
chords=[[48,52,55],[43,47,50],[48,52,55],[43,47,50],[48,52,55],[43,47,50],[48,52,55],[43,47,50]]
def render(style,bpm=110):
    beat=60/bpm; total=sum(dur)*beat+2; out=np.zeros(int(total*SR)); truth=[]
    def add(sig,t0):
        i=int(t0*SR); out[i:i+len(sig)]+=sig[:max(0,len(out)-i)]
    t=0.5
    for m,d in zip(mel,dur):
        add(tone(mf(m),d*beat*(1.0 if style=='piano' else .95),'piano' if style=='piano' else 'saw',0.5),t); truth.append({'p':m,'t':round(t,3),'d':d*beat,'part':'mel'}); t+=d*beat
    for i,ch in enumerate(chords):
        t0=0.5+i*4*beat
        for m in ch:
            if style=='piano':
                add(tone(mf(m),4*beat,'piano',0.25),t0); truth.append({'p':m,'t':round(t0,3),'d':4*beat,'part':'chord'})
            else:
                add(tone(mf(m+12),4*beat,'pad',0.08),t0); truth.append({'p':m+12,'t':round(t0,3),'d':4*beat,'part':'pad'})
        if style=='song':
            for b in range(4):
                add(tone(mf(ch[0]-12),beat*.9,'bass',0.35),t0+b*beat); truth.append({'p':ch[0]-12,'t':round(t0+b*beat,3),'d':beat*.9,'part':'bass'})
    if style=='song':
        rng=np.random.default_rng(1)
        nb=int((total-1)/beat)
        for b in range(nb):
            tb=0.5+b*beat
            if b%2==0:
                n=int(.15*SR);tt=np.arange(n)/SR;add(0.8*np.sin(2*np.pi*(120*np.exp(-tt*25)+45)*tt)*np.exp(-tt*18),tb)
            else:
                n=int(.18*SR);add(0.35*rng.standard_normal(n)*np.exp(-np.arange(n)/SR*22),tb)
            for h in range(2):
                n=int(.05*SR);add(0.12*rng.standard_normal(n)*np.exp(-np.arange(n)/SR*80),tb+h*beat/2)
    out/=np.max(np.abs(out))*1.1
    return out,truth
for style in ['piano','song']:
    a,tr=render(style)
    raw=(a*32767).astype(np.int16).tobytes()
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','s16le','-ar',str(SR),'-ac','1','-i','-','-b:a','128k',f'test_{style}.mp3'],input=raw,check=True)
    json.dump(tr,open(f'test_{style}.json','w'))
    print(style,len(tr),'notes',len(a)/SR,'s')
