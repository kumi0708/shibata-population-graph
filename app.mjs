import {mountDetails} from './detail.mjs';

const $ = id => document.getElementById(id);
const fmt = new Intl.NumberFormat('ja-JP');
const pct = n => Number.isFinite(n) ? n.toFixed(1)+'%' : '—';
const change = (a,b) => a ? ((b-a)/a)*100 : NaN;
const signed = n => (n>0?'+':'') + pct(n);
const dateText = ymd => {const [y,m,d]=ymd.split('-').map(Number);return y+'年'+(m?m+'月':'')+(d?d+'日':'');};
const ordered = a => [...a].sort((l,r)=>l.date.localeCompare(r.date));
const year = r => r.date.slice(0,4);
const november = rows => ordered(rows.filter(r=>r.date.slice(5,7)==='11'));
const state = { rows:[], trendIndex:0, ageRows:[] };
const colors = {pop:'#7ae1f2', hh:'#ff9b40', young:'#7ae1f2', work:'#b8794d', old:'#ffd188', rate:'#faf3e1'};
const el = (tag, attrs={}, text) => {const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;return e};
const s = (tag, attrs={}, text) => {const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;return e};
function table(id,caption,heads,rows) {
  const t=el('table'), c=el('caption',{},caption), head=el('thead'), hr=el('tr'), body=el('tbody');
  for(const h of heads) hr.append(el('th',{scope:'col'},h));
  head.append(hr);
  for(const row of rows){const tr=el('tr');tr.append(el('th',{scope:'row'},row[0]));for(const x of row.slice(1))tr.append(el('td',{},x));body.append(tr);}
  t.append(c,head,body);$(id).replaceChildren(t);
}
function dimensions(id,left='人',right='世帯') {
  const node=$(id), w=Math.max(250,Math.floor(node.clientWidth)), h=w<520 ? 232 : 338;
  const l=w<440?42:55,r=l, top=33, bottom=h-26, pw=w-l-r, ph=bottom-top;
  const svg=s('svg',{viewBox:[0,0,w,h].join(' '),role:'img','aria-label':id==='trend-plot'?'人口と世帯数の折れ線グラフ。正確な値は直下の選択欄とデータ表から確認できます。':'年齢3区分の積み上げ棒と高齢化率。正確な値はデータ表から確認できます。'});
  svg.append(s('text',{x:l,y:19,class:'axis-unit','text-anchor':'end'},left),s('text',{x:w-r,y:19,class:'axis-unit'},right));
  node.replaceChildren(svg);
  return {svg,w,h,l,r,top,bottom,pw,ph};
}
const round = (n,step,method) => Math[method](n/step)*step;
function trendScale(rows,field) {
  const values=rows.map(x=>x[field]), mn=Math.min(...values), mx=Math.max(...values), delta=Math.max(mx-mn,1);
  const raw=delta/3;const base=10**Math.floor(Math.log10(raw));
  const step=[1,2,2.5,5,10].map(n=>base*n).find(n=>n>=raw);const from=Math.max(0,round(mn,step,'floor')), to=round(mx,step,'ceil');
  return [from===to?Math.max(0,from-step):from,to];
}
function guides(d,left,right) {
  const {svg,l,w,r,top,ph}=d;
  for(let n=0;n<=4;n++){
    const y=top+ph*n/4;
    svg.append(s('line',{x1:l,x2:w-r,y1:y,y2:y,class:'grid'}),
      s('text',{x:l-4,y:y+4,'text-anchor':'end'},left(n)),
      s('text',{x:w-r+4,y:y+4},right(n)));
  }
}
const axisNum=n=> n>=1000 ? (Math.round(n/100)/10)+'k' : String(Math.round(n));
function line(svg,points,color,dashed=false) {
  svg.append(s('polyline',{points:points.map(p=>p.join(',')).join(' '),fill:'none',stroke:color,'stroke-width':2.5,'stroke-linejoin':'round','stroke-linecap':'round',...(dashed?{'stroke-dasharray':'6 5'}:{})}));
}
function renderTrend() {
  if(!state.rows.length)return;
  const d=dimensions('trend-plot'),{svg,w,l,top,pw,ph,bottom}=d, rows=state.rows;
  const pop=trendScale(rows,'population'),hh=trendScale(rows,'households');
  const py=v=>bottom-(v-pop[0])/(pop[1]-pop[0])*ph,hy=v=>bottom-(v-hh[0])/(hh[1]-hh[0])*ph;
  guides(d,i=>axisNum(pop[1]-(pop[1]-pop[0])*i/4),i=>axisNum(hh[1]-(hh[1]-hh[0])*i/4));
  const times=rows.map(r=>Date.parse(r.date+'T00:00:00Z')), t0=times[0], t1=times.at(-1);
  const tx=t=>l+(t0===t1?.5:(t-t0)/(t1-t0))*pw, x=i=>tx(times[i]);
  for(const [stamp,label] of [['2005-05-01','市域変更'],['2012-07-09','台帳変更']]) {
    const t=Date.parse(stamp+'T00:00:00Z'); if(t<t0 || t>t1)continue;
    const px=tx(t), labelX=px+(w<420 && label==='台帳変更'?4:6);
    svg.append(s('line',{x1:px,x2:px,y1:top,y2:bottom,class:'break'}),s('text',{x:labelX,y:24,class:'break-label'},label));
  }
  const annual=$('trend-mode').value==='year';
  const labels=w<430?3:w<730?5:8;
  for(let n=0;n<labels;n++){
    const i=Math.round(n*(rows.length-1)/(labels-1));
    const anchor=n===0?'start':n===labels-1?'end':'middle';
    svg.append(s('text',{x:x(i),y:bottom+18,'text-anchor':anchor},annual?year(rows[i]):rows[i].date.slice(0,7)));
  }
  // Do not connect long gaps in either series.
  let seg=[];
  const draw=indices=>{
    if(!indices.length)return;
    line(svg,indices.map(i=>[x(i),py(rows[i].population)]),colors.pop);
    line(svg,indices.map(i=>[x(i),hy(rows[i].households)]),colors.hh,true);
    if(indices.length===1){const i=indices[0];svg.append(s('circle',{cx:x(i),cy:py(rows[i].population),r:3,fill:colors.pop}),s('circle',{cx:x(i),cy:hy(rows[i].households),r:3,fill:colors.hh}));}
  };
  times.forEach((t,i)=>{if(i&&((t-times[i-1])/86400000>(annual?400:48)||rows[i].break==='merger')){draw(seg);seg=[];}seg.push(i);});draw(seg);
  const cursor=s('line',{y1:top,y2:bottom,class:'cursor'}), dots=[colors.pop,colors.hh].map(fill=>s('circle',{r:4.5,fill,stroke:'#0a0b08','stroke-width':1.5}));
  svg.append(cursor,...dots);
  function select(index){
    state.trendIndex=index; const r=rows[index], px=x(index);
    for(const k of ['x1','x2'])cursor.setAttribute(k,px);
    dots.forEach((dot,i)=>{dot.setAttribute('cx',px);dot.setAttribute('cy',i?hy(r.households):py(r.population));});
    $('trend-date').value=String(index);$('trend-reading').textContent=dateText(r.date)+'：人口 '+fmt.format(r.population)+'人／世帯 '+fmt.format(r.households)+'世帯';
  }
  select(state.trendIndex);
  $('trend-date').onchange=e=>select(+e.target.value);
  svg.addEventListener('click',e=>{
    const b=svg.getBoundingClientRect(), pos=(e.clientX-b.left)*w/b.width;let idx=0;
    for(let i=1;i<rows.length;i++)if(Math.abs(x(i)-pos)<Math.abs(x(idx)-pos))idx=i;
    select(idx);
  });
}
function eraGroup(r) {
  const vals=[0,0,0];
  for(const g of r.groups) if(Number.isFinite(g.min))vals[g.min<=14?0:g.min<=64?1:2]+=g.total??g.male+g.female;
  const sum = vals.reduce((a,b)=>a+b,0);
  return {...r,vals,sum,rate:sum?100*vals[2]/sum:0};
}
function renderAges() {
  if(!state.ageRows.length)return;
  const d=dimensions('age-plot','人','%'),{svg,w,l,pw,ph,bottom}=d, rows=state.ageRows;
  const topCount=Math.ceil(Math.max(...rows.map(r=>r.sum))/20000)*20000||20000, topRate=Math.max(40,Math.ceil(Math.max(...rows.map(r=>r.rate))/10)*10);
  const y=v=>bottom-v/topCount*ph, yr=v=>bottom-v/topRate*ph;
  guides(d,i=>axisNum(topCount*(1-i/4)),i=>Math.round(topRate*(1-i/4))+'%');
  const gap=pw/rows.length, bw=gap*.64;const cx=i=>l+gap*(i+.5);
  rows.forEach((r,i)=>{
    let acc=0;
    r.vals.forEach((val,k)=>{
      const block=s('rect',{x:cx(i)-bw/2,y:y(acc+val),width:bw,height:y(acc)-y(acc+val),fill:[colors.young,colors.work,colors.old][k]});
      block.append(s('title',{},year(r)+'年：'+['0〜14歳','15〜64歳','65歳以上'][k]+' '+fmt.format(val)+'人'));svg.append(block);acc+=val;
    });
    if(w>490||i%2===0||i===rows.length-1)svg.append(s('text',{x:cx(i),y:bottom+18,'text-anchor':'middle'},w>490?year(r):'’'+year(r).slice(2)));
  });
  const points=rows.map((r,i)=>[cx(i),yr(r.rate)]);
  line(svg,points,colors.rate,true);
  points.forEach(([x,y],i)=>{const dot=s('circle',{cx:x,cy:y,r:3.8,fill:colors.rate,stroke:'#141611','stroke-width':1.6});dot.append(s('title',{},year(rows[i])+'年 '+pct(rows[i].rate)));svg.append(dot);});
}
function populateTrend(monthlySubset,annualSubset) {
  const mode=$('trend-mode'), date=$('trend-date');
  function options(){
    state.rows=mode.value==='month'?monthlySubset:annualSubset;state.trendIndex=state.rows.length-1;
    const newestFirst=state.rows.map((r,i)=>el('option',{value:i},dateText(r.date))).reverse();
    date.replaceChildren(...newestFirst);
    const p=$('trend-note'); const anchor=el('a',{href:'https://www.city.shibata.lg.jp/machidukuri/seisaku/kouiki/gappei/1002198.html'},'2005年5月の合併');
    p.replaceChildren(mode.value==='year'?'毎年11月末で比較。':'各月末。', ' ',anchor,'で市域が広がりました（1〜4月は合併前の市。月次の線を分割）。2012年7月に住民基本台帳制度が変わりましたが、変更前も外国人住民を含む市公表の総数を使用しています。左右の軸の単位は異なり、線の交差は値の一致を表しません。');
    table('trend-table','表示中の人口・世帯数（公表値）',['基準日','人口（人）','世帯数（世帯）'],[...state.rows].reverse().map(r=>[dateText(r.date),fmt.format(r.population),fmt.format(r.households)]));renderTrend();
  }
  mode.addEventListener('change',options);options();
}
function metrics(history,ages) {
  const first=november(history)[0], last=history.at(-1), a=ages.at(-1);
  const items=[
    ['人口',fmt.format(last.population),'人',dateText(last.date)+' ／ '+dateText(first.date)+'比 '+signed(change(first.population,last.population)),'population'],
    ['世帯数',fmt.format(last.households),'世帯',dateText(last.date)+' ／ '+dateText(first.date)+'比 '+signed(change(first.households,last.households)),'households'],
    ['高齢化率',pct(a.rate),'',dateText(a.date)+' ／ 65歳以上の割合','aging']
  ];
  for(const [label,value,unit,note,cls] of items){const box=el('div',{class:cls}),v=el('dd',{class:'value'},value);if(unit)v.append(el('small',{},unit));box.append(el('dt',{},label),v,el('dd',{class:'sub'},note));$('snapshot').append(box);}
}
async function boot() {
  const res=await fetch('./data/population.json',{cache:'no-cache'});if(!res.ok)throw Error('Data '+res.status);
  const data=await res.json(), history=ordered(data.cityTrend), ages=november(data.ages).map(eraGroup);
  const monthly=history, annual=november(history);
  state.ageRows=ages;
  $('dashboard').hidden=false;$('status').hidden=true;
  metrics(history,ages);
  populateTrend(monthly,annual);
  $('age-note').textContent=dateText(ages[0].date)+'〜'+dateText(ages.at(-1).date)+'、毎年11月末。棒は人数、破線は65歳以上の割合。基準日は下の表で確認できます。';
  table('age-table','年齢3区分と高齢化率',['基準日','0〜14歳','15〜64歳','65歳以上','高齢化率'],[...ages].reverse().map(r=>[dateText(r.date),...r.vals.map(n=>fmt.format(n)+'人'),pct(r.rate)]));
  renderAges();mountDetails(data);
  const observer=new ResizeObserver(()=>{renderTrend();renderAges();});observer.observe($('trend-plot').parentElement);observer.observe($('age-plot').parentElement);
}
boot().catch(error=>{$('status').hidden=false;$('status').textContent='データを表示できませんでした。再読み込みするか、ページ下部の市の原表をご確認ください。';console.error(error);});
