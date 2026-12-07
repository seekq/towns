# Irish Towns Census Explorer — version 2

A static, responsive census snapshot of Irish towns, built only from official Central Statistics Office (CSO) downloads. Choose a census year, search by town or county, and select a town. **Census 2022** (867 towns) shows the full snapshot: population, age, people, work, families, homes and services. **Census 2016** (873 towns) and **Census 2011** (767 towns) show population, males, females, rank and share of the State, plus change since 2011 for 2016. Deep links use `?year=<year>&town=<id>`; links without `year` open Census 2022, so older `?town=<CSO GUID>` links keep working.

**Live at https://seekq.github.io/towns/** (GitHub Pages). Every push to `main` rebuilds the data, runs the full pipeline and browser test suite, and deploys only if everything passes; see [Actions](https://github.com/seekq/towns/actions/workflows/pages.yml) and [TEST_REPORT.md](TEST_REPORT.md).

**Using it:** pick a census year, then type a town or county in the search box. A search that leaves a single town opens it straight away; with several matches, choose one from the dropdown (Enter opens the first). Every view has a shareable link.

Detailed fields are **Census 2022 only**; earlier years are population-only (see [Earlier census years](#earlier-census-years)). Version 2 replaces the web experience with a static app that requires no server, CSO API proxy or key. The Python CLI remains available; see [version 1 CLI documentation](docs/VERSION_1.md). The previous ChatGPT-hosted Worker and its identity are retained for history; committing this static app does not update that older URL.

## Install, rebuild and run

Requires Python **3.11+**, Node.js **22+**, and npm. macOS ships only an older `python3` and no `python` command; install a newer Python (for example `brew install python@3.12`) and use a virtual environment, which also provides `python` for the npm scripts:

```sh
git clone https://github.com/seekq/towns.git
cd towns
npm ci
python3.12 -m venv .venv && source .venv/bin/activate
python -m pip install pytest

# One command: re-download all official inputs and rebuild towns.json + sanity log
npm run rebuild:data

# Rebuild using committed raw inputs; no CSO network dependency
python pipeline/build.py

# Package static folder with index.html at its root
npm run build
python -m http.server 8080 --directory web/dist
```

Open http://localhost:8080. For an iPhone, open the deployed URL in Safari and use **Share → Add to Home Screen**. This is a static web app, not an App Store application. No personal information is collected. Internet access is needed to load it; no service worker or offline guarantee is supplied.

A download error stops the refresh with the failing URL. Files are all downloaded before replacing inputs; no sample or synthetic fallback exists. Each rebuild verifies SHA-256 checksums and the current glossary descriptions. If official definitions change, review the field map rather than bypassing the error.

## Sources and geography

- [SAPS Census 2022 source page](https://www.cso.ie/en/census/census2022/census2022smallareapopulationstatistics/): towns/built-up-area CSV and the revised XLSX glossary.
- [F1015](https://data.cso.ie/table/F1015): authoritative names, county labels and population, selected for Census 2022 and both sexes.
- [FY001](https://data.cso.ie/table/FY001): national population for each census year, State, both sexes.
- [E2016](https://data.cso.ie/table/E2016): town populations, males and females for 2011 and 2016, and change between them, all for towns as defined in 2016.
- [Download URLs, dates and checksums](data/raw/SOURCES.md), with machine-readable manifest in `data/raw/sources.json`.

The town-file aggregate labelled “State”/“Ireland” (`IE0`) is the **built-up-area population aggregate**, not the national population. It is excluded as a non-town in [exclusions.json](data/exclusions.json). The national denominator is read from FY001. Never sum towns to infer the population of Ireland.

Join SAPS `GUID` to F1015 `C04160V04929`, never names. All 867 town GUIDs match; `data/unmatched.json` records any failures and the build stops if there are any. The SAPS CSV is Windows-1252; the pipeline decodes it explicitly and writes UTF-8 output. Names are retained exactly from F1015, including accents and capitalization. Multi-county labels are retained. Towns share competition ranks when populations tie (1, 2, 2, 4).

## Earlier census years

`pipeline/history.py` builds `web/data/towns-2016.json` and `towns-2011.json` from E2016, and `web/data/years.json` lists every year with its file. It runs as part of `python pipeline/build.py`.

- E2016's statistic codes disagree with their labels (`E2016C01` is labelled “2011 - Population”), so rows are selected by the labelled year and the build stops if any town lacks one.
- Town codes differ from 2022 and town definitions change between censuses, so years are never joined to each other. When you switch year, the app keeps the same town if one with the same name and county exists in that year; this is only for navigation.
- The “Towns of all sizes” aggregate (`195600`) is excluded as a non-town.
- **2011** leaves out 106 towns that the CSO first defined in 2016: 80 have no published 2011 figure (often a legal town and its environs merged in 2016) and 26 are recorded as 0 (not census towns in 2011). Each is listed with its reason in [exclusions_history.json](data/exclusions_history.json). For the same towns, the 2016 “change since 2011” box shows “New in 2016” rather than CSO's placeholder 0%.
- **2006 is not offered.** The only town table for 2006 (CD121) splits many towns into “Legal Town” and “Environs” (or “City” and “Suburbs”) parts with no whole-town figure, and listing or adding parts would break the rules above.

## Field map and definitions

Every requested field has an entry in [field_map.json](data/field_map.json), including source columns, exact glossary descriptions, denominator column/description and interpretation notes. [Readable mapping table](data/FIELD_MAP_REVIEW.md).

| Section | Source / denominator |
| --- | --- |
| Population and age | T1_1 / total population |
| Marital status | T1_2 / published all-age marital-status total |
| Irish language | T3_1 / population aged 3+ |
| Citizenship | T2_1 citizenship categories / citizenship total |
| Religion | T2_4 / religion total |
| General health | T12_3 / general health total |
| Carers and disability | T12_2 and T12_1 counts / total population |
| Economic status | T8_1 / persons aged 15+ |
| Remote work | T11_1 work-at/from-home / work commuting base |
| Families | T4_3 one-parent totals / T4_1 total families |
| Household types (married, cohabiting, single-person) | T5_1 / private household total |
| Smoking | T12_4 persons who smoke / total persons |
| Housing | T6 tables / each table’s own household or dwelling total |
| Internet and cars | T15 / each question’s household total |

Approved semantic adjustments: smoking shows SAPS “Persons who smoke” (daily and occasional smokers combined, as no daily-only category is published; the *Irish Examiner*’s “Daily smokers” figure for Ballycotton is this same count, 59), marital status is all ages, “Irish” means citizenship (not native-born), unemployed includes first-job seekers plus short- and long-term unemployed, carers/disability use total population, and “No smoke alarms” uses the CSO label. Group/private water sums group schemes with public source, group schemes with private source, and other private sources. The terminal `GE5BRH` bedroom band is displayed as 5+; the glossary abbreviates its description to “5 bedrooms.”

Explicit sums use source categories only: ages 0–4 and 75+, non-Irish citizenship categories, one-parent mothers/fathers, unemployment categories, group/private water, and three-plus cars. Rental types are shown separately. No field is calculated by subtraction. “Other religion” uses the CSO aggregate directly. Civil partnerships are included in the CSO married category and cannot be separated.

### Related measures instead of n/a

Where the exact requested measure is not published, the box is retitled and shows the closest related CSO measure; “n/a” is a last resort.

| Box | Related measure shown | Why |
| --- | --- | --- |
| Married-couple households (no children) | SAPS T5_1 married couple households / total private households | Family tables do not separate married and cohabiting couples; household type does, counted in households rather than families. |
| Married couple with children (households) | SAPS T5_1 married couple with children households | Same. |
| Cohabiting-couple households (no children) | SAPS T5_1 cohabiting couple households | Same. |
| Smokers (daily and occasional) | SAPS T12_4 persons who smoke | No daily-only category is published. |
| Census 2016 “Change since 2011” for towns first defined in 2016 | “New in 2016” | There is no 2011 town to compare. |

For Ballycotton these household counts (51, 54, 10) match the *Irish Examiner*’s figures exactly.

Blank/suppressed source cells stay null, including any aggregate whose component is null. Zero remains zero. Percentages require a known count and a positive denominator. Only then, as a last resort, does a box display n/a.

## Tests

```sh
python -m pytest tests/pipeline -q
python pipeline/sanity.py
npm run build
npx playwright install --with-deps chromium webkit
npm run test:e2e
```

Pipeline tests cover population parity, town coverage/exclusions, unique IDs, rank ties, nonnegative data, percentage arithmetic, complete category partitions, mapping coverage, null parsing, glossary consistency and deterministic rebuilds. Source partition results are in `data/category_checks.json`; no discrepancy tolerance is silently applied.

Playwright runs Chromium and WebKit at desktop and **360px mobile** widths. It checks all options and sorting, keyboard search, single-match and multi-match search behaviour, selection, deep links, the census year selector and year switching, every field and section (and that none shows n/a), header figures, the footer acknowledgement, link-preview tags, error handling, console errors, horizontal overflow and axe WCAG A/AA findings (scanned after the cards' fade-in finishes). Reports are saved under `playwright-report/` and `test-results/` (not checked in); CI uploads them as an artifact. See [test report](TEST_REPORT.md).

[Ballycotton sanity log](data/BALLYCOTTON_SANITY.md) compares every figure in the *Irish Examiner*’s “Snapshot of a village: Ballycotton” and marks differences over 10%. It never supplies application data or asserts newspaper parity. Differences may reflect definition, measure or boundary; their cause is not assumed. Notably, bedroom household counts differ from the newspaper.

## GitHub Pages

The committed workflow `.github/workflows/pages.yml` runs on each push to `main`: builds data from committed raw files, runs pytest, builds static output, runs all Playwright projects, and deploys **only after checks pass**. `web/dist` is the deployment artifact. On pull requests it runs the same checks without deploying, so changes are verified before merge.

Pages is enabled with **Source → GitHub Actions** (Repository Settings → Pages). The test job is pinned to `ubuntu-24.04` because Playwright 1.56 cannot install browsers on `ubuntu-latest` (Ubuntu 26.04); upgrading Playwright would allow unpinning it.

The CSO fetch runs **only** on manual workflow dispatch when **Refresh official inputs** is selected. The refreshed sources and manifest are uploaded with the verification artifact; they are not silently pushed back to `main`. Download and review them, or run `npm run rebuild:data` locally and commit the inputs/output, to make the refresh durable in Git. Push-triggered CI always uses the committed raw files.

After deployment, the workflow smoke-tests the published HTML and JSON. For a full browser smoke test against a deployed site:

```sh
TEST_BASE_URL=https://seekq.github.io/towns/ npm run test:e2e
```

### Link previews

`web/index.html` carries Open Graph tags so Facebook and other sites show a title, description and the 1200×630 preview image `web/og-image.png`. The image is drawn in the app's style by `web/scripts/og_image.py` (macOS fonts, Pillow) and committed, so CI needs neither. There is deliberately no `og:url` or canonical link: every town shares one page, and either tag would make shared town links resolve to the home page. After changing the tags or image, ask Facebook to re-read the page with the [Sharing Debugger](https://developers.facebook.com/tools/debug/) (**Scrape Again**).

### Manual free-hosting alternative

Run `npm run build`, then drag the **web/dist folder** (containing `index.html` at its root) onto https://app.netlify.com/drop. Upload the folder, not the repository or a lone HTML file. Netlify supplies the public URL; account and retention terms are set by Netlify.

### AWS (S3 + CloudFront)

`deploy/aws/deploy.sh` deploys the built site to a private S3 bucket served by CloudFront, using CloudFormation. An optional workflow, `.github/workflows/aws.yml`, then publishes each tested build automatically once the repository variable `AWS_ROLE_ARN` is set. See [deploy/aws/README.md](deploy/aws/README.md).

## Layout

- `pipeline/`: fetch, glossary parser, Census 2022 builder (`build.py`), 2016/2011 builder (`history.py`), newspaper sanity diagnostic.
- `data/raw/`: original downloads, source URLs/dates/checksums.
- `data/`: field map, exclusions, unmatched report, partitions and sanity log.
- `web/`: static HTML, CSS, JS, data, preview image and static builder; `web/scripts/og_image.py` draws the preview image. `worker/` is retained version 1 source.
- `tests/pipeline/`, `tests/e2e/`: pytest and Playwright tests.
- `.github/workflows/pages.yml`: gated build, verification and Pages deployment.
- `deploy/aws/`, `.github/workflows/aws.yml`: optional AWS (S3 + CloudFront) deployment.
- `LICENSE`: MIT licence for the code.
- `reference/` (gitignored, local only): reference material such as the newspaper photo; never committed or published.

## Attribution and licence

Source: **Central Statistics Office, Ireland, Census 2022 SAPS, F1015, FY001 and E2016**, downloaded on the date in the source manifest. CSO statistical information is licensed under **Creative Commons Attribution 4.0 (CC BY 4.0)**; see [CSO Copyright and Re-use Policy](https://www.cso.ie/en/aboutus/whoweare/copyrightpolicy/) and [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The app selects and sums identified published categories and computes percentages/ranks; it is not a CSO product or endorsement. Preserve this attribution when redistributing data. No newspaper artwork is reproduced.

## Acknowledgement

The app’s design was inspired by the *Irish Examiner*’s “Snapshot of a village: Ballycotton”, day one of its six-part series using previously unpublished CSO data to profile coastal communities (graphics by Irish Examiner Graphics, data supplied by the CSO). Its Ballycotton figures are used only as the sanity check above. Every figure in this app comes directly from CSO downloads; the *Irish Examiner* did not supply data to this app and does not endorse it.

## Code licence

The application code is released under the [MIT License](LICENSE): anyone may use, copy, modify and redistribute it, including commercially, provided the copyright and licence notice is kept. The licence covers the code only. CSO data in `data/raw/`, `data/` and `web/data/` remains under CC BY 4.0 and must be attributed to the CSO, as above.
