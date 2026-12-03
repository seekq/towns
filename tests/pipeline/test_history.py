import csv, json, sys
from pathlib import Path
import pytest
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'pipeline'))
from history import build_history, decimal

@pytest.fixture(scope='module')
def years(): return build_history()

def load(year): return json.loads((ROOT/'web/data'/f'towns-{year}.json').read_text())

def source(year):
 rows=csv.DictReader(open(ROOT/'data/raw/e2016.csv',encoding='utf-8-sig'))
 return {r['C02799V03469']:r['VALUE'] for r in rows if r['Statistic Label']==f'{year} - Population'}

def national(year):
 rows=csv.DictReader(open(ROOT/'data/raw/fy001.csv',encoding='utf-8-sig'))
 return [int(r['VALUE']) for r in rows if r['STATISTIC']=='FY001C01' and r['CensusYear']==str(year) and r['County']=='State' and r['Sex']=='Both sexes']

def test_years_manifest(years):
 assert [y['year'] for y in years]==[2022,2016,2011]
 assert years[0]=={'year':2022,'file':'towns.json','kind':'full'}
 assert json.loads((ROOT/'web/data/years.json').read_text())==years
 for y in years: assert (ROOT/'web/data'/y['file']).exists()

@pytest.mark.parametrize('year',[2016,2011])
def test_complete_and_exact_population(years,year):
 data=load(year); published=source(year)
 excluded={x['id'] for x in json.loads((ROOT/'data/exclusions_history.json').read_text()) if x['year']==year}
 towns={t['id']:t['population'] for t in data['towns']}
 assert set(published)==set(towns)|excluded and not set(towns)&excluded
 assert all(towns[i]==int(published[i]) for i in towns)
 assert '195600' in excluded, 'Towns-of-all-sizes aggregate must be excluded'
 assert all(published[i].strip() in ('','0') for i in excluded-{'195600'}), 'only towns without a 2011 town are excluded'

@pytest.mark.parametrize('year',[2016,2011])
def test_state_ranks_and_sex(years,year):
 data=load(year); towns=data['towns']
 assert data['kind']=='population' and data['censusYear']==year
 assert national(year)==[data['statePopulation']]
 assert len({t['id'] for t in towns})==len(towns)
 for t in towns:
  assert t['population']>0
  assert t['rank']==1+sum(o['population']>t['population'] for o in towns)
  assert t['pctOfState']==pytest.approx(t['population']/data['statePopulation']*100)
  if t['males'] is not None and t['females'] is not None: assert t['males']+t['females']==t['population']
  assert ', '.join([t['name'],t['county']])==t['label']

def test_change_only_for_2016(years):
 assert all('change' in t and 'changePct' in t for t in load(2016)['towns'])
 assert not any('change' in t for t in load(2011)['towns'])
 by2011={t['id']:t['population'] for t in load(2011)['towns']}
 for t in load(2016)['towns']:
  if t['id'] in by2011: assert t['change']==t['population']-by2011[t['id']]
  else: assert t['change'] is None and t['changePct'] is None, 'no change without a 2011 town'

def test_decimal_parsing():
 assert decimal('-3')==-3 and decimal('1.5')==1.5 and decimal('')is None and decimal('..') is None
 with pytest.raises(ValueError): decimal('abc')

def test_reproducible(years):
 before={y['file']:(ROOT/'web/data'/y['file']).read_bytes() for y in years}
 build_history()
 assert before=={y['file']:(ROOT/'web/data'/y['file']).read_bytes() for y in years}
