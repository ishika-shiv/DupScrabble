"use strict";
// Duplicate Scrabble server: zero dependencies. Run: node server.js
const http=require("http"),fs=require("fs"),path=require("path");
const PORT=process.env.PORT||3000,PIN=String(process.env.MOD_PIN||"1234");
if(!process.env.MOD_PIN)console.warn("WARNING: MOD_PIN not set, using default 1234. Set MOD_PIN before real use.");
let NAMES=["Chandrakala","Aryav Bhat","Aritra","Shakti","Sparsh","Mythri","Ishika","Khanak"];const DEFAULT_NAMES=NAMES.slice();
const DIST={A:9,B:2,C:2,D:4,E:12,F:2,G:3,H:2,I:9,J:1,K:1,L:4,M:2,N:6,O:8,P:2,Q:1,R:6,S:4,T:6,U:4,V:2,W:2,X:1,Y:2,Z:1,"?":2};
const VAL={A:1,B:3,C:3,D:2,E:1,F:4,G:2,H:4,I:1,J:8,K:5,L:1,M:3,N:1,O:1,P:3,Q:10,R:1,S:1,T:1,U:1,V:4,W:4,X:8,Y:4,Z:10,"?":0};
const PREM={};
[["TW","0,0 0,7 0,14 7,0 7,14 14,0 14,7 14,14"],["DW","1,1 2,2 3,3 4,4 1,13 2,12 3,11 4,10 10,4 11,3 12,2 13,1 10,10 11,11 12,12 13,13 7,7"],["TL","1,5 1,9 5,1 5,5 5,9 5,13 9,1 9,5 9,9 9,13 13,5 13,9"],["DL","0,3 0,11 2,6 2,8 3,0 3,7 3,14 6,2 6,6 6,8 6,12 7,3 7,11 8,2 8,6 8,8 8,12 11,0 11,7 11,14 12,6 12,8 14,3 14,11"]].forEach(([t,s])=>s.split(" ").forEach(p=>{const[r,c]=p.split(",");PREM[r*15+ +c]=t}));
const idx=(r,c)=>r*15+c;
let S,DICT=new Set();
let txt="";
for(const f of fs.readdirSync(__dirname).filter(f=>/^words-\d+\.txt$/.test(f)).sort((a,b)=>parseInt(a.slice(6))-parseInt(b.slice(6)))){
 let prev="";for(const ln of fs.readFileSync(path.join(__dirname,f),"utf8").split(/\r?\n/)){if(!ln)continue;const w=prev.slice(0,ln.charCodeAt(0)-65)+ln.slice(1);DICT.add(w);prev=w}}
console.log("Dictionary words:",DICT.size);
const FILE=path.join(__dirname,"state.json");
const subs=()=>S.subs;
function persist(){try{fs.writeFileSync(FILE,JSON.stringify(S))}catch(e){}}
function save(){persist()}function render(){}function msg(){}
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
function fresh(mod){const bag=[];for(const k in DIST)for(let i=0;i<DIST[k];i++)bag.push(k);shuffle(bag);
 S={mod:mod||null,gid:Date.now(),phase:"play",tStart:Date.now(),turn:1,max:34,bag,leave:[],rack:[],board:Array(225).fill(null),subs:{},log:[],masters:[],over:false,minV:1,hide:false,refresh:0};dealRack()}
function okRack(r){const m=S.minV;if(r.length<2*m)return true;const v=r.filter(x=>"AEIOU".includes(x)).length,c=r.filter(x=>x!=="?"&&!"AEIOU".includes(x)).length;return v>=m&&c>=m}
function dealRack(){let rack=S.leave.slice();S.leave=[];S.refresh=0;
 const fill=()=>{while(rack.length<7&&S.bag.length)rack.push(S.bag.pop())};fill();
 for(let t=0;t<500&&!okRack(rack)&&S.bag.length>0;t++){S.bag.push(...rack);shuffle(S.bag);rack=[];fill();S.refresh++}
 S.rack=rack.sort();S.tStart=Date.now()}
function ranked(){const L=[];NAMES.forEach((n,i)=>{const s=subs()[n];if(!s||s.turn!==S.turn||s.gid!==S.gid)return;const res=evaluate(s.word,s.from,s.to,s.blanks);L.push({n,i,s,res,eff:res.ok&&res.valid&&!s.x?res.score:0})});
 let best=null;L.forEach(x=>{if(x.eff>0&&(!best||x.eff>best.eff||(x.eff===best.eff&&x.s.t<best.s.t)))best=x});return{L,best}}
function parse(s){const m=/^\s*([A-Oa-o])\s*(\d{1,2})\s*$/.exec(s||"");if(!m)return null;const c=m[1].toUpperCase().charCodeAt(0)-65,r=+m[2]-1;return r>=0&&r<15?{r,c}:null}
const cs=(r,c)=>String.fromCharCode(65+c)+(r+1);
function evaluate(word,f,t,fb){
 const E=m=>({ok:false,score:0,err:m});
 word=(word||"").toUpperCase().replace(/[^A-Z]/g,"");
 if(word.length<2)return E("Enter a word of 2 or more letters.");
 const a=parse(f),b=parse(t);if(!a||!b)return E("Coordinates must look like H8 (column A–O, row 1–15).");
 let dr=0,dc=0;
 if(a.r===b.r&&b.c>a.c)dc=1;else if(a.c===b.c&&b.r>a.r)dr=1;else return E("From and To must share a row or column, with From first.");
 const len=Math.max(b.r-a.r,b.c-a.c)+1;
 if(len!==word.length)return E("Span is "+len+" squares but the word has "+word.length+" letters.");
 const B=S.board,rack=S.rack.slice(),pl=[],used=[];
 for(let i=0;i<len;i++){const r=a.r+dr*i,c=a.c+dc*i,cell=B[idx(r,c)],ch=word[i];
  if(cell){if(cell.ch!==ch)return E("Square "+cs(r,c)+" already holds "+cell.ch+", not "+ch+".")}
  else{let k=-1,bl=false;if(fb&&fb.includes(i)){k=rack.indexOf("?");bl=true;if(k<0)return E("No blank tile left for "+ch+".")}else{k=rack.indexOf(ch);if(k<0){k=rack.indexOf("?");bl=true}if(k<0)return E("Your rack has no "+ch+".")}rack.splice(k,1);used.push(bl?"?":ch);pl.push({r,c,ch,b:bl})}}
 const occ=(r,c)=>r>=0&&c>=0&&r<15&&c<15&&B[idx(r,c)];
 if(occ(a.r-dr,a.c-dc)||occ(b.r+dr,b.c+dc))return E("The word runs into neighbouring tiles; include them in the word and span.");
 if(!pl.length)return E("The play uses no tiles from the rack.");
 const empty=B.every(x=>!x);
 if(empty){if(!pl.some(p=>p.r===7&&p.c===7))return E("The first word must cover the centre square H8.")}
 else if(pl.length===len&&!pl.some(p=>occ(p.r+1,p.c)||occ(p.r-1,p.c)||occ(p.r,p.c+1)||occ(p.r,p.c-1)))return E("The word must connect to tiles on the board.");
 const T=B.slice();pl.forEach(p=>T[idx(p.r,p.c)]={ch:p.ch,b:p.b});
 const ns=new Set(pl.map(p=>idx(p.r,p.c)));
 const run=(r,c,dr,dc)=>{while(r-dr>=0&&c-dc>=0&&T[idx(r-dr,c-dc)]){r-=dr;c-=dc}const o=[];while(r<15&&c<15&&T[idx(r,c)]){o.push([r,c]);r+=dr;c+=dc}return o};
 const sc=cells=>{let s=0,m=1,w="";for(const[r,c]of cells){const x=T[idx(r,c)];w+=x.ch;let v=x.b?0:VAL[x.ch];const k=idx(r,c);if(ns.has(k)){const p=PREM[k];if(p==="DL")v*=2;if(p==="TL")v*=3;if(p==="DW")m*=2;if(p==="TW")m*=3}s+=v}return{w,s:s*m}};
 const words=[sc(run(a.r,a.c,dr,dc))];
 pl.forEach(p=>{const cl=run(p.r,p.c,dc,dr);if(cl.length>1)words.push(sc(cl))});
 const bad=DICT.size?words.filter(x=>!DICT.has(x.w)).map(x=>x.w):[];
 const tilePts=words.reduce((s,x)=>s+x.s,0),bingo=pl.length===7;
 return{ok:true,valid:!bad.length,bad,words,tilePts,bingo,score:bad.length?0:tilePts+(bingo?50:0),pl,used,coord:cs(a.r,a.c)+"-"+cs(b.r,b.c),word}}
function nextTurn(){
 if(S.over)return;const{L,best}=ranked();
 L.forEach(x=>{const r=x.res,okp=x.eff>0;
  S.log.push({id:S.log.length+1,name:x.n,turn:S.turn,rack:S.rack.map(t=>t==="?"?"_":t).join(" "),word:r.word,coords:r.coord,tile:okp?r.tilePts:0,bingo:okp&&r.bingo?50:0,total:x.eff,
   status:x.s.x||!r.valid?"Invalid CSW24":DICT.size?"Valid CSW24":"Unverified",
   note:x===best?"Master play":x.s.x?"Marked invalid by host":!r.valid?"Invalid: "+r.bad.join(", "):"Scored"})});
 const rackStr=S.rack.map(t=>t==="?"?"_":t).join(" ");
 if(best){S.masters.push({turn:S.turn,rack:rackStr,word:best.res.word,coords:best.res.coord,score:best.eff});
  best.res.pl.forEach(p=>{S.board[idx(p.r,p.c)]={ch:p.ch,b:p.b}});
  const lv=S.rack.slice();best.res.used.forEach(u=>lv.splice(lv.indexOf(u),1));S.leave=lv}
 else{S.masters.push({turn:S.turn,rack:rackStr,word:"(no valid play)",coords:"",score:0});S.bag.push(...S.rack);shuffle(S.bag);S.leave=[]}
 S.subs={};S.phase="play";S.turn++;
 if(S.turn>S.max){S.over=true;S.rack=[]}else{dealRack();if(!S.rack.length)S.over=true}
 save();render();msg("")}

const _fresh=fresh;fresh=function(m){const old=S&&S.names,oc=S&&S.configured,ocl=S&&S.claims;_fresh(m);S.names=old&&old.length?old:DEFAULT_NAMES.slice();S.configured=!!oc;S.claims=ocl||{};NAMES=S.names};
try{S=JSON.parse(fs.readFileSync(FILE,"utf8"));if(!S||!S.board)throw 0;if(!S.names||!S.names.length)S.names=DEFAULT_NAMES.slice();S.claims=S.claims||{};NAMES=S.names}catch(e){S=undefined;fresh();persist()}
function computeFinal(){const tot=S.masters.reduce((a,m)=>a+m.score,0);
 const st=NAMES.map(n=>{const r=S.log.filter(l=>l.name===n);return{name:n,total:r.reduce((a,l)=>a+l.total,0),moves:r.length,bingos:r.filter(l=>l.bingo).length}}).sort((a,b)=>b.total-a.total);
 let rank=0,prev=null;st.forEach((x,i)=>{if(x.total!==prev){rank=i+1;prev=x.total}x.rank=rank;x.pct=tot?Math.round(1000*x.total/tot)/10:0});
 st.forEach(x=>x.tied=st.filter(y=>y.total===x.total).length>1);
 const reason=S.turn>S.max?"turns":(!S.bag.length&&!S.leave.length&&S.rack.length===0&&S.masters.length&&S.masters[S.masters.length-1].word!=="(no valid play)"?"tiles":"moderator");
 return{master:tot,turns:S.masters.length,reason,max:S.max,rows:st.filter(x=>x.rank<=3&&x.total>0)}}
const clients=new Set();
function view(c,R){const mod=c.mod,rev=S.phase==="rev";let b=R.best;
 const hideM=!!(mod&&c.name&&!rev&&!S.over&&NAMES.includes(c.name)&&!R.L.some(x=>x.n===c.name));if(hideM)b=null;
 const rows=R.L.filter(x=>mod||rev||x.n===c.name).map(x=>hideM?{n:x.n,word:"",eff:0,bad:[],hid:true}:{n:x.n,word:x.res.word,eff:x.eff,bad:x.res.bad||[]});
 const v={turn:S.turn,max:S.max,phase:S.phase,over:S.over,bag:S.bag.length,rack:S.rack,board:S.board,minV:S.minV,hide:S.hide,refresh:S.refresh,rows,
  best:b&&(mod||rev)?{word:b.res.word,pts:b.eff,pl:b.res.pl,name:b.n}:null,masters:S.masters,log:S.log,names:NAMES,locked:S.log.length>0,configured:!!S.configured,sets:S.sets||1};
 if(S.over){v.final=computeFinal();if(!mod)v.log=[]}
 v.mh=hideM;if(mod){v.claimed=Object.keys(S.claims);v.left=Math.max(0,180-(Date.now()-S.tStart)/1000);v.online=[...new Set([...clients].filter(x=>!x.mod&&x.name).map(x=>x.name))]}
 return v}
function broadcast(){const R=ranked();for(const c of clients)c.res.write("data: "+JSON.stringify(view(c,R))+"\n\n")}
function act(b){
 const mod=String(b.pin||"")===PIN;
 if(b.a==="submit"){
  if(!NAMES.includes(b.name))return{ok:false,msg:"Unknown player. Rejoin and pick your name."};
  const own=S.claims[b.name];if(!own||!(own===String(b.tok||"")||(own==="mod"&&mod)))return{ok:false,msg:"You have not joined as this player. Rejoin from the join screen."};
  if(S.over)return{ok:false,msg:"Game is complete."};
  if(S.phase==="rev")return{ok:false,msg:"The word has been revealed. Wait for the next turn."};
  const r=evaluate(String(b.word||""),String(b.from||""),String(b.to||""),b.blanks);
  if(!r.ok)return{ok:false,msg:r.err};
  S.subs[b.name]={i:NAMES.indexOf(b.name),turn:S.turn,gid:S.gid,word:r.word,blanks:(Array.isArray(b.blanks)?b.blanks.filter(Number.isInteger).slice(0,15):[]),from:String(b.from).trim().toUpperCase(),to:String(b.to).trim().toUpperCase(),t:Date.now()};
  persist();
  if(S.hide)return{ok:true,msg:"Submitted. Scores are revealed when the turn closes."};
  return r.valid?{ok:true,msg:r.word+" scores "+r.score+(r.bingo?" (includes 50 bingo)":"")}:{ok:true,warn:true,msg:"Invalid: "+r.bad.join(", ")+" scores 0."}}
 if(!mod)return{ok:false,msg:"Wrong moderator PIN."};
 if(b.a==="reveal"){if(!S.over&&S.phase==="play")S.phase="rev"}
 else if(b.a==="next"){if(!S.over&&S.phase==="rev")nextTurn()}
 else if(b.a==="restart"){S.tStart=Date.now()}
 else if(b.a==="reset"){fresh()}
 else if(b.a==="newgame"){fresh();S.configured=false;S.claims={}}
 else if(b.a==="end"){if(!S.over){if(S.phase==="rev")nextTurn();if(!S.over){S.over=true;S.rack=[]}}}
 else if(b.a==="release"){const w=String(b.who||"");delete S.claims[w];for(const c of [...clients])if(!c.mod&&c.name===w){c.res.write("event: denied\ndata: released\n\n");c.res.end();clients.delete(c)}}
 else if(b.a==="minv"){S.minV=[1,2,3].includes(+b.v)?+b.v:1}
 else if(b.a==="hide"){S.hide=!!b.v}
 else if(b.a==="players"){
  if(S.log.length)return{ok:false,msg:"Players are locked after the first reveal. Reset the game to change them."};
  const seen=new Set(),list=[];
  for(let n of Array.isArray(b.names)?b.names:[]){n=String(n).replace(/[\u0000-\u001f<>&"]/g,"").replace(/\s+/g," ").trim().slice(0,30);if(n&&!seen.has(n.toLowerCase())){seen.add(n.toLowerCase());list.push(n)}}
  if(!list.length||list.length>30)return{ok:false,msg:"Enter between 1 and 30 unique names."};
  S.names=NAMES=list;S.subs={};S.configured=true;for(const k of Object.keys(S.claims))if(!list.includes(k))delete S.claims[k];persist();return{ok:true,msg:"Saved "+list.length+" players.",names:list}}
 persist();return{ok:true,msg:""}}
const send=(res,code,type,body)=>{res.writeHead(code,{"Content-Type":type,"Cache-Control":"no-cache"});res.end(body)};
http.createServer((req,res)=>{
 const u=new URL(req.url,"http://x");
 if(u.pathname==="/events"){
  const c={res,mod:u.searchParams.get("role")==="mod",name:u.searchParams.get("name")};
  res.writeHead(200,{"Content-Type":"text/event-stream","Cache-Control":"no-cache","Connection":"keep-alive","X-Accel-Buffering":"no"});
  const tok=u.searchParams.get("tok")||"",deny=r=>{res.write("event: denied\ndata: "+r+"\n\n");return res.end()};
  if(c.mod){if(u.searchParams.get("pin")!==PIN)return deny("pin");
   for(const k of Object.keys(S.claims))if(S.claims[k]==="mod")delete S.claims[k];
   if(c.name){if(!NAMES.includes(c.name))c.name=null;else if(S.claims[c.name])return deny("taken");else S.claims[c.name]="mod"}persist()}
  else{if(!NAMES.includes(c.name)||tok.length<8)return deny("name");
   const mine=Object.keys(S.claims).find(k=>S.claims[k]===tok);
   if(mine&&mine!==c.name)return deny("switch");
   if(S.claims[c.name]&&S.claims[c.name]!==tok)return deny("taken");
   S.claims[c.name]=tok;persist()}
  clients.add(c);res.on("close",()=>{clients.delete(c);broadcast()});broadcast()}
 else if(u.pathname==="/act"&&req.method==="POST"){
  let d="";req.on("data",x=>{d+=x;if(d.length>1e5)req.destroy()});
  req.on("end",()=>{let b;try{b=JSON.parse(d)}catch(e){return send(res,400,"application/json",'{"ok":false,"msg":"Bad request"}')}
   const r=act(b);send(res,200,"application/json",JSON.stringify(r));broadcast()})}
 else if(u.pathname==="/names")send(res,200,"application/json",JSON.stringify({names:NAMES,configured:!!S.configured}));
 else if(u.pathname==="/health")send(res,200,"text/plain","ok");
 else send(res,200,"text/html; charset=utf-8",fs.readFileSync(path.join(__dirname,"index.html")));
}).listen(PORT,"0.0.0.0",()=>console.log("Duplicate Scrabble running on port "+PORT));
setInterval(()=>{for(const c of clients)c.res.write(": hb\n\n")},20000);
