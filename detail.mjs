const num = new Intl.NumberFormat('ja-JP');
const valid = Number.isFinite;
const fmt = n => valid(n) ? num.format(n) : '—';
const year = x => Number(String(x).slice(0,4));
const date = x => String(x ?? '').replace(/^(\d{4})-(\d\d)(?:-(\d\d))?$/, (_,y,m,d) => y+'年'+Number(m)+'月'+(d ? Number(d)+'日' : ''));
const node = (tag, css, text) => {
  const item = document.createElement(tag);
  if (css) item.className = css;
  if (text !== undefined) item.textContent = text;
  return item;
};
const note = text => node('p','detail-note',text);
function disclose(label) {
  const detail = node('details','detail-disclosure');
  detail.append(node('summary','',label));
  return detail;
}
function bar(cls, percentage) {
  const item = node('span',cls);
  item.style.setProperty('--size',percentage+'%');
  return item;
}
function ageTable(groups) {
  const table = node('table','detail-table'), thead = node('thead'), tbody = node('tbody');
  for (const [isHeader,cells] of [[true,['年齢階級','男性','女性','総数']], ...groups.map(g=>[false,[g.label,fmt(g.male),fmt(g.female),fmt(g.total)]])]) {
    const tr = node('tr');
    cells.forEach((value,i)=>{
      const td = node(isHeader || !i ? 'th' : 'td','',value);
      if (isHeader || !i) td.scope = isHeader ? 'col' : 'row';
      tr.append(td);
    });
    (isHeader ? thead : tbody).append(tr);
  }
  table.append(thead,tbody);
  return table;
}
function ageSide(n,max,sex) {
  const item = node('span','detail-age-side '+sex);
  item.append(bar('detail-age-bar',valid(n) ? n/max*100 : 0),node('b','',fmt(n)));
  return item;
}
export function mountPyramid(container,ages) {
  container.replaceChildren();
  const inRange = ages.filter(a=>year(a.date)>=2018 && year(a.date)<=2026 && a.groups?.some(g=>valid(g.male) || valid(g.female)))
    .sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  const month = String(inRange.at(-1)?.date ?? '').slice(5,7);
  const byYear = new Map(inRange.filter(a=>!month || String(a.date).slice(5,7) === month).map(a=>[year(a.date),a]));
  const years = [...byYear.keys()];
  if (!years.length) {
    container.append(note('2018〜2026年の男女別・年齢階級別データは未掲載です。'));
    return () => {};
  }
  const max = Math.ceil(Math.max(1,...[...byYear.values()].flatMap(a=>a.groups.flatMap(g=>[g.male,g.female]).filter(valid)))/500)*500;
  const controls = node('div','detail-age-controls'), label = node('label','','表示年');
  label.htmlFor = 'detail-age-year';
  const play = node('button','detail-button','再生');
  play.type = 'button';
  const display = node('span','detail-year');
  const slider = node('input','detail-slider');
  Object.assign(slider,{type:'range',min:2018,max:2026,step:1,value:years.at(-1),id:label.htmlFor});
  const scale = node('div','detail-range-scale');
  scale.append(node('span','','2018'),node('span','','2026'));
  controls.append(label,display,play,slider,scale);
  const status = node('p','detail-status'), graph = node('div','detail-age-chart');
  status.setAttribute('aria-live','polite');
  const equivalent = disclose('人口ピラミッドの数値表を開く'), tableSlot = node('div');
  equivalent.append(tableSlot);
  graph.setAttribute('aria-hidden','true');
  container.append(controls,status,graph,equivalent);
  if (years.length < 9) container.append(note('実測値を確認できた年のみ掲載。未掲載の年に推計値は入れていません。'));
  container.append(note('左右とも全表示年で共通の人口軸。男女別の値がない階級は「—」で表示します。'));
  function render() {
    const y = Number(slider.value), record = byYear.get(y);
    display.textContent = y+'年';
    status.textContent = record ? date(record.date)+'時点' : y+'年：男女別データ未掲載';
    slider.setAttribute('aria-valuetext',y+'年'+(record ? '' : '、データ未掲載'));
    graph.replaceChildren();
    tableSlot.replaceChildren();
    equivalent.hidden = !record;
    if (!record) return;
    const header = node('div','detail-age-row detail-age-legend');
    header.append(node('span','male','男性'),node('span','','年齢階級'),node('span','female','女性'));
    graph.append(header);
    const groups = [...record.groups].sort((a,b)=>(b.min ?? -1)-(a.min ?? -1));
    for (const g of groups) {
      const row = node('div','detail-age-row');
      row.append(ageSide(g.male,max,'male'),node('span','detail-age-band',g.label),ageSide(g.female,max,'female'));
      graph.append(row);
    }
    const axis = node('div','detail-age-row detail-age-axis'), left = node('span'), right = node('span');
    left.append(node('i','',fmt(max)),node('i','','0'));
    right.append(node('i','','0'),node('i','',fmt(max)));
    axis.append(left,node('span','','人数'),right);
    graph.append(axis);
    tableSlot.append(ageTable(groups));
  }
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let timer;
  function stop() {
    clearInterval(timer); timer = undefined;
    play.textContent = '再生'; status.setAttribute('aria-live','polite');
  }
  function updateMotion() {
    if (motion.matches) stop();
    play.disabled = motion.matches || years.length < 2;
    play.title = motion.matches ? '端末の動きを減らす設定が有効です' : years.length < 2 ? '再生できる年が1年のみです' : '公開済みの年を順に表示';
  }
  play.addEventListener('click',()=>{
    if (timer) return stop();
    if (Number(slider.value) >= years.at(-1)) slider.value = years[0];
    status.setAttribute('aria-live','off');
    play.textContent = '停止';
    render();
    timer = setInterval(()=>{
      const next = years.find(y=>y>Number(slider.value));
      if (next === undefined) return stop();
      slider.value = next; render();
      if (next === years.at(-1)) stop();
    },850);
  });
  slider.addEventListener('input',()=>{stop(); render();});
  motion.addEventListener('change',updateMotion);
  updateMotion(); render();
  return () => { stop(); motion.removeEventListener('change',updateMotion); };
}

export function districtRanking(rows,metric) {
  const ranked = [], omitted = [];
  for (const row of rows) {
    const values = metric === 'households' ? row.households : row.population ?? row.values;
    if (row.comparable === false || !valid(values?.[0]) || !valid(values?.[1])) {
      omitted.push(row.name); continue;
    }
    ranked.push({name:row.name,before:values[0],after:values[1],change:values[1]-values[0]});
  }
  const tie = (a,b)=>a.name.localeCompare(b.name,'ja');
  return {gains:ranked.filter(r=>r.change>0).sort((a,b)=>b.change-a.change || tie(a,b)).slice(0,10),
    losses:ranked.filter(r=>r.change<0).sort((a,b)=>a.change-b.change || tie(a,b)).slice(0,10),
    omitted,compared:ranked.length,unchanged:ranked.filter(r=>r.change===0).length};
}
function rankingList(rows,dir,max,unit) {
  const section = node('section','detail-ranking '+dir);
  section.append(node('h3','',dir==='gain' ? '公表値の差がプラス｜上位10地区' : '公表値の差がマイナス｜上位10地区'));
  if (!rows.length) { section.append(note('該当する地区はありません。')); return section; }
  const list = node('ol','detail-ranking-list');
  rows.forEach(r=>{
    const item = node('li'), title = node('div','detail-rank-label');
    title.append(node('strong','',r.name),node('b','detail-rank-change',(r.change>0?'+':'−')+fmt(Math.abs(r.change))+unit));
    const track = node('div','detail-rank-track');
    track.setAttribute('aria-hidden','true');
    track.append(bar('detail-rank-bar',100*Math.abs(r.change)/max));
    item.append(title,track,node('span','detail-rank-points',fmt(r.before)+unit+' → '+fmt(r.after)+unit));
    list.append(item);
  });
  section.append(list);
  return section;
}
function excludedList(label,items) {
  const detail = disclose(label+'（'+items.length+'）'), list = node('ul','detail-excluded');
  items.forEach(s=>list.append(node('li','',s)));
  detail.append(list);
  return detail;
}
export function mountDistricts(container,districts) {
  container.replaceChildren();
  const {rows=[],dates=[],excluded=[],notes=[]} = districts;
  const result = node('div');
  if (dates.length === 2) container.append(node('p','detail-status',date(dates[0])+' → '+date(dates[1])));
  const warning = node('aside','detail-method');
  warning.append(node('strong','','集計方法が異なるため、順位は参考値です'),note('2026年側の集計方法が変わっています。両時点に同じコード・地区名で掲載され、秘匿や合算の対象外の地区だけを比較します。公表値の差には集計方法の影響が含まれ、実際の人口や世帯数の増減を示すものではありません。'));
  container.append(warning);
  if (districtRanking(rows,'households').compared) {
    const picker = node('fieldset','detail-metric');
    picker.append(node('legend','','比較する指標'));
    for (const [id,name] of [['population','人口'],['households','世帯数']]) {
      const label = node('label','detail-button'), input = node('input');
      Object.assign(input,{type:'radio',name:'district-metric',value:id,checked:id==='population'});
      label.append(input,node('span','',name));
      picker.append(label);
      input.addEventListener('change',()=>{if(input.checked) render(id);});
    }
    container.append(picker);
  }
  container.append(result,...notes.map(note));
  if (excluded.length) container.append(excludedList('あらかじめ比較から外した地区',excluded.map(x=>typeof x==='string' ? x : x.name+(x.reason ? '：'+x.reason : ''))));
  function render(metric) {
    const {gains,losses,omitted,compared,unchanged} = districtRanking(rows,metric);
    result.replaceChildren();
    if (compared) {
      result.append(note('比較可能 '+fmt(compared)+'地区（公表値の差が0：'+fmt(unchanged)+'地区）'));
      const grid = node('div','detail-ranking-grid'), max = Math.max(1,...[...gains,...losses].map(r=>Math.abs(r.change)));
      const unit = metric==='households' ? '世帯' : '人';
      grid.append(rankingList(gains,'gain',max,unit),rankingList(losses,'loss',max,unit));
      result.append(grid);
    } else result.append(note('定義が一致し、両時点の数値を確認できる地区がないため、順位は表示しません。'));
    if (omitted.length) {
      result.append(note('秘匿・欠測・定義変更の値は0と見なさず、順位から除外しています。'));
      result.append(excludedList('この指標で比較できない地区',omitted));
    }
  }
  render('population');
}

let cleanup;
export function mountDetails(data) {
  cleanup?.();
  const pyramid = document.getElementById('pyramid-content'), district = document.getElementById('district-content');
  cleanup = pyramid ? mountPyramid(pyramid,data.ages ?? []) : undefined;
  if (district) mountDistricts(district,data.districts ?? {});
}
