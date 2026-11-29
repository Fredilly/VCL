import { WorkflowEntrypoint } from 'cloudflare:workers';
import { runHourlyAnalysis, type LoopEnv } from './autonomous-loop.js';

export class ScoopAutonomousWorkflow extends WorkflowEntrypoint<LoopEnv> {
  async run(_event: unknown, step: { do<T>(name: string, options: unknown, callback: () => Promise<T>): Promise<T> }) {
    return step.do('monitor-gateway-and-correlate-scoop-learning', {
      retries: { limit: 2, delay: '30 seconds', backoff: 'exponential' }, timeout: '1 minute',
    }, () => runHourlyAnalysis(this.env));
  }
}
