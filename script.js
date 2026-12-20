const H=3600000, $=s=>document.querySelector(s);
const fmt=ms=>new Date(ms).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'});
const rs=n=>'₹'+n.toLocaleString('en-IN');
const nextHour=()=>Math.ceil(Date.now()/H)*H;
const localVal=ms=>new Date(ms-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16);
function seed(){
  const mk=(id,name,area,rate,n)=>({id,name,area,rate,n,occ:[...Array(n).keys()].filter(()=>Math.random()<.35)});
  return {lots:[mk(1,'City Centre Plaza','Market road',30,24),mk(2,'Railway Station Lot','Platform side',20,30),mk(3,'Mall Basement P2','Level -2',50,18)],bookings:[]};
}
function load(){try{const r=localStorage.getItem('bayfinder1');if(r)return JSON.parse(r)}catch(e){}return seed()}
function save(){try{localStorage.setItem('bayfinder1',JSON.stringify(S))}catch(e){}}
let S=load();
let V={tab:'find',lot:S.lots[0].id,sel:null,start:nextHour(),dur:2,plate:'',err:'',scan:'',scanMsg:''};
const lot=id=>S.lots.find(l=>l.id===id);
function busy(l,i,s,e){
  if(S.bookings.some(b=>b.lot===l.id&&b.slot===i&&b.status==='active'&&s<b.end&&e>b.start))return true;
  const now=Date.now();
  return l.occ.includes(i)&&s<now+H&&e>now;
}
function status(b){return b.status==='cancelled'?'cancelled':(b.end<Date.now()?'completed':'active')}
function setTab(t){V.tab=t;render()}
function render(){
  const now=Date.now(), tot=S.lots.reduce((a,l)=>a+l.n,0), bk=S.bookings.filter(b=>b.status!=='cancelled');
  const occ=S.lots.reduce((a,l)=>a+[...Array(l.n).keys()].filter(i=>l.occ.includes(i)||bk.some(b=>b.lot===l.id&&b.slot===i&&b.start<=now&&b.end>now)).length,0);
  const up=bk.filter(b=>b.end>now).length, rev=bk.reduce((a,b)=>a+b.amount,0);
  $('#nav').innerHTML=`<div class="kpi"><b>${tot-occ}</b><span>Free bays now</span></div><div class="kpi"><b>${occ}/${tot}</b><span>Occupied</span></div><div class="kpi"><b>${up}</b><span>Active bookings</span></div><div class="kpi"><b>${rs(rev)}</b><span>Revenue</span></div>`;
  $('#app').innerHTML=findView()+`<div class="dash"><section><h2>My bookings</h2>${mineView()}</section><section><h2>Lot control</h2>${ownerView()}</section></div>`;
}
function findView(){
  const l=lot(V.lot), s=V.start, e=s+V.dur*H;
  if(V.sel!==null&&busy(l,V.sel,s,e))V.sel=null;
  let free=0;
  const bays=[...Array(l.n).keys()].map(i=>{const t=busy(l,i,s,e);if(!t)free++;return `<button class="bay ${t?'taken':''} ${V.sel===i?'sel':''}" ${t?'disabled aria-label="Bay '+(i+1)+' taken"':''} onclick="pick(${i})">${i+1}<small>${t?'taken':V.sel===i?'yours':'free'}</small></button>`}).join('');
  const amt=l.rate*V.dur;
  return `<div class="lots">${S.lots.map(x=>`<button class="lot" aria-pressed="${x.id===V.lot}" onclick="setLot(${x.id})"><b>${x.name}</b><small>${x.area} · ${rs(x.rate)}/hour</small></button>`).join('')}</div>
  <div class="grid two"><div class="card"><div class="row"><h2>${l.name}</h2><span class="tag">${free} of ${l.n} free for your time</span></div>
  <p style="color:var(--mute);margin:4px 0 12px">Pick a bay. Bays taken by another booking or by a sensor reading are blocked.</p>
  <div class="bays" role="group" aria-label="Parking bays">${bays}</div>
  <div class="key"><span>Free: open bay</span><span>Yellow: your pick</span><span>Hatched: taken</span></div></div>
  <div class="card"><h3>Book your bay</h3>
  <label for="st">Arrive at</label><input id="st" type="datetime-local" min="${localVal(Date.now())}" value="${localVal(s)}" onchange="setStart(this.value)">
  <label for="du">Stay for</label><select id="du" onchange="V.dur=+this.value;V.err='';render()">${[1,2,3,4,6,8,12].map(h=>`<option value="${h}" ${h===V.dur?'selected':''}>${h} hour${h>1?'s':''}</option>`).join('')}</select>
  <label for="pl">Vehicle number</label><input id="pl" placeholder="PB 07 AB 1234" value="${V.plate}" oninput="V.plate=this.value.toUpperCase()">
  <div class="row" style="margin-top:14px"><span>${V.sel!==null?'Bay '+(V.sel+1):'No bay selected'}</span><span class="price">${rs(amt)}</span></div>
  <p class="msg" role="alert">${V.err}</p>
  <button class="btn" onclick="checkout()">Continue to payment</button></div></div>`;
}
function setLot(id){V.lot=id;V.sel=null;V.err='';render()}
function setStart(v){const t=new Date(v).getTime();if(!isNaN(t))V.start=Math.max(t,Date.now());V.err='';render()}
function pick(i){V.sel=i;V.err='';render()}
function checkout(){
  const l=lot(V.lot), amt=l.rate*V.dur;
  if(V.sel===null){V.err='Select a free bay first.';return render()}
  if(!/^[A-Z]{2}\s?\d{1,2}\s?[A-Z]{0,3}\s?\d{3,4}$/.test(V.plate.trim())){V.err='Enter a valid vehicle number, like PB 07 AB 1234.';return render()}
  $('#modal').innerHTML=`<div class="modal"><div class="card"><h3>Pay ${rs(amt)}</h3><p>${l.name}, bay ${V.sel+1}<br>${fmt(V.start)} for ${V.dur} hour${V.dur>1?'s':''}</p>
  <p style="color:var(--mute);font-size:.9rem">Demo payment. In production this step opens Razorpay or UPI.</p>
  <button class="btn" onclick="pay()">Pay ${rs(amt)} with UPI</button><button class="btn ghost" style="margin-top:10px" onclick="closeM()">Cancel</button></div></div>`;
}
function pay(){
  const l=lot(V.lot), e=V.start+V.dur*H;
  if(busy(l,V.sel,V.start,e)){closeM();V.sel=null;V.err='That bay was just taken. Pick another.';return render()}
  const b={id:'BF'+Date.now().toString(36).toUpperCase(),lot:l.id,slot:V.sel,plate:V.plate.trim(),start:V.start,end:e,amount:l.rate*V.dur,status:'active'};
  S.bookings.unshift(b);save();V.sel=null;V.plate='';V.err='';
  ticket(b.id);render();
}
function qr(text){const q=qrcode(0,'M');q.addData(text);q.make();return q.createSvgTag({cellSize:4,margin:0,scalable:true})}
function ticket(id){
  const b=S.bookings.find(x=>x.id===id), l=lot(b.lot);
  let code='';try{code=qr(b.id)}catch(e){code='<p>'+b.id+'</p>'}
  $('#modal').innerHTML=`<div class="modal"><div class="card"><h3>${status(b)==='cancelled'?'Cancelled ticket':'Your parking ticket'}</h3>
  <div class="qr">${code}</div><b style="font:700 1.4rem 'Barlow Condensed'">${b.id}</b>
  <p>${l.name}, bay ${b.slot+1}<br>${b.plate}<br>${fmt(b.start)} to ${fmt(b.end)}<br>Paid ${rs(b.amount)}</p>
  <button class="btn" onclick="closeM()">Done</button></div></div>`;
}
function closeM(){$('#modal').innerHTML=''}
function mineView(){
  if(!S.bookings.length)return `<div class="card empty">No bookings yet. Find a bay and your tickets will show up here.</div>`;
  return `<div class="list">${S.bookings.map(b=>{const l=lot(b.lot),st=status(b);return `<div class="card"><div class="row"><h3>${l.name}, bay ${b.slot+1}</h3><span class="tag ${st}">${st}</span></div>
  <p style="margin:6px 0;color:var(--mute)">${b.plate} · ${fmt(b.start)} to ${fmt(b.end)} · ${rs(b.amount)}</p>
  <div style="display:flex;gap:8px"><button class="btn ghost" onclick="ticket('${b.id}')">Show QR ticket</button>${st==='active'&&b.start>Date.now()?`<button class="btn ghost danger" onclick="cancel('${b.id}')">Cancel and refund</button>`:''}</div></div>`}).join('')}</div>`;
}
function cancel(id){const b=S.bookings.find(x=>x.id===id);b.status='cancelled';save();render()}
function ownerView(){
  const now=Date.now();
  const cards=S.lots.map(l=>{
    const bk=S.bookings.filter(b=>b.lot===l.id&&b.status!=='cancelled'), rev=bk.reduce((a,b)=>a+b.amount,0);
    const occNow=[...Array(l.n).keys()].filter(i=>l.occ.includes(i)||bk.some(b=>b.slot===i&&b.start<=now&&b.end>now)).length;
    const bays=[...Array(l.n).keys()].map(i=>{const t=l.occ.includes(i);return `<button class="bay ${t?'taken':''}" aria-label="Bay ${i+1} ${t?'occupied':'empty'}, toggle sensor" onclick="toggle(${l.id},${i})">${i+1}</button>`}).join('');
    return `<div class="card"><div class="row"><h2>${l.name}</h2><label style="margin:0;font-weight:500">Rate ₹/hour <input type="number" min="0" value="${l.rate}" style="width:80px;display:inline-block" onchange="setRate(${l.id},this.value)"></label></div>
    <div class="stat"><div><b>${occNow}/${l.n}</b><span>Occupied now</span></div><div><b>${bk.length}</b><span>Bookings</span></div><div><b>${rs(rev)}</b><span>Revenue</span></div></div>
    <p style="color:var(--mute);margin:0 0 8px">Sensor readings. Click a bay to flip it, like a car arriving or leaving.</p><div class="bays adminbays">${bays}</div></div>`}).join('');
  return `<div class="list"><div class="card"><div class="row"><h3>Gate check</h3></div>
  <div style="display:flex;gap:8px;margin-top:8px"><input aria-label="Ticket code" placeholder="Enter ticket code, like BF1A2B3C" value="${V.scan}" oninput="V.scan=this.value.toUpperCase()"><button class="btn ghost" onclick="scanT()">Check</button></div><p class="msg" style="color:var(--ink)">${V.scanMsg}</p>
  <button class="btn ghost" onclick="simulate()">Simulate sensor update</button></div>${cards}
  <div class="card"><h3>Add a parking lot</h3><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">
  <div><label for="nn">Name</label><input id="nn"></div><div><label for="na">Area</label><input id="na"></div><div><label for="ns">Bays</label><input id="ns" type="number" min="1" max="60" value="20"></div><div><label for="nr">₹ per hour</label><input id="nr" type="number" min="0" value="30"></div></div>
  <button class="btn" onclick="addLot()">Add lot</button></div></div>`;
}
function toggle(id,i){const l=lot(id),k=l.occ.indexOf(i);k<0?l.occ.push(i):l.occ.splice(k,1);save();render()}
function setRate(id,v){lot(id).rate=Math.max(0,+v||0);save();render()}
function simulate(){S.lots.forEach(l=>{for(let n=0;n<3;n++){const i=Math.floor(Math.random()*l.n),k=l.occ.indexOf(i);k<0?l.occ.push(i):l.occ.splice(k,1)}});save();render()}
function scanT(){
  const b=S.bookings.find(x=>x.id===V.scan.trim());
  if(!b)V.scanMsg='No booking found with that code.';
  else{const st=status(b),l=lot(b.lot);V.scanMsg=st==='cancelled'?'Ticket cancelled. Do not admit.':st==='completed'?'Ticket expired.':`Valid. ${b.plate}, ${l.name} bay ${b.slot+1}, ${fmt(b.start)} to ${fmt(b.end)}.`}
  render();
}
function addLot(){
  const n=$('#nn').value.trim(),c=Math.min(60,Math.max(1,+$('#ns').value||20));
  if(!n)return;
  S.lots.push({id:Date.now(),name:n,area:$('#na').value.trim()||'New lot',rate:Math.max(0,+$('#nr').value||0),n:c,occ:[]});save();render();
}
render();