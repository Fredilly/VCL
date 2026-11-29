import { WorkflowEntrypoint } from 'cloudflare:workers';
import { dispatchHermesExperiment, runHourlyAnalysis, type LoopEnv } from './autonomous-loop.js';

export class ScoopAutonomousWorkflow extends WorkflowEntrypoint<LoopEnv> {
  async run(_event: unknown, step: { do<T>(name: string, options: unknown, callback: () => Promise<T>): Promise<T> }) {
    const analysis = await step.do('analyze-most-recent-complete-hour', { retries: { limit: 2, delay: '30 seconds', backoff: 'exponential' }, timeout: '1 minute' },
      () => runHourlyAnalysis(this.env));
    if (analysis && typeof analysis === 'object' && 'experiment' in analysis) {
      const experiment = (analysis as { experiment?: { allowed: boolean; hypothesis?: unknown; max_cost_usd: number } }).experiment;
      if (experiment?.allowed) return step.do('dispatch-budgeted-experiment-to-hermes', { retries: { limit: 1, delay: '10 seconds', backoff: 'constant' }, timeout: '30 seconds' }, () => dispatchHermesExperiment(this.env, experiment));
    }
    return analysis;
  }
}
