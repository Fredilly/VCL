export type RemoteRosterProduct = {
  id: string;
  title: string;
  brand?: string;
  colour?: string;
  price?: string;
  currency?: string;
  image?: string;
  destination: string;
  start_ms?: number;
  end_ms?: number;
  verified?: boolean;
  campaign_id?: string;
  description_only?: boolean;
};

export type RemoteRoster = {
  products: RemoteRosterProduct[];
  disabled?: boolean;
  updated_at?: string;
};

export type RemoteCampaign = {
  enabled: boolean;
  content_ref: string;
  product_ids?: string[];
  updated_at?: string;
};

export type RemoteLoadingConfig = {
  version: 1;
  loading_remarks: string[];
  discovery_percent: number;
  rotation_ms: number;
};

export type RemoteConfig = {
  schema_version: number;
  updated_at: string;
  min_supported_extension_version: string;
  emergency_inference_disabled: boolean;
  loading: RemoteLoadingConfig;
  rosters: Record<string, RemoteRoster>;
  campaigns: Record<string, RemoteCampaign>;
};

export const REMOTE_CONFIG_SCHEMA_VERSION = 1;
export const DEFAULT_MIN_EXTENSION_VERSION = '0.1.8';

export function remoteConfigFromUiConfig(uiConfig: {
  version: number;
  loading_remarks: string[];
  discovery_percent: number;
}): RemoteConfig {
  return {
    schema_version: REMOTE_CONFIG_SCHEMA_VERSION,
    updated_at: new Date().toISOString(),
    min_supported_extension_version: DEFAULT_MIN_EXTENSION_VERSION,
    emergency_inference_disabled: false,
    loading: {
      version: 1,
      loading_remarks: [...uiConfig.loading_remarks],
      discovery_percent: uiConfig.discovery_percent,
      rotation_ms: 2800,
    },
    rosters: {},
    campaigns: {},
  };
}

function isString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function validTimestamp(value: unknown): value is number | undefined {
  return value === undefined || (typeof value === 'number' && Number.isFinite(value) && value >= 0);
}

export function validateRemoteProduct(value: unknown): value is RemoteRosterProduct {
  if (!value || typeof value !== 'object') return false;
  const product = value as Record<string, unknown>;
  return isString(product.id)
    && isString(product.title)
    && isString(product.destination)
    && (product.destination as string).startsWith('https://')
    && validTimestamp(product.start_ms)
    && validTimestamp(product.end_ms)
    && (product.start_ms === undefined || product.end_ms === undefined || (product.start_ms as number) <= (product.end_ms as number));
}

export function validateRemoteConfig(value: unknown): value is RemoteConfig {
  if (!value || typeof value !== 'object') return false;
  const config = value as Record<string, unknown>;
  if (config.schema_version !== REMOTE_CONFIG_SCHEMA_VERSION) return false;
  if (!isString(config.updated_at) || !isString(config.min_supported_extension_version)) return false;
  if (typeof config.emergency_inference_disabled !== 'boolean') return false;
  const loading = config.loading as Record<string, unknown> | undefined;
  if (!loading || loading.version !== 1 || !Array.isArray(loading.loading_remarks)
      || loading.loading_remarks.length < 10 || loading.loading_remarks.length > 500
      || !loading.loading_remarks.every((line) => typeof line === 'string' && line.trim().length > 0 && line.length <= 140)
      || !Number.isInteger(loading.discovery_percent) || (loading.discovery_percent as number) < 0 || (loading.discovery_percent as number) > 20
      || !Number.isInteger(loading.rotation_ms) || (loading.rotation_ms as number) < 500 || (loading.rotation_ms as number) > 15000) return false;
  const rosters = config.rosters as Record<string, unknown> | undefined;
  if (!rosters || typeof rosters !== 'object') return false;
  for (const roster of Object.values(rosters)) {
    if (!roster || typeof roster !== 'object' || !Array.isArray((roster as RemoteRoster).products)
        || !(roster as RemoteRoster).products.every(validateRemoteProduct)) return false;
  }
  const campaigns = config.campaigns as Record<string, unknown> | undefined;
  if (!campaigns || typeof campaigns !== 'object') return false;
  for (const campaign of Object.values(campaigns)) {
    if (!campaign || typeof campaign !== 'object' || typeof (campaign as RemoteCampaign).enabled !== 'boolean'
        || !isString((campaign as RemoteCampaign).content_ref)) return false;
  }
  return true;
}

export function ensureRemoteConfigDefaults(config: RemoteConfig, fallbackRemarks: string[]): RemoteConfig {
  if (config.loading.loading_remarks.length < 10) {
    config.loading.loading_remarks = [...fallbackRemarks];
  }
  return config;
}
