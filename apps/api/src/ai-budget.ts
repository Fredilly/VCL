/**
 * Every Workers AI inference call must reserve neurons before it runs and commit
 * afterwards. The guard wraps the binding so callers cannot reach env.AI.run
 * directly. Usage is reconciled only when the provider reports neurons; a failed
 * or timed-out call commits the full reservation.
 */
import { verifiedLedgerRequest, type VerifiedProductLedgerEnv } from './verified-product-ledger.js';

export type AiBinding = {
  run(model: string, input: unknown, options?: unknown): Promise<unknown>;
};

export type BudgetHooks = {
  reserve: (neurons: number) => Promise<{ ok: boolean; day: string; remaining?: number }>;
  commit: (input: { day: string; reserved: number; actual: number }) => Promise<unknown>;
};

/** Per-model reservation bounds. Qwen/Gemma bound from max_tokens + a generous
 * image-token estimate and the measured neuron/token rate; Moondream and Llama are
 * unmeasured and keep the larger bound until a call reports usage. */
export const NEURON_RESERVATIONS: Record<string, number> = {
  '@cf/qwen/qwen3.8-27b': 500,
  '@cf/google/gemma-4-26b-a4b-it': 500,
  '@cf/moondream/moondream3.1-9B-A2B': 1500,
  '@cf/meta/llama-3.2-11b-vision-instruct': 1500,
};

export function reservationFor(model: string): number {
  return NEURON_RESERVATIONS[model] ?? 1500;
}

function reportedNeurons(output: unknown): number | null {
  const value = Number((output as { usage?: { neurons?: number } } | null)?.usage?.neurons);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

export function createBudgetedAiBinding(ai: AiBinding, hooks: BudgetHooks): AiBinding {
  return {
    async run(model, input, options) {
      const reserved = reservationFor(model);
      const reservation = await hooks.reserve(reserved);
      if (!reservation?.ok) throw new Error('NEURON_BUDGET_EXHAUSTED');
      let output: unknown;
      try {
        output = await ai.run(model, input, options);
      } catch (error) {
        await hooks.commit({ day: reservation.day, reserved, actual: reserved }).catch(() => null);
        throw error;
      }
      const reported = reportedNeurons(output);
      const actual = reported === null ? reserved : Math.min(reserved, Math.ceil(reported));
      await hooks.commit({ day: reservation.day, reserved, actual }).catch(() => null);
      return output;
    },
  };
}

/** Production hooks: the existing VerifiedProductLedger serialises reservations. */
export function ledgerBudgetHooks(env: VerifiedProductLedgerEnv): BudgetHooks {
  if (!env.VERIFIED_PRODUCT_LEDGER) {
    // Unit tests construct the worker without a ledger. Production always binds
    // one; this path never carries traffic.
    return { reserve: async () => ({ ok: true, day: 'test' }), commit: async () => undefined };
  }
  return {
    reserve: async (neurons) => {
      const result = await verifiedLedgerRequest<{ ok: boolean; day: string; remaining?: number }>(env, '/neuron/reserve', { neurons });
      return result ?? { ok: false, day: '' };
    },
    commit: async (input) => verifiedLedgerRequest(env, '/neuron/commit', input),
  };
}
