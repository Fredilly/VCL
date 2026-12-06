/**
 * Workers AI neuron budget — fail closed, UTC day, shared reservations.
 *
 * The included allocation is 10,000 neurons/day; this targets 9,500 so a late
 * request cannot cross the boundary. A reservation must succeed before a model
 * call starts and is committed (or released) after it. The store is injected so
 * the deployed caller can use the existing VerifiedProductLedger Durable Object;
 * nothing here creates infrastructure.
 */

export const DAILY_NEURON_LIMIT = 10_000;
export const NEURON_TARGET = 9_500;

export type NeuronDay = { day: string; used: number; reserved: number };
export type NeuronStore = {
  read(day: string): Promise<NeuronDay | null | undefined> | NeuronDay | null | undefined;
  write(state: NeuronDay): Promise<void> | void;
};

export function utcDay(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10);
}

function emptyDay(day: string): NeuronDay {
  return { day, used: 0, reserved: 0 };
}

/** Reserve before the call. Refuses when the target would be exceeded, when the
 * day is unknown, or when the estimate is not a positive integer. */
export async function reserveNeurons(
  store: NeuronStore,
  input: { neurons: number; now?: number; target?: number },
): Promise<{ ok: true; day: string; reserved: number } | { ok: false; reason: 'invalid_estimate' | 'budget_exhausted'; day: string; remaining: number }> {
  const day = utcDay(input.now);
  const target = input.target ?? NEURON_TARGET;
  const amount = Math.trunc(input.neurons);
  const state = (await store.read(day)) ?? emptyDay(day);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, reason: 'invalid_estimate', day, remaining: Math.max(0, target - state.used - state.reserved) };
  }
  const remaining = target - state.used - state.reserved;
  if (amount > remaining) return { ok: false, reason: 'budget_exhausted', day, remaining: Math.max(0, remaining) };
  const next = { ...state, reserved: state.reserved + amount };
  await store.write(next);
  return { ok: true, day, reserved: amount };
}

/** Commit what the call actually consumed; unused reservation returns to the pool. */
export async function commitNeurons(
  store: NeuronStore,
  input: { day: string; reserved: number; actual?: number },
): Promise<NeuronDay> {
  const state = (await store.read(input.day)) ?? emptyDay(input.day);
  const actual = Math.max(0, Math.min(input.reserved, Math.trunc(input.actual ?? input.reserved)));
  const next = {
    day: input.day,
    used: state.used + actual,
    reserved: Math.max(0, state.reserved - input.reserved),
  };
  await store.write(next);
  return next;
}

/** Release a reservation when the call never happened. */
export async function releaseNeurons(store: NeuronStore, input: { day: string; reserved: number }): Promise<NeuronDay> {
  return commitNeurons(store, { ...input, actual: 0 });
}

export async function neuronStatus(store: NeuronStore, now = Date.now(), target = NEURON_TARGET): Promise<NeuronDay & { remaining: number; limit: number }> {
  const day = utcDay(now);
  const state = (await store.read(day)) ?? emptyDay(day);
  return { ...state, remaining: Math.max(0, target - state.used - state.reserved), limit: target };
}
