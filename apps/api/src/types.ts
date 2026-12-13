export type ProviderUsage = {
  provider: string;
  model: string;
  requests: number;
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
  prompt_time_ms?: number;
  completion_time_ms?: number;
  total_time_ms?: number;
  cost_usd?: number;
};

export type ObjectDescription = {
  category: string;
  subcategory: string;
  brand_candidate: string | null;
  model_candidate: string | null;
  color: string;
  material: string;
  style_attributes: string[];
  visible_text: string[];
  /** Nearby frame/caption/card text that explicitly labels the selected product; retrieval evidence only, not a direct object marking. */
  contextual_text?: string[];
  logos_markings: string[];
  distinctive_features: string[];
  hardware_details: string[];
  shape_silhouette: string[];
  search_terms: string[];
  confidence: number;
  identity_confidence: number;
  evidence_confidence?: Record<string, number>;
  provider_usage?: ProviderUsage;
};

function stringArray(value: unknown, limit: number): string[] {
  return Array.isArray(value)
    ? value.map(String).map((item) => item.trim()).filter(Boolean).slice(0, limit)
    : [];
}

// Some vision responses return a single marking rather than a list. Keep
// the line intact. Splitting a transcription can manufacture a model match.
// A described emblem belongs only in logos_markings, never in OCR evidence.
function markings(value: unknown, allowDescription: boolean): string[] {
  const items = Array.isArray(value) ? value : [value];
  const result: string[] = [];
  for (const item of items) {
    const text = allowDescription && item && typeof item === 'object' && !Array.isArray(item)
      ? (item as Record<string, unknown>).description : item;
    if (typeof text !== 'string') continue;
    const line = text.trim();
    if (line && line !== '[object Object]') result.push(line);
    if (result.length === 8) break;
  }
  return result;
}

function providerUsage(value: unknown): ProviderUsage | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const v = value as Record<string, unknown>;
  if (typeof v.provider !== 'string' || typeof v.model !== 'string' || typeof v.requests !== 'number' || !Number.isFinite(v.requests) || v.requests < 0) return undefined;
  const usage: ProviderUsage = { provider: v.provider.slice(0, 40), model: v.model.slice(0, 120), requests: Math.floor(v.requests) };
  for (const key of ['prompt_tokens', 'completion_tokens', 'total_tokens', 'prompt_time_ms', 'completion_time_ms', 'total_time_ms', 'cost_usd'] as const) {
    const number = v[key];
    if (typeof number === 'number' && Number.isFinite(number) && number >= 0) usage[key] = number;
  }
  return usage;
}

export function normalizeObjectDescription(value: unknown): ObjectDescription {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Vision output was not an object.');
  }

  const record = value as Record<string, unknown>;
  const confidence = Number(record.confidence ?? 0);
  const identityConfidence = Number(record.identity_confidence ?? 0);
  if (!Number.isFinite(confidence)) throw new Error('Vision output had invalid confidence.');
  if (!Number.isFinite(identityConfidence)) throw new Error('Vision output had invalid identity confidence.');
  const usage = providerUsage(record.provider_usage);

  return {
    ...(record.evidence_confidence && typeof record.evidence_confidence === 'object' && !Array.isArray(record.evidence_confidence)
      ? { evidence_confidence: Object.fromEntries(Object.entries(record.evidence_confidence).filter(([, value]) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1)) as Record<string, number> } : {}),
    ...(usage ? { provider_usage: usage } : {}),
    category: typeof record.category === 'string' ? record.category : '',
    subcategory: typeof record.subcategory === 'string' ? record.subcategory : '',
    brand_candidate: record.brand_candidate == null ? null : String(record.brand_candidate),
    model_candidate: record.model_candidate == null ? null : String(record.model_candidate),
    color: typeof record.color === 'string' ? record.color : '',
    material: typeof record.material === 'string' ? record.material : '',
    style_attributes: stringArray(record.style_attributes, 12),
    visible_text: markings(record.visible_text, false),
    ...(stringArray(record.contextual_text, 8).length ? { contextual_text: stringArray(record.contextual_text, 8) } : {}),
    logos_markings: markings(record.logos_markings, true),
    distinctive_features: stringArray(record.distinctive_features, 12),
    hardware_details: stringArray(record.hardware_details, 8),
    shape_silhouette: stringArray(record.shape_silhouette, 8),
    search_terms: stringArray(record.search_terms, 4),
    confidence: Math.max(0, Math.min(1, confidence)),
    identity_confidence: Math.max(0, Math.min(1, identityConfidence)),
  };
}

export interface VisionProvider {
  analyzeSelection(dataUrl: string, point?: import('./selection-target.js').SelectionPoint): Promise<ObjectDescription>;
  locateSelection?(dataUrl: string, focusDataUrl: string, point: import('./selection-target.js').SelectionPoint): Promise<import('./selection-target.js').TargetBox>;
  analyzeNearbyFrame?(primary: string, nearby: string, description: ObjectDescription, point?: import('./selection-target.js').SelectionPoint): Promise<NearbyObservation>;
}

export type NearbyObservation = {
  description: ObjectDescription;
  same_object_confidence: number;
  identity_support: boolean;
};
