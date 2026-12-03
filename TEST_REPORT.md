# Verification report: census year selector

Date: 2026-12-03. This report distinguishes completed checks from pending verification. The [previous version 2 report](https://github.com/seekq/towns/blob/611176d/TEST_REPORT.md) covers the original 2022-only release.

## Completed locally (macOS, Python 3.12)

- **16/16 pytest tests passed**: the 8 existing tests and 8 new ones for 2016 and 2011. They cover E2016 population parity, exclusions, unique IDs, competition ranks, males + females = population, FY001 national population per year, change only where a 2011 town exists, `years.json`, and deterministic rebuilds.
- `npm run rebuild:data` downloaded all five official files, E2016 included. The four existing files matched their previous SHA-256 checksums exactly.
- **Census 2022:** 867 towns, unchanged apart from the download date. Zero unmatched towns and zero partition discrepancies.
- **Census 2016:** 873 towns. The "Towns of all sizes" aggregate (`195600`) is excluded.
- **Census 2011:** 767 towns. The 106 towns first defined in 2016 (80 blank, 26 recorded as 0) are excluded, each with its reason in `data/exclusions_history.json`.
- Static build completed.

## Local environment limitation

The Playwright browser download repeatedly stalled on the local network, so **browser tests were not run locally**. They were run in GitHub Actions instead, as below. Tests are never skipped to allow a deployment.

## GitHub Actions: all tests passed

[Pull request #1 workflow run](https://github.com/seekq/towns/actions/runs/47034966814):

- **16/16 pytest tests passed** in GitHub's Python 3.11 environment.
- **32/32 Playwright tests passed** in 34.5 seconds on Chromium desktop, Chromium mobile, WebKit desktop and WebKit mobile. These are the 4 existing tests and 4 new ones on each:
  - the year selector;
  - switching to 2016 while keeping the town;
  - a 2011 deep link, search within a year, and invalid-year fallback;
  - an axe WCAG A/AA scan, console check and overflow check on the 2016 view.
- **Two CI fixes were made along the way:**
  - `ubuntu-latest` is now Ubuntu 26.04, where Playwright 1.56.1 cannot install browsers, so the test job is pinned to `ubuntu-24.04`.
  - The axe scans now wait for the stat cards' 0.25 s fade-in to finish. One earlier WebKit mobile run had scanned mid-animation and measured half-transparent text. That reported a contrast failure for colours that do not exist in the stylesheet.

## Deployment

GitHub Pages is enabled with GitHub Actions as its source, and the change merges to `main`. The push-triggered workflow repeats every test above, deploys `web/dist`, and smoke-tests the published HTML, `towns.json`, `years.json` and `towns-2016.json`.

**Live-site verification:** recorded in the deploy job of the first `main` run after this merge, at https://github.com/seekq/towns/actions/workflows/pages.yml.
