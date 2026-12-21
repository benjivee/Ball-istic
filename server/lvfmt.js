/* BALL-ISTIC community level format: types, limits, sanitiser, checks, codec.
   One file shared by the game (inlined into index.html) and the level server (require). Pure data, no code is ever executed from a level. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.LVF=factory()})(typeof self!=='undefined'?self:this,function(){
'use strict';
const VER=1,MAXO=150,MAXB=24000,MAXTAG=5,NMAX=28,DMAX=240;
const DIFF=['Easy','Normal','Hard','Very Hard','Extreme','Impossible'];
const CATS=['Classic','Puzzle','Precision','Obstacle Course','Trick Shot','Distance','Just for Fun'];
const TAGS=['bounce','moving','walls','ramps','precision','power','distance','trick','chaos','puzzle','short','long','destructible','portals','magnets','beginner'];
const WX=['auto','sunny','windy','rainy','snowy','stormy','foggy'];
// field: [key,label,min,max,step,default]
const T={
 plat:{n:'Platform',cap:80,f:[['y','Height',.5,14,.5,3],['l','Length',1,14,.5,4],['w','Width',1,12,.5,3]]},
 wall:{n:'Wall',cap:60,f:[['h','Height',.5,8,.5,2.4],['w','Width',.6,12,.5,3]]},
 ramp:{n:'Ramp',cap:30,f:[['l','Length',2,12,.5,5],['h','Rise',.5,6,.5,1.8],['w','Width',1,8,.5,3]]},
 crate:{n:'Crate (destructible)',cap:60,f:[['y','Height',0,10,.5,0],['s','Size',.3,1.2,.1,.5]]},
 barrel:{n:'Explosive barrel',cap:20,f:[]},
 mover:{n:'Moving obstacle',cap:12,f:[['y','Height',1,9,.5,3],['l','Length',.6,6,.5,2.6],['w','Width',1,8,.5,3.2],['amp','Travel',1,8,.5,3],['spd','Speed',.4,3,.1,1]]},
 bounce:{n:'Bouncy surface',cap:30,f:[['y','Height',.3,9,.5,1],['l','Length',1,8,.5,3],['w','Width',1,8,.5,3],['bn','Bounciness',1.2,2.4,.1,1.7]]},
 hoop:{n:'Hoop',cap:20,f:[['y','Height',2,10,.5,3.5],['r','Radius',.8,2.5,.1,1.4]]},
 boost:{n:'Boost ring',cap:12,f:[['y','Height',2,10,.5,3.5],['r','Radius',.8,2,.1,1.3]]},
 turn:{n:'Lift ring',cap:12,f:[['y','Height',2,10,.5,3.5],['r','Radius',.8,2,.1,1.3]]},
 tele:{n:'Portal pair',cap:4,f:[['y','Height A',2,10,.5,3],['x2','Exit X',-10,120,.5,20],['z2','Exit Z',-30,30,.5,0],['y2','Height B',2,10,.5,3]]},
 magp:{n:'Magnet (pull)',cap:8,f:[['r','Range',2,8,.5,4]]},
 magn:{n:'Magnet (push)',cap:8,f:[['r','Range',2,8,.5,4]]},
 target:{n:'Target',cap:20,f:[['y','Height',1.2,10,.5,3],['r','Radius',.4,1.2,.1,.7]]},
 cup2:{n:'Bonus cup',cap:4,f:[['r','Radius',.5,1.2,.1,.7]]}
};
const XR=[-10,115],ZR=[-30,30];
const clamp=(v,a,b,d)=>{v=+v;if(!isFinite(v))v=d;return Math.min(b,Math.max(a,v))};
const snap=(v,s)=>Math.round(v/s)*s;
const str=(s,n)=>String(s==null?'':s).replace(/[\u0000-\u001f\u007f<>`\\]/g,'').replace(/\s+/g,' ').trim().slice(0,n);
const r1=v=>Math.round(v*100)/100;
function defaults(t){const o={t};for(const f of T[t].f)o[f[0]]=f[5];return o}
function cleanObj(r){if(!r||typeof r!=='object'||!T[r.t])return null;const o={t:r.t,x:r1(clamp(r.x,XR[0],XR[1],20)),z:r1(clamp(r.z,ZR[0],ZR[1],0))};for(const f of T[r.t].f)o[f[0]]=r1(clamp(r[f[0]],f[2],f[3],f[5]));return o}
function sanitise(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const c=raw.cup&&typeof raw.cup==='object'?raw.cup:{},st=raw.st&&typeof raw.st==='object'?raw.st:{},rec=raw.rec&&typeof raw.rec==='object'?raw.rec:{};
 const L={v:VER,n:str(raw.n,NMAX)||'Untitled level',d:str(raw.d,DMAX),df:Math.round(clamp(raw.df,0,5,1)),cat:CATS.includes(raw.cat)?raw.cat:CATS[0],
  tg:(Array.isArray(raw.tg)?raw.tg:[]).filter((t,i,a)=>TAGS.includes(t)&&a.indexOf(t)===i).slice(0,MAXTAG),
  map:Math.round(clamp(raw.map,0,5,0)),wx:WX.includes(raw.wx)?raw.wx:'auto',g:r1(clamp(raw.g,.3,2,1)),pw:r1(clamp(raw.pw,.5,1.5,1)),sh:Math.round(clamp(raw.sh,0,50,0)),
  st:{x:r1(clamp(st.x,-5,30,0)),z:r1(clamp(st.z,-20,20,0))},rec:{b:Math.round(clamp(rec.b,0,40,0)),c:Math.round(clamp(rec.c,0,40,0))},
  cup:{x:r1(clamp(c.x,5,115,30)),z:r1(clamp(c.z,ZR[0],ZR[1],0)),y:r1(clamp(c.y,0,6,0)),r:r1(clamp(c.r,.5,1.6,.8)),fl:c.fl?1:0},o:[]};
 if(Array.isArray(raw.o)){const cnt={};for(const r of raw.o){if(L.o.length>=MAXO)break;const o=cleanObj(r);if(!o)continue;cnt[o.t]=(cnt[o.t]||0)+1;if(cnt[o.t]>T[o.t].cap)continue;L.o.push(o)}}
 if(raw.vr&&typeof raw.vr==='object'){L.vr={p:r1(clamp(raw.vr.p,0,1.2,0)),e:r1(clamp(raw.vr.e,5,85,45)),y:Math.round(clamp(raw.vr.y,-.5,.5,0)*1e4)/1e4}}
 if(JSON.stringify(L).length>MAXB)return null;return L}
// problems that stop publishing (errors) or just deserve a look (warns)
function check(L){const er=[],wr=[];if(!L)return{er:['Level data is not valid.'],wr};
 const dx=L.cup.x-L.st.x,dz=L.cup.z-L.st.z,d=Math.hypot(dx,dz);
 if(dx<6)er.push('The cup must be at least 6 m in front of the catapult.');else if(d>75)er.push('The cup is too far away (max 75 m).');
 if(!L.n||L.n==='Untitled level')wr.push('Give your level a name.');
 for(const o of L.o){const rx=o.x-L.st.x,rz=o.z-L.st.z;if(Math.abs(rx)<1.6&&Math.abs(rz)<1.6&&(o.t!=='plat'||o.y>.5)){er.push('An object is blocking the catapult.');break}}
 for(const o of L.o){if(Math.hypot(o.x-L.cup.x,o.z-L.cup.z)<L.cup.r+.3&&['wall','crate','barrel','plat','bounce','mover'].includes(o.t)&&(!L.cup.y||o.y<L.cup.y+1)){wr.push('An object sits on top of the cup.');break}}
 if(L.o.length===0)wr.push('The level has no obstacles. Add some to make it interesting.');
 if(L.o.length>=MAXO)wr.push('The level is at the object limit.');
 return{er,wr}}
// ---- share code: BL1.<base64url(json)> or BL1z.<base64url(deflate(json))> ----
const b64u=b=>{let s='';const a=new Uint8Array(b);for(let i=0;i<a.length;i+=0x8000)s+=String.fromCharCode.apply(null,a.subarray(i,i+0x8000));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const unb64u=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';const bin=atob(s),a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return a};
async function pipe(bytes,S){const s=new S('deflate-raw'),w=s.writable.getWriter();w.write(bytes);w.close();return new Uint8Array(await new Response(s.readable).arrayBuffer())}
async function encode(L){const j=new TextEncoder().encode(JSON.stringify(L));if(typeof CompressionStream==='function'){try{return'BL1z.'+b64u(await pipe(j,CompressionStream))}catch(e){}}return'BL1.'+b64u(j)}
async function decode(code){try{code=String(code||'').replace(/\s+/g,'');if(code.length>60000)return null;const m=/^BL1(z?)\.([A-Za-z0-9_-]+)$/.exec(code);if(!m)return null;let b=unb64u(m[2]);if(m[1]){if(typeof DecompressionStream!=='function')return null;b=await pipe(b,DecompressionStream);}
 if(b.length>MAXB*2)return null;return sanitise(JSON.parse(new TextDecoder().decode(b)))}catch(e){return null}}
return{VER,MAXO,MAXB,DIFF,CATS,TAGS,WX,T,XR,ZR,clamp,snap,str,defaults,cleanObj,sanitise,check,encode,decode}});
