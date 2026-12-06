# Gate 3 — roster intake validation (deterministic, zero inference)

Date: 2026-12-06. Method: `node tools/roster-intake.mjs <video> <list> --parse-only`
against local fixtures under `tests/roster-intake-gate3/`. No seller page, image,
model or paid call is used. Each row lands in `NEEDS_REVIEW` by design because
`--parse-only` confirms structure only.

## Result matrix

| Brand | Category | Format | Rows parsed | Warnings |
|---|---|---|---|---|
| Nike | footwear | CSV | 4 | 0 |
| Apple | electronics | JSON | 3 | 0 |
| Zara | apparel | outline text with links | 3 | 2 (intro/video lines treated as commentary) |
| Dyson | home appliance | TSV | 3 | 0 |
| Louis Vuitton | handbags | flat description with prices | 3 | 1 (`Video:` line) |

16 products, five brands, three categories, four input formats. Brand defaults
and object types apply to every row. The generated `roster.csv` round-trips back
through intake (4 rows in, 4 rows out).

Duplicate check: a CSV with one repeated URL parses to 2 rows and warns
`Merged 1 duplicate SKU line(s)`.

## Defect found and fixed

A flat pasted list with a `Video: https://youtube.com/watch?v=…` preamble did not
name its video; the line was discarded, so onboarding required passing the URL
again. `firstVideoUrl()` now scans flat text for a video host, and a regression
test covers the `Video:` preamble. This was a general onboarding defect, not a
Bagholic-specific one.

## Limits

- Parse-only does not verify offers, availability or reference images. A row is
  not READY until those resolve.
- Resolution was not exercised for these five lists (no marketplace keys, and
  seller pages may block a datacenter IP). Gate 3 is therefore **in progress**:
  structure passes across brands/categories/formats; live resolution remains
  unvalidated outside Bagholic.
- Fixtures use public product names and plausible seller URLs, not claims about
  current price or stock.

## Partner-feed shape (preferred path)

A three-row partner feed with explicit `title, sku, gtin, url, image_url, brand,
category, price` parsed cleanly across footwear, handbags and electronics: all
three kept SKU, GTIN, brand, category, seller URL and image URL, with zero
warnings. Rows remain `NEEDS_REVIEW` because availability is not asserted by the
feed; a feed cannot by itself prove the item is buyable now. This is the intended
intake path — no scraping, no WAF bypass.

Fixture: `tests/roster-intake-gate3/partner-feed.csv`.

## Live-resolution attempt (zero inference)

- **Apple iPhone 16 Pro** — page reachable; no machine-readable availability or
  reference image, so the row stayed `NEEDS_REVIEW` with "apple.com did not
  confirm availability".
- **Strathberry** — product/collection pages returned a bot-verification wall, so
  no offer or image could be read.

This is a genuine constraint, not a parser defect: generic seller pages are not a
reliable intake source. A partner product feed (CJ/Impact/Awin) or direct image
URLs supplied with the list are the workable path. Do not scrape around a WAF.

## Next Gate 3 task

Run `--local` on one footwear, one apparel and one electronics list with reachable
seller pages and record READY/NEEDS_REVIEW plus image availability. Do not
fabricate a pass if pages block.
