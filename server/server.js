/* Ball-istic level server. Zero dependencies, Node 18+.  Run:  PORT=8787 node server.js
   Stores levels in ./data/levels.json. Put it behind HTTPS (e.g. a reverse proxy) so the https game page can reach it.
   Env: PORT, DATA_DIR, ADMIN_KEY (enables POST /admin/feature and /admin/remove), ORIGIN (CORS allow-origin, default *). */
'use strict';
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),LVF=require('./lvfmt.js');
const PORT=+process.env.PORT||8787,DIR=process.env.DATA_DIR||path.join(__dirname,'data'),ORIGIN=process.env.ORIGIN||'*',ADMIN=process.env.ADMIN_KEY||'';
const MAXBODY=48*1024,PER_USER=40,MAX_TOTAL=20000,REPORT_HIDE=5;
fs.mkdirSync(DIR,{recursive:true});const FILE=path.join(DIR,'levels.json');
let DB={levels:{}};try{DB=JSON.parse(fs.readFileSync(FILE,'utf8'));if(!DB.levels)DB.levels={}}catch(e){}
let saveT=null;const save=()=>{clearTimeout(saveT);saveT=setTimeout(()=>{fs.writeFile(FILE+'.tmp',JSON.stringify(DB),e=>{if(!e)fs.rename(FILE+'.tmp',FILE,()=>{})})},300)};
const THR=/^data:image\/(jpeg|png);base64,[A-Za-z0-9+\/=]{20,30000}$/;
const rl=new Map();// ip -> {t,n}
function limited(ip,key,max,win){const k=ip+'|'+key,now=Date.now();let r=rl.get(k);if(!r||now-r.t>win){r={t:now,n:0};rl.set(k,r)}r.n++;return r.n>max}
setInterval(()=>{const n=Date.now();for(const[k,v]of rl)if(n-v.t>3600e3)rl.delete(k)},600e3).unref();
const id=()=>'S'+crypto.randomBytes(5).toString('base64url').replace(/[-_]/g,'x');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const uidOK=u=>typeof u=='string'&&/^[A-Za-z0-9]{8,40}$/.test(u);
const nameOK=s=>LVF.str(s,16).replace(/[^\w \-.]/g,'').trim();
function send(res,code,obj){const b=JSON.stringify(obj);res.writeHead(code,{'Content-Type':'application/json','Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'GET,POST,PUT,DELETE,OPTIONS','Access-Control-Allow-Headers':'Content-Type','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(b)}
function body(req){return new Promise((ok,no)=>{let n=0;const a=[];req.on('data',c=>{n+=c.length;if(n>MAXBODY){no(Object.assign(new Error('Request too large'),{code:413}));req.destroy();return}a.push(c)});req.on('end',()=>{try{ok(a.length?JSON.parse(Buffer.concat(a).toString('utf8')):{})}catch(e){no(Object.assign(new Error('Bad JSON'),{code:400}))}});req.on('error',()=>no(Object.assign(new Error('Bad request'),{code:400})))})}
const sum=(r,full)=>{const o={id:r.id,n:r.L.n,by:r.by,d:r.L.d,df:r.L.df,cat:r.L.cat,tg:r.L.tg,pl:r.pl,lk:r.lk.length,cm:r.cm,sh:r.pl,at:r.at,th:r.th,ft:r.ft?1:0};if(full)o.level=r.L;return o};
const visible=r=>!r.hid&&r.rep.length<REPORT_HIDE;
function list(q){let a=Object.values(DB.levels).filter(visible);const sec=String(q.get('sec')||'popular'),qq=String(q.get('q')||'').slice(0,28).toLowerCase(),by=String(q.get('by')||'').slice(0,16),diffs=['easy','normal','hard','veryhard','extreme','impossible'];
 if(by)a=a.filter(r=>r.by===by);
 const di=diffs.indexOf(sec),dqs=q.get('diff'),dq=dqs==null||dqs===''?-1:+dqs;if(di>=0)a=a.filter(r=>r.L.df==di);if(dq>=0&&dq<=5)a=a.filter(r=>r.L.df==dq);
 if(qq)a=a.filter(r=>r.L.n.toLowerCase().includes(qq)||r.by.toLowerCase().includes(qq)||r.id.toLowerCase()===qq);
 if(sec=='featured'&&!qq)a=a.filter(r=>r.ft);
 const so=String(q.get('sort')||'')||(sec=='liked'?'liked':sec=='recent'?'recent':sec=='trending'?'trending':'popular'),age=r=>1+(Date.now()-r.at)/864e5/7,tr=r=>(r.pl+r.lk.length*3+r.cm)/age(r);
 a.sort((x,y)=>so=='liked'?y.lk.length-x.lk.length||y.pl-x.pl:so=='recent'?y.at-x.at:so=='trending'?tr(y)-tr(x):y.pl-x.pl||y.lk.length-x.lk.length);
 const page=Math.max(0,Math.min(500,+q.get('page')||0));return{total:a.length,levels:a.slice(page*12,page*12+12).map(r=>sum(r))}}
function validate(b){const L=LVF.sanitise(b&&b.level);if(!L)throw Object.assign(new Error('Level data is invalid'),{code:400});const ck=LVF.check(L);if(ck.er.length)throw Object.assign(new Error(ck.er[0]),{code:422});if(!L.n||L.n==='Untitled level')throw Object.assign(new Error('Give the level a name'),{code:422});
 const th=typeof b.th=='string'&&THR.test(b.th)?b.th:'';return{L,th}}
async function handle(req,res){const ip=(req.headers['x-forwarded-for']||'').split(',')[0].trim()||req.socket.remoteAddress||'?',u=new URL(req.url,'http://x'),p=u.pathname.replace(/\/+$/,'')||'/',m=req.method;
 if(m=='OPTIONS')return send(res,204,{});
 if(limited(ip,'all',240,60e3))return send(res,429,{error:'Too many requests, slow down'});
 if(p=='/health')return send(res,200,{ok:true,levels:Object.keys(DB.levels).length});
 let mt;
 if(p=='/levels'&&m=='GET')return send(res,200,list(u.searchParams));
 if(p=='/levels'&&m=='POST'){if(limited(ip,'pub',12,3600e3))return send(res,429,{error:'Publish limit reached, try later'});const b=await body(req);if(!uidOK(b.uid))return send(res,400,{error:'Bad user id'});const by=nameOK(b.creator);if(!by)return send(res,400,{error:'Creator name needed'});
  if(Object.keys(DB.levels).length>=MAX_TOTAL)return send(res,507,{error:'Server is full'});if(Object.values(DB.levels).filter(r=>r.uh===sha(b.uid)).length>=PER_USER)return send(res,422,{error:'You reached the limit of '+PER_USER+' published levels'});
  const{L,th}=validate(b),lid=id(),key=crypto.randomBytes(16).toString('hex');DB.levels[lid]={id:lid,L,th,by,uh:sha(b.uid),kh:sha(key),at:Date.now(),up:Date.now(),pl:0,cm:0,lk:[],rep:[],ft:0,hid:0};save();return send(res,201,{id:lid,key})}
 if(mt=/^\/levels\/([A-Za-z0-9_-]{3,24})(\/(play|complete|like|report))?$/.exec(p)){const r=DB.levels[mt[1]],act=mt[3];
  if(!r||(r.hid&&!(act==null&&m=='DELETE')))return send(res,404,{error:'Level not found'});
  if(!act&&m=='GET'){return send(res,200,sum(r,true))}
  if(!act&&m=='PUT'){if(limited(ip,'upd',60,3600e3))return send(res,429,{error:'Too many updates'});const b=await body(req);if(sha(String(b.key||''))!==r.kh)return send(res,403,{error:'Not your level'});const{L,th}=validate(b);r.L=L;if(th)r.th=th;const by=nameOK(b.creator);if(by)r.by=by;r.up=Date.now();save();return send(res,200,{ok:true})}
  if(!act&&m=='DELETE'){if(sha(String(u.searchParams.get('key')||''))!==r.kh&&!(ADMIN&&u.searchParams.get('admin')===ADMIN))return send(res,403,{error:'Not your level'});delete DB.levels[r.id];save();return send(res,200,{ok:true})}
  if(m=='POST'){const b=await body(req);if(!uidOK(b.uid))return send(res,400,{error:'Bad user id'});const uh=sha(b.uid);
   if(act=='play'){if(limited(ip,'play'+r.id,30,3600e3))return send(res,200,{ok:true});r.pl++;save();return send(res,200,{ok:true})}
   if(act=='complete'){if(limited(ip,'cm'+r.id,30,3600e3))return send(res,200,{ok:true});r.cm++;save();return send(res,200,{ok:true})}
   if(act=='like'){if(limited(ip,'lk',120,3600e3))return send(res,429,{error:'Too many likes'});const i=r.lk.indexOf(uh);if(b.on&&i<0&&r.lk.length<100000)r.lk.push(uh);else if(!b.on&&i>=0)r.lk.splice(i,1);save();return send(res,200,{ok:true,lk:r.lk.length})}
   if(act=='report'){if(limited(ip,'rep',30,3600e3))return send(res,429,{error:'Too many reports'});if(!r.rep.includes(uh)&&r.rep.length<100)r.rep.push(uh);save();return send(res,200,{ok:true})}}
  return send(res,405,{error:'Method not allowed'})}
 if(p=='/mine'&&m=='GET'){const uid=u.searchParams.get('uid');if(!uidOK(uid))return send(res,400,{error:'Bad user id'});const uh=sha(uid);return send(res,200,{levels:Object.values(DB.levels).filter(r=>r.uh===uh).map(r=>sum(r))})}
 if(p=='/admin/feature'&&m=='POST'){const b=await body(req);if(!ADMIN||b.admin!==ADMIN)return send(res,403,{error:'Forbidden'});const r=DB.levels[b.id];if(!r)return send(res,404,{error:'Level not found'});r.ft=b.on?1:0;save();return send(res,200,{ok:true})}
 send(res,404,{error:'Not found'})}
http.createServer((req,res)=>{handle(req,res).catch(e=>{if(!res.headersSent)send(res,e.code&&e.code<600?e.code:500,{error:e.code?e.message:'Server error'});else res.end()})}).listen(PORT,()=>console.log('Ball-istic level server on :'+PORT));
