# Maria Draganova / Fabrique roster intake — 2026-12-06

Video: https://www.youtube.com/watch?v=LHpC5WXLVF0

## Result

- Description roster: **10 Fabrique rows** (2 bags, 8 apparel).
- Live `roster:intake --local --brand Fabrique`: **2 READY, 8 NEEDS_REVIEW**.
- The 2 bags resolve with SKU, image and `InStock`:
  - Marais Soft Boston Medium Suede Bag — `FGSCHLFNBSB101T0M`
  - Monti East West Shoulder Bag — `FSJEHKFNBSB101R7M`
- The 8 apparel rows are blocked by **size/colour variant ambiguity**: each seller page is a Shopify product with multiple variants and the description gives only the family link. No image or offer is imported until an exact variant is supplied.
- Defect fixed: affiliate `ref`/`source` parameters and duplicate Product JSON-LD made every Shopify link look ambiguous. Two regression tests added; PR #569 merged.
- No inference spent.

## Transcript

A transcript would help with **timestamp/order of mentions**, not identity. The description already provides the clean list and links. Frames are still required to verify what is actually on screen; the machine is blocked by YouTube's bot wall.

## Next evidence needed

1. 8–12 frames from this video (or HAR/screenshot capture from a signed-in browser).
2. Optional: exact size/colour links for the 8 apparel rows, or approval to use a family-level reference image and return SIMILAR until the variant is confirmed.
