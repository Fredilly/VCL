/**
 * Gemini Decision 1 as a roster router.
 *
 * It only proposes a shortlist from the supplied roster. It never emits a
 * product title, SKU or EXACT result. The existing visual verifier remains the
 * authority for identity and contradictions.
 */
export type DecisionCandidate = {
  key: string;
  title: string;
  brand?: string | null;
  image_reference: string;
};

export type DecisionRoute = {
  choice: string | null;
  confidence: number;
  probabilities: Record<string, number>;
  shortlist: string[];
  cost_usd: number;
  input_tokens: number;
  latency_ms: number;
};

export type DecisionRouteInput = {
  apiKey: string;
  baseUrl?: string | null;
  cropDataUrl: string;
  candidates: DecisionCandidate[];
  origin: string;
  model?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
};

const NONE = 'none';

function absoluteImage(value: string, origin: string): string {
  try { return new URL(value, origin).href; } catch { return value; }
}

/** Build the shared state in the same order as the choice criteria. */
export function buildDecisionState(input: DecisionRouteInput): unknown[] {
  const state: unknown[] = [
    { type: 'text', text: 'The first image is the item selected in the video. The labelled images after it are roster candidates.' },
    { type: 'image_url', image_url: { url: input.cropDataUrl } },
  ];
  for (const [index, candidate] of input.candidates.entries()) {
    state.push({ type: 'text', text: `Candidate c${index}: ${candidate.brand ? `${candidate.brand} — ` : ''}${candidate.title}` });
    state.push({ type: 'image_url', image_url: { url: absoluteImage(candidate.image_reference, input.origin) } });
  }
  return state;
}

export function buildDecisionRequest(input: DecisionRouteInput): Record<string, unknown> {
  const criteria: Record<string, string> = {};
  for (const [index, candidate] of input.candidates.entries()) {
    criteria[`c${index}`] = `${candidate.brand ? `${candidate.brand} — ` : ''}${candidate.title}`;
  }
  criteria[NONE] = 'None of the known roster products';
  return {
    model: input.model ?? 'google/gemini-decision-1',
    state: buildDecisionState(input),
    questions: {
      roster: {
        type: 'choice',
        instructions: 'Which roster candidate is the same product as the first image? Choose none when the item is not one of the known roster products, or when the image does not show enough identity detail.',
        criteria,
      },
    },
    session_id: `scoop-roster-${Date.now()}`,
  };
}

function decisionUrl(baseUrl?: string | null): string {
  try {
    const url = new URL(baseUrl || 'https://openrouter.ai/api/v1');
    url.pathname = '/api/alpha/decisions';
    url.search = '';
    url.hash = '';
    return url.href;
  } catch {
    return 'https://openrouter.ai/api/alpha/decisions';
  }
}

export async function routeRosterWithDecision(input: DecisionRouteInput): Promise<DecisionRoute | null> {
  if (!input.apiKey || input.candidates.length < 2 || !input.cropDataUrl) return null;
  const fetchImpl = input.fetchImpl ?? fetch;
  const started = Date.now();
  const response = await fetchImpl(decisionUrl(input.baseUrl), {
    method: 'POST',
    headers: {
      authorization: `Bearer ${input.apiKey}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(buildDecisionRequest(input)),
    signal: AbortSignal.timeout(input.timeoutMs ?? 8000),
  });
  if (!response.ok) return null;
  const body = await response.json() as {
    answers?: Record<string, { choice?: unknown; confidence?: unknown; probabilities?: unknown }>;
    usage?: { cost?: unknown; total_input_tokens?: unknown };
  };
  const answer = body.answers?.roster;
  if (!answer || typeof answer.choice !== 'string') return null;
  const probabilities = answer.probabilities && typeof answer.probabilities === 'object'
    ? Object.fromEntries(Object.entries(answer.probabilities as Record<string, unknown>)
      .filter(([, value]) => Number.isFinite(Number(value)))
      .map(([key, value]) => [key, Number(value)]))
    : {};
  const choice = answer.choice;
  const shortlist = Object.entries(probabilities)
    .filter(([key]) => key !== NONE)
    .sort((left, right) => right[1] - left[1])
    .map(([key]) => key);
  return {
    choice: choice === NONE ? null : choice,
    confidence: Math.max(0, Math.min(1, Number(answer.confidence) || 0)),
    probabilities,
    shortlist,
    cost_usd: Math.max(0, Number(body.usage?.cost) || 0),
    input_tokens: Math.max(0, Number(body.usage?.total_input_tokens) || 0),
    latency_ms: Date.now() - started,
  };
}
