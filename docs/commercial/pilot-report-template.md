# Pilot report — {{creator_or_brand}} / {{video}}

Period: {{start}}–{{end}}. Prepared by {{owner}}. One page, no dashboard.

## What was tested

- Video: {{title}} ({{url}}), published {{date}}.
- Roster: {{n}} supplied products, {{n_families}} families, source {{csv/description/LTK}}.
- Frames tested: {{n}}; selection method: {{creator clicks / fixed timestamps}}.

## Coverage

| Outcome | Count | Share |
|---|---|---|
| EXACT (verifier-confirmed identity) | | |
| SIMILAR (honest suggestion, not EXACT) | | |
| NO_MATCH (product not in roster) | | |
| Provider failure (not a NO_MATCH) | | |
| Empty panel | | |

- False EXACT: {{0}} — mandatory zero.
- Most common failure reason: {{reason}}.

## Demand

- Panel opens: {{n}}. Clicks by SKU: {{n}}. Click-through: {{%}}.
- Top 3 SKUs by clicks: {{sku, clicks}}.
- Returns/attribution notes: {{affiliate network, cookie window}}.

## Cost and latency

- Inference cost per resolved click: {{$}} (provider: {{model}}).
- Neurons or tokens per useful decision: {{n}}.
- p50 / p95 latency: {{ms}} / {{ms}}.
- Cache hit rate: {{%}} (or "no cache in pilot").

## What broke and what changed

- {{Defect}} → {{fix or open}}.
- No threshold was lowered to make a result appear.

## Decision

- Continue / pause / expand to {{n}} videos.
- What the customer must supply next: {{product feed, regional mappings, affiliate tag}}.
- Commercial next step: {{paid pilot / no fit}}, owner {{name}}, date {{date}}.
