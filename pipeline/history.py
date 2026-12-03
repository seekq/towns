"""Population-only snapshots for earlier censuses, from CSO table E2016 (2016 town definitions)."""
from pathlib import Path
import json
from build import ROOT, number, read_csv, verify_manifest

# E2016 publishes 2011 and 2016 figures for the towns as defined in 2016. Its statistic codes and
# labels disagree with TLIST (E2016C01 is "2011 - Population"), so rows are chosen by label text.
YEARS = (2016, 2011)
AGGREGATES = {'195600': 'Aggregate of all towns, not a town; not the national population.'}
CHANGE = {'Actual change since previous census': 'change', 'Percentage change since previous census': 'changePct'}

def decimal(cell):
 """Signed published value (changes may be negative); blanks and CSO markers stay null."""
 if cell is None or cell.strip() in ('', '..', ':', '-', '*', '...'): return None
 try: return int(cell)
 except ValueError:
  try: return float(cell)
  except ValueError as exc: raise ValueError(f'Unexpected value {cell!r}') from exc

def ranks(towns):
 populations = sorted((t['population'] for t in towns), reverse=True)
 first = {}
 for i, p in enumerate(populations): first.setdefault(p, i + 1)
 for t in towns: t['rank'] = first[t['population']]

def build_year(year, rows, state, sources, new_towns=frozenset()):
 wanted = {f'{year} - Population': 'population', f'{year} - Males': 'males', f'{year} - Females': 'females'}
 if year == 2016: wanted.update(CHANGE)  # change columns describe 2011 -> 2016
 found = {}
 for r in rows:
  key = wanted.get(r['Statistic Label'])
  if key is None: continue
  ident = r['C02799V03469']; entry = found.setdefault(ident, {'label': r['Alphabetical List of Towns']})
  if key in entry: raise ValueError(f'Duplicate {key} for {ident} in {year}')
  entry[key] = (decimal if key in CHANGE.values() else number)(r['VALUE'])
 if not found: raise ValueError(f'No E2016 rows for {year}; labels may have changed')
 towns = []; exclusions = []
 for ident, entry in found.items():
  missing = set(wanted.values()) - set(entry)
  if missing: raise ValueError(f'Missing {sorted(missing)} for {ident} in {year}')
  label = entry['label']
  if ident in AGGREGATES:
   exclusions.append(dict(year=year, id=ident, label=label, reason=AGGREGATES[ident])); continue
  split = label.rsplit(', ', 1)
  if len(split) != 2: raise ValueError(f'Cannot extract county label: {label}')
  name, county = split; pop = entry['population']
  if pop is None or (pop == 0 and year == 2011):
   if year == 2016: raise ValueError(f'Missing population: {label} {year}')
   # Towns first defined in 2016 have no 2011 town: CSO leaves the figure blank (often a legal town and
   # its environs merged in 2016) or records 0 (a new census town in 2016).
   reason = 'No 2011 population published for this 2016 town definition.' if pop is None else 'Not a census town in 2011; CSO records 0 for this 2016 town.'
   exclusions.append(dict(year=year, id=ident, label=label, reason=reason)); continue
  if entry['males'] is not None and entry['females'] is not None and entry['males'] + entry['females'] != pop:
   raise ValueError(f'Males + females differ from population: {label} {year}')
  town = dict(id=ident, name=name, county=county, label=label, population=pop,
              males=entry['males'], females=entry['females'], pctOfState=pop / state * 100)
  if year == 2016:
   # CSO publishes change from a 0 or blank 2011 base (with 0% change); there was no 2011 town to compare.
   comparable = ident not in new_towns
   town.update(change=entry['change'] if comparable else None, changePct=entry['changePct'] if comparable else None)
  towns.append(town)
 ranks(towns)
 towns.sort(key=lambda t: t['id'])
 return dict(censusYear=year, kind='population', statePopulation=state,
             downloadDate=max(s['downloaded'] for s in sources), sources=sources, towns=towns), exclusions

def build_history():
 manifest = verify_manifest()
 sources = [e for e in manifest if e['file'] in ('e2016.csv', 'fy001.csv')]
 if len(sources) != 2: raise ValueError('e2016.csv missing from manifest; run pipeline/fetch.py')
 rows = read_csv('e2016.csv')
 national = read_csv('fy001.csv')
 years = [dict(year=2022, file='towns.json', kind='full')]
 all_exclusions = []
 new_towns = frozenset(r['C02799V03469'] for r in rows if r['Statistic Label'] == '2011 - Population' and number(r['VALUE']) in (None, 0))
 for year in YEARS:
  match = [r for r in national if r['STATISTIC'] == 'FY001C01' and r['CensusYear'] == str(year) and r['County'] == 'State' and r['Sex'] == 'Both sexes']
  if len(match) != 1: raise ValueError(f'Expected exactly one national population for {year}')
  state = number(match[0]['VALUE'])
  out, exclusions = build_year(year, [r for r in rows if r['CensusYear'] == '2016'], state, sources, new_towns)
  all_exclusions += exclusions
  name = f'towns-{year}.json'
  (ROOT / 'web/data' / name).write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '\n')
  years.append(dict(year=year, file=name, kind='population'))
  print(f'Built {len(out["towns"])} towns for {year}; State population {state:,}')
 (ROOT / 'data/exclusions_history.json').write_text(json.dumps(all_exclusions, ensure_ascii=False, indent=2) + '\n')
 (ROOT / 'web/data/years.json').write_text(json.dumps(years, indent=2) + '\n')
 return years

if __name__ == '__main__': build_history()
