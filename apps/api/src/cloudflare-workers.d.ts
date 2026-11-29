declare module 'cloudflare:workers' {
  export class WorkflowEntrypoint<Env = unknown> {
    protected env: Env;
  }
}
