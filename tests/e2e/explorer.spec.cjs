const {test,expect}=require('@playwright/test');
const AxeBuilder=require('@axe-core/playwright').default;
const fs=require('node:fs'); const path=require('node:path');
const data=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../../web/data/towns.json'),'utf8'));
const bally=data.towns.find(t=>t.name==='Ballycotton');
async function ready(page){await expect(page.locator('#snapshot')).toHaveAttribute('aria-busy','false');await expect(page.locator('.hero')).toBeVisible();}
// Cards fade in; scan colours only once animations have finished, as a reader sees them.
const settled=page=>page.evaluate(()=>Promise.all(document.getAnimations().map(a=>a.finished)));

test('all towns, natural alphabetical ordering, searchable and keyboard operable',async({page})=>{
 await page.goto('./');await ready(page);
 const options=page.locator('#town-select option');await expect(options).toHaveCount(data.towns.length);
 const actual=await options.allTextContents();
 expect(actual).toEqual([...data.towns].sort((a,b)=>a.label.localeCompare(b.label,'en-IE',{sensitivity:'base'})).map(t=>t.label));
 await page.locator('#town-search').fill('Ballycotton');await expect(options).toHaveCount(1);
 await page.locator('#town-search').press('Enter');await expect(page.locator('#town-select')).toBeFocused();await expect(page.locator('.hero h2')).toHaveText('Ballycotton');
 await page.locator('#town-search').fill('zzzzzzz');await expect(page.locator('#town-select')).toBeDisabled();await expect(page.locator('#results')).toContainText('0 towns');
 await page.locator('#town-search').fill('');await expect(options).toHaveCount(data.towns.length);
});

test('every section and box, exact header, deep link and town selection',async({page})=>{
 await page.goto(`./?town=${bally.id}`);await ready(page);
 await expect(page.locator('#town-select')).toHaveValue(bally.id);
 const sections=[...new Set(data.fields.map(f=>f.section))];
 expect(await page.locator('.section h3').allTextContents()).toEqual(sections);
 await expect(page.locator('.stat')).toHaveCount(data.fields.length);
 for(const field of data.fields){
  const card=page.locator(`[data-field="${field.key}"]`),stat=bally.stats[field.key];
  await expect(card.locator('h4')).toHaveText(field.label);
  if(stat.value===null||stat.denominator===null||stat.pct===null){await expect(card.locator('.value')).toHaveText('n/a');await expect(card.locator('.percent')).toHaveText('n/a');}
  else {await expect(card.locator('.value')).toHaveText(new Intl.NumberFormat('en-IE').format(stat.value));await expect(card.locator('.percent')).toHaveText(`${stat.pct.toFixed(1)}% of ${field.category}`);}
 }
 await expect(page.locator('.rank')).toHaveText(`Ranked #${bally.rank} of ${data.towns.length.toLocaleString('en-IE')} towns by population`);
 await expect(page.locator('.state-percent')).toHaveText(`${bally.pctOfState.toFixed(2)}% of Ireland’s population`);
 const target=[...data.towns].sort((a,b)=>b.population-a.population)[0];
 await page.locator('#town-select').selectOption(target.id);await expect(page.locator('.hero h2')).toHaveText(target.name);
 expect(new URL(page.url()).searchParams.get('town')).toBe(target.id);
 await expect(page.locator('.stat')).toHaveCount(data.fields.length);
});

test('no browser errors, no horizontal scroll, and WCAG AA scan',async({page},testInfo)=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto(`./?town=${bally.id}`);await ready(page);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 await settled(page);
 const results=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
 expect(results.violations).toEqual([]);expect(errors).toEqual([]);
 await page.screenshot({path:`test-results/${testInfo.project.name}.png`,fullPage:true});
});

test('invalid town link recovers and data failure is explicit',async({page})=>{
 await page.goto('./?town=invalid');await ready(page);await expect(page.locator('#town-select')).toHaveValue(bally.id);
 await page.route('**/data/towns.json',route=>route.fulfill({status:503,body:'Unavailable'}));
 await page.reload();await expect(page.locator('#error')).toContainText('Unable to load official census data');await expect(page.locator('.stat')).toHaveCount(0);
});

const years=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../../web/data/years.json'),'utf8'));
const byYear=Object.fromEntries(years.filter(y=>y.kind==='population').map(y=>[y.year,JSON.parse(fs.readFileSync(path.resolve(__dirname,`../../web/data/${y.file}`),'utf8'))]));
const fmt=n=>new Intl.NumberFormat('en-IE').format(n);

test('year selector lists every census year and defaults to 2022',async({page})=>{
 await page.goto('./');await ready(page);
 await expect(page.locator('#year-select option')).toHaveCount(years.length);
 expect(await page.locator('#year-select option').evaluateAll(o=>o.map(x=>x.value))).toEqual(years.map(y=>String(y.year)));
 await expect(page.locator('#year-select')).toHaveValue('2022');
 await expect(page.locator('#edition-year')).toHaveText('OFFICIAL CENSUS 2022');
});

test('switching to 2016 keeps the town and shows population-only figures',async({page})=>{
 const town=byYear[2016].towns.find(t=>t.name==='Ballycotton');
 await page.goto(`./?town=${bally.id}`);await ready(page);
 await page.locator('#year-select').selectOption('2016');
 await expect(page.locator('#edition-year')).toHaveText('OFFICIAL CENSUS 2016');
 await expect(page.locator('#town-select')).toHaveValue(town.id);
 await expect(page.locator('#town-select option')).toHaveCount(byYear[2016].towns.length);
 await expect(page.locator('.hero h2')).toHaveText('Ballycotton');
 await expect(page.locator('.population .big')).toHaveText(fmt(town.population));
 await expect(page.locator('.rank')).toHaveText(`Ranked #${town.rank} of ${fmt(byYear[2016].towns.length)} towns by population`);
 await expect(page.locator('[data-field="males"] .value')).toHaveText(fmt(town.males));
 await expect(page.locator('[data-field="females"] .value')).toHaveText(fmt(town.females));
 await expect(page.locator('[data-field="change"] .value')).toHaveText(new Intl.NumberFormat('en-IE',{signDisplay:'exceptZero'}).format(town.change));
 const url=new URL(page.url());expect(url.searchParams.get('year')).toBe('2016');expect(url.searchParams.get('town')).toBe(town.id);
 await page.locator('#year-select').selectOption('2022');
 await expect(page.locator('#town-select')).toHaveValue(bally.id);await expect(page.locator('.stat')).toHaveCount(data.fields.length);
});

test('2011 deep link, search within a year, and invalid year fallback',async({page})=>{
 const towns=byYear[2011].towns, town=[...towns].sort((a,b)=>b.population-a.population)[0];
 await page.goto(`./?year=2011&town=${town.id}`);await ready(page);
 await expect(page.locator('#year-select')).toHaveValue('2011');
 await expect(page.locator('.hero h2')).toHaveText(town.name);
 await expect(page.locator('.rank')).toHaveText(`Ranked #1 of ${fmt(towns.length)} towns by population`);
 await expect(page.locator('[data-field="change"]')).toHaveCount(0);
 await page.locator('#town-search').fill('Ballycotton');await expect(page.locator('#town-select option[value]:not([value=""])')).toHaveCount(1);
 await page.goto(`./?year=1999&town=${bally.id}`);await ready(page);
 await expect(page.locator('#year-select')).toHaveValue('2022');await expect(page.locator('.hero h2')).toHaveText('Ballycotton');
});

test('2016 view has no browser errors, no horizontal scroll, and passes WCAG AA',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 const town=byYear[2016].towns.find(t=>t.change===null);
 await page.goto(`./?year=2016&town=${town.id}`);await ready(page);
 await expect(page.locator('[data-field="change"] .value')).toHaveText('New in 2016');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 await settled(page);
 const results=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
 expect(results.violations).toEqual([]);expect(errors).toEqual([]);
});

test('footer acknowledges the Irish Examiner design and disclaims endorsement',async({page})=>{
 await page.goto('./');await ready(page);
 const ack=page.locator('#acknowledgement');
 await expect(ack).toContainText('Irish Examiner');await expect(ack).toContainText('Snapshot of a village: Ballycotton');
 await expect(ack).toContainText('does not endorse it');
 await page.locator('#year-select').selectOption('2016');await expect(ack).toBeVisible();
});

test('no n/a boxes for any 2022 town field or the 2016 change box',async({page})=>{
 const nulls=data.towns.flatMap(t=>data.fields.filter(f=>{const s=t.stats[f.key];return s.value===null||s.denominator===null||s.pct===null;}).map(f=>`${t.label}: ${f.key}`));
 expect(nulls).toEqual([]);
 await page.goto(`./?town=${bally.id}`);await ready(page);
 await expect(page.locator('.stat .value',{hasText:/^n\/a$/})).toHaveCount(0);
 for(const [key,value] of [['marriedNoChildren',51],['marriedWithChildren',54],['cohabiting',10]])await expect(page.locator(`[data-field="${key}"] .value`)).toHaveText(String(value));
});

test('search opens a single match; several matches show a placeholder and every pick loads (regression)',async({page})=>{
 const roosky=data.towns.find(t=>t.name==='Roosky'), longford=data.towns.find(t=>t.name==='Longford');
 await page.goto(`./?town=${longford.id}`);await ready(page);
 await page.locator('#town-search').fill('Roosky');
 await expect(page.locator('.hero h2')).toHaveText('Roosky');await expect(page.locator('#town-select')).toHaveValue(roosky.id);
 await expect(page.locator('#results')).toHaveText('1 town matches your search');
 expect(new URL(page.url()).searchParams.get('town')).toBe(roosky.id);
 const inCounty=[...data.towns].filter(t=>t.label.toLowerCase().includes('co. longford')).sort((a,b)=>a.label.localeCompare(b.label,'en-IE',{sensitivity:'base'}));
 expect(inCounty.length).toBeGreaterThan(1);
 await page.locator('#town-search').fill('Co. Longford');
 await expect(page.locator('#town-select')).toHaveValue('');
 await expect(page.locator('#town-select option').first()).toHaveText('Select a town…');
 await expect(page.locator('.hero h2')).toHaveText('Roosky');
 await page.locator('#town-select').selectOption(inCounty[0].id);
 await expect(page.locator('.hero h2')).toHaveText(inCounty[0].name);
 await page.locator('#town-search').fill('Co. Longford');await page.locator('#town-search').press('Enter');
 await expect(page.locator('#town-select')).toHaveValue(inCounty[0].id);
});

test('link-preview tags point to a 1200x630 PNG that is served',async({page,request})=>{
 await page.goto('./');await ready(page);
 const meta=async p=>page.locator(`meta[property="${p}"]`).getAttribute('content');
 expect(await meta('og:title')).toBe('Irish Towns: a town, in numbers');
 expect(await meta('og:description')).toContain('CSO census data');
 const image=await meta('og:image');expect(image).toBe('https://seekq.github.io/towns/og-image.png');
 expect([await meta('og:image:width'),await meta('og:image:height')]).toEqual(['1200','630']);
 expect(await page.locator('meta[property="og:url"]').count()).toBe(0);
 const response=await request.get('./og-image.png');expect(response.status()).toBe(200);
 expect(response.headers()['content-type']).toContain('image/png');
 const png=await response.body();expect([png.readUInt32BE(16),png.readUInt32BE(20)]).toEqual([1200,630]);
});

test('dark mode switch works by click and keyboard, and is remembered',async({page})=>{
 await page.goto('./');await ready(page);
 const toggle=page.getByRole('switch',{name:'Dark mode'}), root=page.locator('html');
 await expect(toggle).not.toBeChecked();await expect(root).toHaveAttribute('data-theme','light');
 const background=()=>page.evaluate(()=>getComputedStyle(document.body).backgroundColor);
 const light=await background();
 await toggle.click();await expect(toggle).toBeChecked();expect(await background()).not.toBe(light);
 await page.reload();await ready(page);await expect(toggle).toBeChecked();await expect(root).toHaveAttribute('data-theme','dark');
 await toggle.focus();await page.keyboard.press('Space');await expect(toggle).not.toBeChecked();expect(await background()).toBe(light);
});

test('theme follows the device until the visitor chooses',async({page})=>{
 await page.emulateMedia({colorScheme:'dark'});await page.goto('./');await ready(page);
 const toggle=page.getByRole('switch',{name:'Dark mode'});
 await expect(toggle).toBeChecked();
 await page.emulateMedia({colorScheme:'light'});await expect(toggle).not.toBeChecked();
 await toggle.click();await page.emulateMedia({colorScheme:'dark'});await page.emulateMedia({colorScheme:'light'});
 await expect(toggle).toBeChecked();
});

test('dark mode passes WCAG AA in full, population-only and error views',async({page},testInfo)=>{
 await page.emulateMedia({colorScheme:'dark'});
 const scan=async()=>{await settled(page);expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()).violations).toEqual([]);};
 await page.goto(`./?town=${bally.id}`);await ready(page);await scan();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 await page.screenshot({path:`test-results/${testInfo.project.name}-dark.png`,fullPage:true});
 await page.locator('#year-select').selectOption('2016');await expect(page.locator('#edition-year')).toHaveText('OFFICIAL CENSUS 2016');await scan();
 await page.route('**/data/towns.json',route=>route.fulfill({status:503,body:'Unavailable'}));
 await page.goto('./');await expect(page.locator('#error')).toBeVisible();await scan();
});
