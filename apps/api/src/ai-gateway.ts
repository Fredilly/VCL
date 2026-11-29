/** Cloudflare AI Gateway settings for provider-native compatible APIs. */
export type AiGatewayRoute = {
  accountId: string;
  gatewayId: 'scoop';
  provider: 'groq' | 'google-ai-studio';
};

export function aiGatewayEndpoint(route: AiGatewayRoute, path: string): string {
  const suffix = path.replace(/^\/+/, '');
  return `https://gateway.ai.cloudflare.com/v1/${encodeURIComponent(route.accountId)}/${route.gatewayId}/${route.provider}/${suffix}`;
}

/** Never retain provider payloads in AI Gateway logs. Retries and cache are disabled at request level. */
export function aiGatewayHeaders(apiKey: string): Record<string, string> {
  return {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    'cf-aig-collect-log-payload': 'false',
    'cf-aig-skip-cache': 'true',
    'cf-aig-max-attempts': '1',
  };
}

export function cloudflareGatewayCompatible(provider: string): boolean {
  return provider === 'groq' || provider === 'google-ai-studio';
}
