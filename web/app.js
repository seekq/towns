export const compareTowns=(a,b)=>a.label.localeCompare(b.label,'en-IE',{sensitivity:'base'});
const format=new Intl.NumberFormat('en-IE');
const signed=new Intl.NumberFormat('en-IE',{signDisplay:'exceptZero'});
const select=document.querySelector('#town-select'), search=document.querySelector('#town-search'), article=document.querySelector('#snapshot'), yearSelect=document.querySelector('#year-select');
const DEFAULT_YEAR=2022, cache=new Map();
const SOURCES={
 full:[['https://www.cso.ie/en/census/census2022/census2022smallareapopulationstatistics/','CSO SAPS 2022 & glossary'],['https://data.cso.ie/table/F1015','F1015: towns & population'],['https://data.cso.ie/table/FY001','FY001: national population']],
 population:[['https://data.cso.ie/table/E2016','E2016: towns by population, 2011 and 2016'],['https://data.cso.ie/table/FY001','FY001: national population']],
};
let years,year,data,towns,current,loading=0;
function element(tag,text,className){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(className)e.className=className;return e;}
const countyKey=c=>c.replace(/^Co\.? /,'').toLocaleLowerCase('en-IE');
const defaultTown=()=>(towns.find(t=>t.name==='Ballycotton')||towns[0]).id;
function options(){
 const query=search.value.trim().toLocaleLowerCase('en-IE');
 const filtered=towns.filter(t=>t.label.toLocaleLowerCase('en-IE').includes(query));
 const choices=filtered.map(t=>{const o=element('option',t.label);o.value=t.id;return o;});
 // If the search hides the town on screen and several towns match, show a placeholder rather than silently
 // displaying the first match: otherwise picking that match is not a change and the page keeps the old town.
 // A single match is opened straight away.
 const showsCurrent=filtered.some(t=>t.id===current), only=filtered.length===1&&!showsCurrent?filtered[0].id:null;
 if(!showsCurrent&&!only&&filtered.length){const hint=element('option','Select a town…');hint.value='';hint.disabled=true;choices.unshift(hint);}
 select.replaceChildren(...choices);
 select.value=showsCurrent?current:(only||'');
 if(only)render(only);
 select.disabled=filtered.length===0;
 const n=filtered.length;
 document.querySelector('#results').textContent=`${format.format(n)} ${n===1?'town':'towns'}${query?(n===1?' matches your search':' match your search'):''}`;
}
function updateUrl(){const url=new URL(location.href);url.searchParams.set('year',year);url.searchParams.set('town',current);history.replaceState({},'',url);}
function hero(town){
 const header=element('header',undefined,'hero'), place=element('div');
 place.append(element('span','A SNAPSHOT OF','eyebrow'),element('h2',town.name),element('p',town.county,'county'));
 const population=element('div',undefined,'population');
 population.append(element('span',year===DEFAULT_YEAR?'PEOPLE WHO CALL IT HOME':`PEOPLE WHO CALLED IT HOME IN ${year}`,'eyebrow'),element('p',format.format(town.population),'big'),element('p',`Ranked #${town.rank} of ${format.format(towns.length)} towns by population`,'rank'),element('p',`${town.pctOfState.toFixed(2)}% of Ireland’s population`,'state-percent'));
 header.append(place,population);return header;
}
function sectionShell(name,i){
 const section=element('section',undefined,'section');section.setAttribute('aria-labelledby',`section-${i}`);
 const heading=element('div',undefined,'section-heading'), h=element('h3',name);h.id=`section-${i}`;
 heading.append(element('span',String(i+1).padStart(2,'0'),'number'),h);section.append(heading);return section;
}
function card(key,label,value,percentText,pct,note){
 const available=value!==null&&value!==undefined;
 const c=element('div',undefined,`stat${available?'':' unavailable'}`);c.dataset.field=key;
 c.append(element('h4',label),element('p',available?value:'n/a','value'));
 const percent=element('p',undefined,'percent');
 if(available&&percentText){
  percent.append(element('strong',percentText[0]),document.createTextNode(percentText[1]));c.append(percent);
  if(pct!==undefined){const bar=element('div',undefined,'bar');bar.setAttribute('aria-hidden','true');const fill=element('span');fill.style.width=`${pct}%`;bar.append(fill);c.append(bar);}
 } else if(!available){percent.textContent='n/a';c.append(percent,element('p',note||'Exact measure unavailable in the source.','note'));}
 return c;
}
function renderFull(town){
 article.append(hero(town),element('p','Census 2022 · CSO built-up area · Percentages shown against the stated category base.','snapshot-note'));
 const sections=[...new Set(data.fields.map(f=>f.section))];
 sections.forEach((name,i)=>{
  const section=sectionShell(name,i), grid=element('div',undefined,'stats');
  data.fields.filter(f=>f.section===name).forEach(f=>{
   const s=town.stats[f.key],available=s.value!==null&&s.denominator!==null&&s.pct!==null;
   grid.append(available?card(f.key,f.label,format.format(s.value),[`${s.pct.toFixed(1)}%`,` of ${f.category}`],s.pct):card(f.key,f.label,null,null,undefined,f.note));
  });section.append(grid);article.append(section);
 });
}
function renderPopulation(town){
 article.append(hero(town),element('p',`Census ${year} · CSO towns as defined in 2016 (table E2016) · Detail for ${year} is limited to population; figures are not directly comparable with 2022 town boundaries.`,'snapshot-note'));
 const section=sectionShell('Population',0), grid=element('div',undefined,'stats');
 for(const [key,label] of [['males','Males'],['females','Females']]){
  const v=town[key],pct=v===null?null:v/town.population*100;
  grid.append(v===null?card(key,label,null,null,undefined,'Not published for this town.'):card(key,label,format.format(v),[`${pct.toFixed(1)}%`,' of total population'],pct));
 }
 if(year===2016){
  if(town.change===null){const c=card('change','Change since 2011','New in 2016');c.append(element('p','First counted as a town in 2016, so there is no 2011 figure to compare.','note'));grid.append(c);}
  else grid.append(card('change','Change since 2011',signed.format(town.change),[`${signed.format(town.changePct)}%`,' on the 2011 population']));
 }
 section.append(grid);article.append(section);
}
function render(id,push=true){
 const town=towns.find(t=>t.id===id);if(!town)return;
 current=id;article.replaceChildren();article.setAttribute('aria-busy','false');
 (data.kind==='population'?renderPopulation:renderFull)(town);
 document.title=`${town.name} · Census ${year} · Irish Towns Census Explorer`;
 if(push)updateUrl();
}
function describeYear(){
 const kind=data.kind==='population'?'population':'full';
 document.querySelector('#edition-year').textContent=`OFFICIAL CENSUS ${year}`;
 document.querySelector('#intro-text').textContent=kind==='full'?'An intimate portrait of Irish life, drawn from official CSO Census 2022 data.':`Population for every town in official CSO Census ${year} data, using the towns as the CSO defined them in 2016.`;
 document.querySelector('#town-count').textContent=`${format.format(towns.length)} PLACES. ONE IRELAND.`;
 document.querySelector('#download-date').textContent=`Data downloaded: ${data.downloadDate.slice(0,10)} · Census ${year} · ${format.format(towns.length)} towns · National population source: FY001.`;
 const sources=document.querySelector('#sources');sources.replaceChildren(document.createTextNode('Source: '));
 SOURCES[kind].forEach(([href,text],i)=>{if(i)sources.append(document.createTextNode(' · '));const a=element('a',text);a.href=href;sources.append(a);});
}
async function loadYear(y){
 const entry=years.find(e=>e.year===y);
 if(!cache.has(y)){
  const response=await fetch(new URL(`data/${entry.file}`,import.meta.url));if(!response.ok)throw Error(`Data request failed (${response.status})`);
  cache.set(y,await response.json());
 }
 return cache.get(y);
}
async function showYear(y,townId,push=true){
 const token=++loading, next=await loadYear(y);
 if(token!==loading)return;
 const previous=towns?.find(t=>t.id===current);
 year=y;data=next;towns=[...data.towns].sort(compareTowns);yearSelect.value=String(y);
 let id=towns.some(t=>t.id===townId)?townId:null;
 if(!id&&previous){const match=towns.find(t=>t.name===previous.name&&countyKey(t.county)===countyKey(previous.county));if(match)id=match.id;}
 current=id||defaultTown();
 describeYear();options();select.value=current;render(current,push);
}
function fail(error){const notice=document.querySelector('#error');notice.hidden=false;notice.textContent=`Unable to load official census data. ${error.message}. Please reload or try again later.`;article.replaceChildren();article.setAttribute('aria-busy','false');}
function requested(){
 const params=new URLSearchParams(location.search), y=Number(params.get('year'));
 return {year:years.some(e=>e.year===y)?y:DEFAULT_YEAR,town:params.get('town')};
}
select.addEventListener('change',()=>render(select.value));
search.addEventListener('input',options);
search.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key==='ArrowDown')&&!select.disabled){e.preventDefault();const id=select.value||[...select.options].find(o=>o.value)?.value;select.value=id;render(id);select.focus();}});
yearSelect.addEventListener('change',()=>{search.value='';showYear(Number(yearSelect.value)).catch(fail);});
window.addEventListener('popstate',()=>{if(!years)return;const r=requested();if(r.year!==year||towns.some(t=>t.id===r.town)){search.value='';showYear(r.year,r.town,false).catch(fail);}});
function setupTheme(){
 const toggle=document.querySelector('#theme-toggle'), root=document.documentElement, system=matchMedia('(prefers-color-scheme: dark)');
 const apply=theme=>{root.dataset.theme=theme;toggle.setAttribute('aria-checked',String(theme==='dark'));};
 let chosen=false;
 // Storage can be blocked (private browsing, strict settings); the switch still works for the current page.
 try{chosen=['dark','light'].includes(localStorage.getItem('theme'));}catch{}
 apply(root.dataset.theme);
 toggle.addEventListener('click',()=>{const theme=root.dataset.theme==='dark'?'light':'dark';chosen=true;apply(theme);try{localStorage.setItem('theme',theme);}catch{}});
 system.addEventListener('change',e=>{if(!chosen)apply(e.matches?'dark':'light');});
}
async function init(){
 try{
  const response=await fetch(new URL('data/years.json',import.meta.url));if(!response.ok)throw Error(`Data request failed (${response.status})`);
  years=await response.json();
  yearSelect.replaceChildren(...years.map(e=>{const o=element('option',`Census ${e.year}${e.kind==='population'?' · population only':''}`);o.value=String(e.year);return o;}));
  yearSelect.disabled=false;
  const r=requested();
  await showYear(r.year,r.town);
 }catch(error){fail(error);}
}
setupTheme();
init();
