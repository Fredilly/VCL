/** Cloudflare AI Gateway native-provider transport shared by compatible adapters. */
export type AiGatewayRoute = {
  accountId: string;
  gatewayId: 'scoop';
  provider: 'groq' | 'google-ai-studio' | 'openrouter';
  /** Cloudflare Gateway run token; separate from the upstream provider key. */
  gatewayAuthToken?: string;
};

export function aiGatewayEndpoint(route: AiGatewayRoute, path: string): string {
  return `https://gateway.ai.cloudflare.com/v1/${encodeURIComponent(route.accountId)}/${route.gatewayId}/${route.provider}/${path.replace(/^\/+/, '')}`;
}

/** Metadata-only Gateway logs, cache bypass, and one total Gateway attempt. */
export function aiGatewayHeaders(apiKey: string, provider: AiGatewayRoute['provider'], gatewayAuthToken?: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'cf-aig-collect-log-payload': 'false',
    'cf-aig-skip-cache': 'true',
    'cf-aig-max-attempts': '1',
    ...(gatewayAuthToken ? { 'cf-aig-authorization': `Bearer ${gatewayAuthToken}` } : {}),
    ...(provider === 'google-ai-studio'
      ? { 'x-goog-api-key': apiKey }
      : { Authorization: `Bearer ${apiKey}` }),
  };
}
