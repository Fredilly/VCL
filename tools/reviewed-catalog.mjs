import { readFileSync, statSync } from 'node:fs';

// Supply only the current, authorized catalog snapshot. Never persist a second
// index or copy offer state, timestamps or appearance decisions from a video.
export function readReviewedCatalog(path) {
  const info = statSync(path);
  if (!info.isFile() || info.size > 2_000_000) throw Error('Expected a catalog file up to 2 MB');
  return JSON.parse(readFileSync(path, 'utf8'));
}

export function catalogLookup(catalog, safeUrl, isLocal) {
  if (!Array.isArray(catalog?.offers) || !catalog.offers.length || catalog.offers.length > 1000)
    throw Error('Expected 1–1000 reviewed offers');
  const byUrl = new Map();
  const fields = ['sku','brand','title','object_type','image_reference'];
  for (const row of catalog.offers) {
    const url = row?.destination;
    if (typeof url !== 'string' || !safeUrl(url)) continue;
    // Even an unusable sibling makes a family link ambiguous.
    if (byUrl.has(url) || row.identity_scope || row.variant_id ||
        fields.some(k => typeof row[k] !== 'string' || !row[k].trim() || row[k].trim() !== row[k]) ||
        isLocal(row.sku) || !safeUrl(row.image_reference)) {
      byUrl.set(url,null);
      continue;
    }
    byUrl.set(url,Object.fromEntries(fields.map(k => [k,row[k]])));
  }
  return item => {
    if (item.urls.length !== 1 || item.gtin || item.family || item.variant || item.flags?.length ||
        item.sku_basis === 'partner_group' || item.rejected_links?.length) return null;
    const match = byUrl.get(item.urls[0]);
    if (!match || fields.some(k => item[k] && item[k] !== match[k])) return null;
    return match;
  };
}

// Only a current, unambiguous seller-page SKU can unlock reuse. A changed seller
// image wins. Image availability, contradictions and stock still go through intake.
export function withReviewedCatalog(deps, lookup, stats) {
  return {
    ...deps,
    async metadata(url) {
      stats.seller_checks++;
      const page = await deps.metadata(url);
      const match = lookup(url);
      if (!match || /^family:/i.test(match.sku) || !page || page.resolution !== 'resolved' || page.canonical_url !== url || page.availability !== 'InStock' || page.sku !== match.sku ||
          (page.brand && page.brand !== match.brand) || (page.title && page.title !== match.title) ||
          (page.object_type && page.object_type !== match.object_type)) return page;
      const enriched = {...page};
      for (const key of ['brand','title','object_type','image_reference']) {
        if (!page[key]) enriched[key] = match[key];
      }
      if (!page.image_reference) stats.reference_candidates++;
      return enriched;
    }
  };
}
