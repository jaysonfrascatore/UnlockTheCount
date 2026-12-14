const fs=require('fs'), path=require('path');
// Writes the generated thumbnail pages (Matchups cards) into out/. build.js renders them.
const ROOT=path.join(__dirname,'../../'), OUT=path.join(__dirname,'out/');
global.window={}; require(ROOT+'public/assets/us-map.js'); require(ROOT+'public/assets/retirements.js');
const M=window.US_MAP, RT=window.RT, PUB=ROOT+'public/';
// Candidate colors come straight from the site (assets/nav.js), so a thumbnail always matches the map
const COLORS=Object.fromEntries([...fs.readFileSync(PUB+'assets/nav.js','utf8').matchAll(/"([A-Z][A-Za-z.'\- ]+)": "(#[0-9a-fA-F]{6})"/g)].map(m=>[m[1],m[2]]));
const col=n=>{ if(!COLORS[n]) throw new Error('No site color for '+n); return COLORS[n]; };
const uri=f=>{const e=path.extname(f).slice(1);return `data:image/${e==='jpg'?'jpeg':e};base64,`+fs.readFileSync(f).toString('base64');};
const SIMS=path.join(__dirname,'sims.json'), sims=fs.existsSync(SIMS)?JSON.parse(fs.readFileSync(SIMS)):null;
const EV={AL:9,AK:3,AZ:11,AR:6,CA:54,CO:10,CT:7,DE:3,DC:3,FL:30,GA:16,HI:4,ID:4,IL:19,IN:11,IA:6,KS:6,KY:8,LA:8,ME:2,MD:10,MA:11,MI:15,MN:10,MS:6,MO:10,MT:4,NE:2,NV:6,NH:4,NJ:14,NM:5,NY:28,NC:16,ND:3,OH:17,OK:7,OR:8,PA:19,RI:4,SC:9,SD:3,TN:11,TX:40,UT:6,VT:3,VA:13,WA:12,WV:4,WI:10,WY:3};
const DEM='#2b5fb4', REP='#b32b2b', NONE='#2a2722', STROKE='#0b0a08';
const states=Object.keys(M.paths).filter(s=>s.length===2);
function map(fill,{vb=[0,0,M.width,M.height],labels=false,sw=1.2,lab=st=>st}={}){
  let g=states.map(st=>`<path d="${M.paths[st]}" fill="${fill(st)||NONE}" stroke="${STROKE}" stroke-width="${sw}" stroke-linejoin="round"/>`).join('');
  if(labels){const fs_=vb[2]/62;g+=states.filter(st=>labels===true||labels.includes(st)).map(st=>{const c=M.centers[st];if(!c)return'';return `<text x="${c[0]}" y="${c[1]}" text-anchor="middle" font-family="Manrope" font-weight="800" font-size="${fs_}" fill="#fff" style="paint-order:stroke" stroke="rgba(0,0,0,.35)" stroke-width="${fs_*0.12}">${lab(st)}</text>`;}).join('');}
  return `<svg viewBox="${vb.join(' ')}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet" style="width:100%;height:100%;display:block">${g}</svg>`;
}
const head=`<!doctype html><html><head><meta charset="utf-8"><style>*{box-sizing:border-box}html,body{margin:0;width:1200px;height:630px;overflow:hidden;background:#0b0a08;font-family:Manrope}
.bg{position:absolute;inset:0;background:radial-gradient(120% 90% at 50% 0%,#2a2214 0%,#120f0a 55%,#0b0a08 100%)}
.fr{position:absolute;inset:26px;border:1px solid rgba(201,162,74,.35);border-radius:18px}
.card{position:absolute;width:430px;background:linear-gradient(180deg,#1c1812,#120f0b);border:1px solid rgba(201,162,74,.45);border-radius:18px;box-shadow:0 30px 60px rgba(0,0,0,.65);padding:18px 18px 16px;color:#efe6d3}
.card .hd{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}
.card .t{font:700 12px Manrope;letter-spacing:.2em;text-transform:uppercase;color:#c9a24a}
.card .ex{font:700 10px Manrope;letter-spacing:.16em;text-transform:uppercase;color:#9b927f;border:1px solid #4a4130;border-radius:999px;padding:3px 8px}
.card .mp{height:236px}
.who{display:flex;gap:12px;margin-top:10px;flex-wrap:wrap}.who span{display:inline-flex;align-items:center;gap:7px;font:700 13px Manrope;color:#efe6d3}
.who img{width:30px;height:30px;border-radius:50%;object-fit:cover;border:2px solid var(--c);background:#2b3f8c}
.big{font:600 40px 'Cormorant Garamond';line-height:1}
</style></head><body><div class="bg"></div><div class="fr"></div>`;
const end='</body></html>';
const fan=(a,b,c)=>`<div class="card" style="left:62px;top:132px;transform:rotate(-7deg) scale(.86);transform-origin:50% 100%">${a}</div><div class="card" style="left:708px;top:132px;transform:rotate(7deg) scale(.86);transform-origin:50% 100%">${c}</div><div class="card" style="left:385px;top:70px;z-index:3;box-shadow:0 40px 80px rgba(0,0,0,.8)">${b}</div>`;

// ---------- Primary Map: example primaries ----------
// The example primaries: one letter per candidate. To replace someone, change the name here; the color follows.
const EX={H:'Kamala Harris',N:'Gavin Newsom',B:'Pete Buttigieg',V:'JD Vance',R:'Marco Rubio'};
const C=Object.fromEntries(Object.entries(EX).map(([k,n])=>[k,col(n)]));
const fs_=fs, photo=n=>{ const base=n.replace(/ Jr\.$/,'_Jr').split(' ').pop(); const f=['webp','png','jpg'].map(e=>PUB+'photos/'+base+'.'+e).find(f=>fs_.existsSync(f)); if(!f) throw new Error('No photo for '+n); return uri(f); };
const ph=n=>photo(n);
const lastName=n=>n.replace(/ Jr\.$/,' Jr.').split(' ').slice(n.endsWith('Jr.')?-2:-1).join(' ');
const who=keys=>keys.map(k=>`<span style="--c:${C[k]}"><img src="${photo(EX[k])}">${lastName(EX[k])}</span>`).join('');
const dem={NH:'B',SC:'H',NV:'H',MI:'N',CA:'H',TX:'H',NC:'H',VA:'H',MA:'N',MN:'B',CO:'N',TN:'H',AL:'H',AR:'H',OK:'H',UT:'B',VT:'N',ME:'B'};
const rep={NH:'R',SC:'V',NV:'V',MI:'V',CA:'V',TX:'R',NC:'V',VA:'R',MA:'R',MN:'V',CO:'R',TN:'V',AL:'V',AR:'V',OK:'V',UT:'R',VT:'R',ME:'R'};
const dCard=`<div class="hd"><span class="t">Democratic Primary</span><span class="ex">Example</span></div><div class="mp">${map(st=>dem[st]&&C[dem[st]])}</div>
<div class="who">${who(['H','N','B'])}</div>`;
const rCard=`<div class="hd"><span class="t">Republican Primary</span><span class="ex">Example</span></div><div class="mp">${map(st=>rep[st]&&C[rep[st]])}</div>
<div class="who">${who(['V','R'])}</div>`;
const bar=(xs)=>`<div style="display:flex;height:16px;border-radius:5px;overflow:hidden;margin:6px 0 14px">${xs.map(([c,w])=>`<i style="background:${c};width:${w}%"></i>`).join('')}</div>`;
const delCard=`<div class="hd"><span class="t">Delegates</span><span class="ex">Example</span></div>
<div style="font:700 12px Manrope;letter-spacing:.14em;text-transform:uppercase;color:#9b927f;margin-top:8px">Democrats · through Super Tuesday</div>${bar([[C.H,46],[C.N,24],[C.B,20],['#4a4130',10]])}
<div style="font:700 12px Manrope;letter-spacing:.14em;text-transform:uppercase;color:#9b927f">Republicans · through Super Tuesday</div>${bar([[C.V,58],[C.R,34],['#4a4130',8]])}
<div class="who" style="margin-top:4px">${who(['H','V','R'])}</div>
<div style="height:96px"></div>`;
fs.writeFileSync(OUT+'mu-primary.html',head+fan(rCard,dCard,delCard)+end);

// ---------- Tools: Primary Path (link preview for /tools/?tool=path) ----------
// Example maps only, for the early states through Super Tuesday. Change a name in PP and the color follows.
{
const PP={H:'Kamala Harris',N:'Gavin Newsom',B:'Pete Buttigieg',V:'JD Vance',R:'Marco Rubio',S:'Ron DeSantis'};
const PC=Object.fromEntries(Object.entries(PP).map(([k,n])=>[k,col(n)]));
const pd={SC:'H',NV:'H',NH:'B',NM:'H',MI:'N',VA:'H',CA:'N',TX:'H',NC:'H',MA:'N',MN:'B',CO:'N',TN:'H',AL:'H',OK:'H',AR:'H',UT:'B',ME:'B',VT:'B'};
const pr={IA:'V',NH:'R',NV:'R',SC:'V',CA:'R',TX:'S',NC:'V',TN:'V',AL:'V',VA:'R',OK:'S',AR:'V',UT:'R',MA:'R',MN:'V',CO:'S',ME:'R',VT:'R'};
const tally=(m,k)=>Object.values(m).filter(v=>v===k).length;
const leg=(m,keys)=>keys.map(k=>`<div class="pl" style="--c:${PC[k]}"><img src="${photo(PP[k])}"><span>${lastName(PP[k])}</span><b>${tally(m,k)}</b></div>`).join('');
const pcard=(title,m,keys,top)=>`<div class="pcard" style="top:${top}px"><div class="hd"><span class="t">${title}</span><span class="ex">Example</span></div>
<div class="pin"><div class="pm">${map(st=>m[st]&&PC[m[st]],{sw:1.1})}</div><div class="pls"><div class="plh">States won</div>${leg(m,keys)}</div></div></div>`;
const css=`<style>
.L{position:absolute;left:84px;top:96px;width:470px}
.eb{display:flex;align-items:center;gap:14px;font:600 16px Manrope;letter-spacing:.32em;color:#c9a24a;text-transform:uppercase}.eb img{width:36px;height:36px}
h1{margin:34px 0 0;font:500 112px/0.98 "Cormorant Garamond";color:transparent;background:linear-gradient(180deg,#f3dfa2,#c9a24a 55%,#9a7630);-webkit-background-clip:text;background-clip:text}
.sub{margin:30px 0 0;font:400 25px/1.42 Manrope;color:#e7dfcf;max-width:470px}
.url{position:absolute;left:84px;bottom:66px;font:600 17px Manrope;letter-spacing:.24em;color:#c9a24a}
.pcard{position:absolute;left:566px;width:574px;height:244px;border-radius:18px;background:linear-gradient(180deg,#1c1812,#120f0b);border:1px solid rgba(201,162,74,.45);box-shadow:0 30px 60px rgba(0,0,0,.65);padding:16px 18px;color:#efe6d3}
.pcard .hd{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}
.pcard .t{font:700 12px Manrope;letter-spacing:.2em;text-transform:uppercase;color:#c9a24a}
.pcard .ex{font:700 10px Manrope;letter-spacing:.16em;text-transform:uppercase;color:#9b927f;border:1px solid #4a4130;border-radius:999px;padding:3px 8px}
.pin{display:flex;gap:18px;align-items:center}.pm{width:318px;height:190px;flex:none}
.pls{flex:1;display:flex;flex-direction:column;gap:12px}
.plh{font:700 10.5px Manrope;letter-spacing:.18em;text-transform:uppercase;color:#9b927f}
.pl{display:flex;align-items:center;gap:10px;font:700 15px Manrope;color:#efe6d3}
.pl img{width:34px;height:34px;border-radius:50%;object-fit:cover;border:2.5px solid var(--c);background:#2b3f8c}
.pl span{flex:1}.pl b{font:800 22px/1 Manrope;color:var(--c);font-variant-numeric:tabular-nums}
</style>`;
const rings=uri(path.join(__dirname,'assets/rings.png'));
fs.writeFileSync(OUT+'tool-primary-path.html',head.replace('</style>','</style>'+css)+`<div class="L"><div class="eb"><img src="${rings}">Tools</div><h1>Primary<br>Path</h1><p class="sub">Build a primary map from the early states through Super Tuesday.</p></div><div class="url">UNLOCKTHECOUNT.COM</div>`
 +pcard('Democratic Primary',pd,['H','N','B'],60)+pcard('Republican Primary',pr,['V','R','S'],326)+end);
}

// ---------- Viability Market (link preview for /candidates/?view=market) ----------
// An example market: chance to win the nomination through the four stages. Change a name in VM and the color follows.
{
const VM=[['Kamala Harris',[53,61,74,92]],['Gavin Newsom',[30,27,19,6]],['Pete Buttigieg',[10,9,5,2]]];
const ST=['Forecast','Early States','Super Tuesday','Nomination'];
const X0=644,X1=1010,Y0=470,Y1=150,xs=i=>X0+(X1-X0)*i/3,ys=v=>Y0-(Y0-Y1)*v/100;
let g=[0,25,50,75,100].map(v=>`<line x1="${X0}" x2="${X1}" y1="${ys(v)}" y2="${ys(v)}" stroke="rgba(201,162,74,${v===50?.32:.12})" ${v===50?'stroke-dasharray="4 5"':''}/><text x="${X0-12}" y="${ys(v)+4}" text-anchor="end" font-family="Manrope" font-weight="700" font-size="11" fill="#7d7464">${v}%</text>`).join('');
g+=ST.map((t,i)=>`<line x1="${xs(i)}" x2="${xs(i)}" y1="${Y1}" y2="${Y0}" stroke="rgba(201,162,74,.10)"/><text x="${xs(i)}" y="${Y0+28}" text-anchor="middle" font-family="Manrope" font-weight="700" font-size="10.5" letter-spacing="1.2" fill="#9b927f">${t.toUpperCase()}</text>`).join('');
const curve=v=>v.map((y,i)=>{const x=xs(i),Y=ys(y);if(!i)return `M${x} ${Y}`;const px=xs(i-1),pY=ys(v[i-1]),mx=(px+x)/2;return `C${mx} ${pY} ${mx} ${Y} ${x} ${Y}`;}).join(' ');
g+=VM.map(([n,v])=>`<path d="${curve(v)}" fill="none" stroke="${col(n)}" stroke-width="5" stroke-linecap="round"/>`+v.map((y,i)=>`<circle cx="${xs(i)}" cy="${ys(y)}" r="${i===3?0:5}" fill="${col(n)}" stroke="#120f0b" stroke-width="2"/>`).join('')).join('');
const ends=VM.map(([n,v],k)=>{const y=ys(v[3]);const top=k===0?y-15:k===1?y-36:y-12;return `<div class="vme" style="top:${top}px;--c:${col(n)}"><img src="${photo(n)}"><span>${lastName(n)}</span><b>${v[3]}%</b></div>`;}).join('');
const css=`<style>
.L{position:absolute;left:84px;top:96px;width:470px}
.eb{display:flex;align-items:center;gap:14px;font:600 16px Manrope;letter-spacing:.32em;color:#c9a24a;text-transform:uppercase}.eb img{width:36px;height:36px}
h1{margin:34px 0 0;font:500 112px/0.98 "Cormorant Garamond";color:transparent;background:linear-gradient(180deg,#f3dfa2,#c9a24a 55%,#9a7630);-webkit-background-clip:text;background-clip:text}
.sub{margin:30px 0 0;font:400 25px/1.42 Manrope;color:#e7dfcf;max-width:470px}
.url{position:absolute;left:84px;bottom:66px;font:600 17px Manrope;letter-spacing:.24em;color:#c9a24a}
.vmp{position:absolute;left:566px;top:60px;width:574px;height:510px;border-radius:18px;background:linear-gradient(180deg,#1c1812,#120f0b);border:1px solid rgba(201,162,74,.45);box-shadow:0 30px 60px rgba(0,0,0,.65)}
.vmh{position:absolute;left:590px;top:84px;width:526px;display:flex;justify-content:space-between;align-items:center}
.vmh .t{font:700 12px Manrope;letter-spacing:.2em;text-transform:uppercase;color:#c9a24a}
.vmh .ex{font:700 10px Manrope;letter-spacing:.16em;text-transform:uppercase;color:#9b927f;border:1px solid #4a4130;border-radius:999px;padding:3px 8px}
.vms{position:absolute;left:590px;top:108px;font:500 14px Manrope;color:#cfc6b2}
.vme{position:absolute;left:1020px;display:flex;align-items:center;gap:7px;font:700 12px Manrope;color:#efe6d3}
.vme img{width:30px;height:30px;border-radius:50%;object-fit:cover;border:2.5px solid var(--c);background:#2b3f8c}
.vme span{display:none}.vme b{font:800 15px Manrope;color:var(--c)}
.vmk{position:absolute;left:644px;top:528px;display:flex;gap:22px}.vmk span{display:inline-flex;align-items:center;gap:8px;font:700 13px Manrope;color:#efe6d3}.vmk i{width:18px;height:4px;border-radius:2px;background:var(--c)}
svg.vm{position:absolute;left:0;top:0}
</style>`;
const key=`<div class="vmk">${VM.map(([n])=>`<span style="--c:${col(n)}"><i></i>${lastName(n)}</span>`).join('')}</div>`;
const rings=uri(path.join(__dirname,'assets/rings.png'));
fs.writeFileSync(OUT+'viability-market.html',head.replace('</style>','</style>'+css)+`<div class="L"><div class="eb"><img src="${rings}">Candidate Watch</div><h1>Viability<br>Market</h1><p class="sub">Unlocking the path to the nomination.</p></div><div class="url">UNLOCKTHECOUNT.COM</div>
<div class="vmp"></div><div class="vmh"><span class="t">Democratic Primary</span><span class="ex">Example</span></div><div class="vms">Chance to win the nomination</div>
<svg class="vm" width="1200" height="630" viewBox="0 0 1200 630">${g}</svg>${ends}${key}`+end);
}

// ---------- Forecast: three of the 11,111 simulations ----------
const simCard=(s,label)=>{const d=s.d,r=538-d;const res=d>=270?`<span style="color:#6f9be8">D ${d}</span> <span style="color:#9b927f">·</span> <span style="color:#e07a7a">R ${r}</span>`:d===269?`<span style="color:#c9a24a">269–269</span>`:`<span style="color:#e07a7a">R ${r}</span> <span style="color:#9b927f">·</span> <span style="color:#6f9be8">D ${d}</span>`;
 return `<div class="hd"><span class="t">Simulation ${s.k.toLocaleString()} of ${sims.n.toLocaleString()}</span></div><div class="mp">${map(st=>s.w[st]==='D'?DEM:s.w[st]==='R'?REP:null)}</div>
 <div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:8px"><span class="big">${res}</span><span class="ex">${label}</span></div>`;};
if(sims) fs.writeFileSync(OUT+'mu-forecast.html',head+fan(simCard(sims.rwin,'Republican wins'),simCard(sims.dwin,'Democrat wins'),simCard(sims.tie,'Tie'))+end);

// ---------- Hypothetical Matchups: the matchup cards fanned ----------
const im=n=>`<img src="${uri(OUT+'matchup-'+n+'.jpg')}" style="width:100%;display:block;border-radius:10px">`;
const ic='style="padding:10px;width:500px"';
const imw=im;
fs.writeFileSync(OUT+'mu-hypothetical.html',head+`<div class="card" ${ic.slice(0,-1)};left:80px;top:150px;transform:rotate(-8deg) scale(.88);opacity:.92">${imw('buttigieg-vs-vance')}</div><div class="card" ${ic.slice(0,-1)};left:620px;top:150px;transform:rotate(8deg) scale(.88);opacity:.92">${im('harris-vs-vance')}</div><div class="card" ${ic.slice(0,-1)};left:350px;top:95px;z-index:3">${im('newsom-vs-vance')}</div>`+end);

// ---------- Build Your Map: part of a map someone built ----------
const R2024D=['CA','OR','WA','NM','CO','MN','IL','VA','MD','DE','NJ','NY','CT','RI','MA','VT','NH','ME','HI','DC'];
const custom={PA:'toss',WI:'toss',NV:'toss',MI:'leanD',GA:'leanR',AZ:'leanR',NC:'leanR',MN:'likelyD',NH:'likelyD',VA:'likelyD',OH:'likelyR',IA:'likelyR',TX:'likelyR',FL:'likelyR'};
const RC={safeD:'#2b5fb4',likelyD:'#5a8ae0',leanD:'#a3bdea',toss:'#c9a24a',leanR:'#e8a39d',likelyR:'#d05a52',safeR:'#a32727'};
const rat=st=>custom[st]||(R2024D.includes(st)?'safeD':'safeR');
const bb=sts=>{let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;sts.forEach(st=>{for(const m of M.paths[st].matchAll(/(-?\d+\.?\d*)[ ,](-?\d+\.?\d*)/g)){const x=+m[1],y=+m[2];x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}});return [x0,y0,x1,y1];};
const ar=1148/508, w=720, h=w/ar, cx=655, cy=245;
const vb=[cx-w/2,cy-h/2,w,h];
const lbl=['MN','WI','MI','IA','IL','IN','OH','PA','NY','KY','TN','NC','GA','SC','VA','WV','MO','AL','MS','AR','FL'];
const chips=Object.entries({safeD:'Safe D',likelyD:'Likely D',leanD:'Lean D',toss:'Toss-up',leanR:'Lean R',likelyR:'Likely R',safeR:'Safe R'}).map(([k,v])=>`<span style="display:inline-flex;align-items:center;gap:7px;padding:7px 13px;border-radius:999px;border:1px solid ${k==='toss'?'#c9a24a':'#4a4130'};font:700 13px Manrope;color:#efe6d3;background:${k==='toss'?'rgba(201,162,74,.18)':'rgba(11,10,8,.7)'}"><i style="width:11px;height:11px;border-radius:50%;background:${RC[k]}"></i>${v}</span>`).join('');
fs.writeFileSync(OUT+'mu-build.html',head+`<div style="position:absolute;left:26px;right:26px;top:26px;bottom:26px;border-radius:18px;overflow:hidden"><div style="position:absolute;left:0;right:0;top:70px;bottom:0">${map(st=>RC[rat(st)],{vb,labels:lbl,sw:1.4,lab:st=>st})}</div>
<div style="position:absolute;top:18px;left:0;right:0;display:flex;justify-content:center;gap:8px">${chips}</div></div>`+end);

// ---------- Senate 2028: the 34 seats up ----------
const up=Object.keys(RT.SENATE_2028);
const dots=[...Array(100)].map((_,i)=>i<40?'#2b5fb4':i<74?'#c9a24a':'#a32727');
const dotRow=dots.map(c=>`<i style="width:8px;height:18px;border-radius:2px;background:${c}"></i>`).join('');
fs.writeFileSync(OUT+'mu-senate.html',head+`<div style="position:absolute;left:150px;right:150px;top:52px;height:440px">${map(st=>up.includes(st)?'#c9a24a':'#2a2722',{sw:1.4})}</div>
<div style="position:absolute;left:0;right:0;bottom:62px;display:flex;flex-direction:column;align-items:center;gap:10px"><div style="display:flex;gap:2px">${dotRow}</div>
<div style="display:flex;gap:26px;font:700 13px Manrope;letter-spacing:.14em;text-transform:uppercase;color:#cfc6b2"><span><b style="color:#6f9be8">40</b> Democrats not up</span><span><b style="color:#c9a24a">34</b> seats up in 2028</span><span><b style="color:#e07a7a">26</b> Republicans not up</span></div></div>`+end);
console.log('ok', up.length);
