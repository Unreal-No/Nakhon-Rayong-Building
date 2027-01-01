"""ลบอาคาร เสา สายไฟ ออกจากภาพท้องฟ้า 360 องศา เหลือแต่ฟ้ากับเมฆ ได้ sky_day_ldr.npy และ sky_dusk_ldr.npy
ใช้: python clean_sky.py <โฟลเดอร์ภาพ .jpg> <โฟลเดอร์ผลลัพธ์>"""
import sys
import numpy as np
from PIL import Image; Image.MAX_IMAGE_PIXELS=None
from scipy import ndimage as nd
W,H=4096,2048
def pushpull(c,m):
    """เติมช่องที่ m=True จากรอบข้างแบบพีระมิด"""
    lv=[(c*(~m)[...,None],(~m).astype(np.float32))]
    while min(lv[-1][1].shape)>4:
        a,w=lv[-1]; a=(a[::2,::2]+a[1::2,::2]+a[::2,1::2]+a[1::2,1::2]); w=w[::2,::2]+w[1::2,::2]+w[::2,1::2]+w[1::2,1::2]; k=np.maximum(w,1e-6); s=np.minimum(w,1)
        lv.append((a/k[...,None]*s[...,None],s))
    a,w=lv[-1]; f=a/np.maximum(w,1e-6)[...,None]
    for a,w in reversed(lv[:-1]):
        u=np.stack([nd.zoom(f[...,i],(a.shape[0]/f.shape[0],a.shape[1]/f.shape[1]),order=1,mode='nearest',grid_mode=True) for i in range(3)],-1); f=a+u*(1-w)[...,None]
    return f
def clean(name,tag,wires,thr,top,boxes,haze):
    L=(np.asarray(Image.open(f'{sys.argv[1]}/{name}.jpg').convert('RGB').resize((W,H),Image.LANCZOS)).astype(np.float32)/255)**2.2
    lum=L@np.array([.3,.6,.1],np.float32); y0=int((90-top)/180*H); hz=H//2
    small=nd.zoom(lum[:hz+40],.125,order=1); ref=nd.percentile_filter(small,75,size=(1,90),mode='wrap'); ref=nd.zoom(ref,(lum[:hz+40].shape[0]/ref.shape[0],W/ref.shape[1]),order=1)
    m=np.zeros((H,W),bool); m[y0:hz+40]=lum[y0:hz+40]<thr*ref[y0:]
    m[y0:hz]|=nd.maximum_filter(np.abs(lum-nd.uniform_filter(lum,9))[y0:hz]/np.maximum(ref[y0:hz],.01),7)>.12
    m=nd.binary_opening(m,iterations=2); m[hz-int(H*3.2/180):]=True; m=nd.binary_dilation(m,iterations=20)
    lab,n=nd.label(m); keep=np.unique(lab[hz-20]); m=np.isin(lab,keep[keep>0])
    if wires:
        x1=int(W*.45); d=nd.grey_closing(lum[:hz,:x1],(17,17))-lum[:hz,:x1]; w=d>.016*1; w=nd.binary_dilation(w,iterations=4); m[:hz,:x1]|=w
        x0=int(W*.985); d=nd.grey_closing(lum[:hz,x0:],(17,17))-lum[:hz,x0:]; m[:hz,x0:]|=nd.binary_dilation(d>.016,iterations=4)
    for x0,x1,ya,yb in boxes: m[ya*2:yb*2,x0*2:x1*2]=True
    f=pushpull(L,m); g=np.stack([nd.gaussian_filter(f[...,i],8,mode=('nearest','wrap')) for i in range(3)],-1); f=np.where(m[...,None],g+np.random.default_rng(1).normal(0,.002,f.shape[:2])[...,None]*0,f)
    el=(hz-np.arange(H))/H*180; k=np.clip((11-el)/11,0,1)**1.6*.9; f=f*(1-k[:,None,None])+np.array(haze,np.float32)*(f[hz-int(H*13/180)].mean(0).mean()/np.mean(haze)*.55+nd.gaussian_filter1d(f[hz-int(H*13/180)],60,axis=0,mode='wrap').mean(1,keepdims=True)/np.mean(haze)*.55)*k[:,None,None]
    np.save(f'{sys.argv[2]}/sky_{tag}_ldr.npy',f.astype(np.float32)); Image.fromarray((np.clip(f,0,1)**(1/2.2)*255).astype(np.uint8)[:hz+60]).resize((2048,542)).save(f'{sys.argv[2]}/sky_{tag}.jpg',quality=90); print(tag,m.mean())
clean('abandoned_tank_farm_02','day',True,.8,28,[(1410,1570,300,372),(1815,1935,290,372),(1985,2040,310,360)],(.50,.60,.70)); clean('the_sky_is_on_fire','dusk',False,.6,16,[(450,500,325,425)],(.62,.45,.47))
