import { createClient, SupabaseClient } from '@supabase/supabase-js';

declare const process: { env: Record<string, string | undefined> };

export type SupabaseConfigSource = 'env' | 'local' | 'none';

export type SupabaseKeyFormat =
  | 'jwt_anon'
  | 'publishable'
  | 'service_secret'
  | 'jwt_other'
  | 'malformed'
  | 'missing';

export interface SupabaseKeyDiagnostic {
  format: SupabaseKeyFormat;
  isValidFormat: boolean;
  keyLength: number;
  urlHost: string;
  jwtRef?: string;
  jwtRole?: string;
  warning: string | null;
}

export interface SupabaseConfigInfo {
  url: string;
  anonKey: string;
  isConfigured: boolean;
  source: SupabaseConfigSource;
  hasEnvSecrets: boolean;
  hasLocalConfig: boolean;
  envHost: string;
  activeHost: string;
  diagnostic: SupabaseKeyDiagnostic;
}

export function sanitizeSupabaseUrl(raw?: string | null): string {
  return (raw || '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .trim()
    .replace(/\/+$/, '');
}

export function sanitizeSupabaseKey(raw?: string | null): string {
  return (raw || '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .trim()
    .replace(/^Bearer\s+/i, '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .trim();
}

function safeHost(url: string): string {
  if (!url) return '';
  try {
    return new URL(url).host;
  } catch {
    return '';
  }
}

function decodeBase64UrlJson(segment: string): Record<string, any> | null {
  try {
    const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLen);
    const nodeBuffer = (globalThis as any)?.Buffer;
    const jsonStr =
      typeof atob === 'function'
        ? atob(padded)
        : nodeBuffer
        ? nodeBuffer.from(padded, 'base64').toString('utf8')
        : '';
    if (!jsonStr) return null;
    return JSON.parse(jsonStr);
  } catch {
    return null;
  }
}

export function inspectSupabaseKey(rawKey?: string | null, rawUrl?: string | null): SupabaseKeyDiagnostic {
  const key = sanitizeSupabaseKey(rawKey);
  const url = sanitizeSupabaseUrl(rawUrl);
  const urlHost = safeHost(url);

  if (!key) {
    return {
      format: 'missing',
      isValidFormat: false,
      keyLength: 0,
      urlHost,
      warning: 'No Supabase API key is configured.'
    };
  }

  if (key.startsWith('sb_secret_')) {
    return {
      format: 'service_secret',
      isValidFormat: false,
      keyLength: key.length,
      urlHost,
      warning:
        'A Supabase secret key (sb_secret_...) was supplied. Browser authentication requires the public "anon" (eyJ...) or "publishable" (sb_publishable_...) key from Supabase Project Settings → API.'
    };
  }

  if (key.startsWith('sb_publishable_')) {
    if (key.length < 28) {
      return {
        format: 'malformed',
        isValidFormat: false,
        keyLength: key.length,
        urlHost,
        warning: `The publishable API key looks truncated (${key.length} chars). Copy the full key from Supabase Project Settings → API.`
      };
    }
    return {
      format: 'publishable',
      isValidFormat: true,
      keyLength: key.length,
      urlHost,
      warning: null
    };
  }

  const parts = key.split('.');
  if (key.startsWith('eyJ') && parts.length === 3) {
    const payload = decodeBase64UrlJson(parts[1]);
    const jwtRole = typeof payload?.role === 'string' ? payload.role : undefined;
    const jwtRef = typeof payload?.ref === 'string' ? payload.ref : undefined;

    if (jwtRole === 'service_role') {
      return {
        format: 'service_secret',
        isValidFormat: false,
        keyLength: key.length,
        urlHost,
        jwtRef,
        jwtRole,
        warning:
          'A server-only "service_role" key is configured. Replace it with the public "anon" key (role: anon) from Supabase Project Settings → API.'
      };
    }

    if (jwtRef && urlHost && urlHost.endsWith('.supabase.co')) {
      const urlRef = urlHost.split('.')[0];
      if (urlRef && jwtRef !== urlRef) {
        return {
          format: jwtRole === 'anon' ? 'jwt_anon' : 'jwt_other',
          isValidFormat: false,
          keyLength: key.length,
          urlHost,
          jwtRef,
          jwtRole,
          warning: `Project mismatch: the API key belongs to project "${jwtRef}", while Project URL points to "${urlRef}".`
        };
      }
    }

    return {
      format: jwtRole === 'anon' ? 'jwt_anon' : 'jwt_other',
      isValidFormat: true,
      keyLength: key.length,
      urlHost,
      jwtRef,
      jwtRole,
      warning: null
    };
  }

  return {
    format: 'malformed',
    isValidFormat: false,
    keyLength: key.length,
    urlHost,
    warning: `The configured API key (${key.length} chars) is incomplete or invalid. Supabase browser keys start with "eyJ..." (Legacy anon JWT key) or "sb_publishable_..." (Publishable key). Check for a missing prefix or truncated copy-paste in your Secrets pane.`
  };
}

function readStatic(getter: () => string | undefined): string {
  try {
    return getter() || '';
  } catch {
    return '';
  }
}

function readEnvCredentials(): { envUrl: string; envKey: string } {
  // Use exact static property accesses so Vite's compile-time `define` substitutes every configured secret in both dev and production builds.
  const rawUrl =
    readStatic(() => import.meta.env.VITE_SUPABASE_URL) ||
    readStatic(() => import.meta.env.SUPABASE_URL) ||
    readStatic(() => import.meta.env.NEXT_PUBLIC_SUPABASE_URL) ||
    readStatic(() => process.env.VITE_SUPABASE_URL) ||
    readStatic(() => process.env.SUPABASE_URL) ||
    readStatic(() => process.env.NEXT_PUBLIC_SUPABASE_URL);

  const rawKey =
    readStatic(() => import.meta.env.VITE_SUPABASE_ANON_KEY) ||
    readStatic(() => import.meta.env.SUPABASE_ANON_KEY) ||
    readStatic(() => import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) ||
    readStatic(() => import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) ||
    readStatic(() => import.meta.env.SUPABASE_PUBLISHABLE_KEY) ||
    readStatic(() => import.meta.env.SUPABASE_KEY) ||
    readStatic(() => process.env.VITE_SUPABASE_ANON_KEY) ||
    readStatic(() => process.env.SUPABASE_ANON_KEY) ||
    readStatic(() => process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) ||
    readStatic(() => process.env.VITE_SUPABASE_PUBLISHABLE_KEY) ||
    readStatic(() => process.env.SUPABASE_PUBLISHABLE_KEY) ||
    readStatic(() => process.env.SUPABASE_KEY);

  return {
    envUrl: sanitizeSupabaseUrl(rawUrl),
    envKey: sanitizeSupabaseKey(rawKey)
  };
}

export function getSupabaseConfig(): SupabaseConfigInfo {
  const { envUrl, envKey } = readEnvCredentials();
  const hasEnvSecrets = Boolean(envUrl && envKey && envUrl.startsWith('http') && envKey.length > 10);

  const localUrl = sanitizeSupabaseUrl(
    typeof localStorage !== 'undefined' ? localStorage.getItem('erp_supabase_url') : ''
  );
  const localKey = sanitizeSupabaseKey(
    typeof localStorage !== 'undefined' ? localStorage.getItem('erp_supabase_anon_key') : ''
  );

  // Allow partial local overrides (e.g., overriding only anonKey while inheriting envUrl, or overriding both)
  const resolvedLocalUrl = localUrl || envUrl;
  const resolvedLocalKey = localKey || envKey;
  const hasLocalConfig = Boolean(
    (localUrl || localKey) &&
    resolvedLocalUrl &&
    resolvedLocalKey &&
    resolvedLocalUrl.startsWith('http') &&
    resolvedLocalKey.length > 10
  );

  // Explicit browser overrides saved by the user take precedence over env secrets so broken/stale secrets can be bypassed cleanly.
  const url = hasLocalConfig ? resolvedLocalUrl : envUrl;
  const anonKey = hasLocalConfig ? resolvedLocalKey : envKey;

  const isConfigured = Boolean(
    url &&
    anonKey &&
    url.startsWith('http') &&
    anonKey.length > 10
  );

  const source: SupabaseConfigSource = hasLocalConfig
    ? 'local'
    : hasEnvSecrets
    ? 'env'
    : 'none';

  return {
    url,
    anonKey,
    isConfigured,
    source,
    hasEnvSecrets,
    hasLocalConfig,
    envHost: safeHost(envUrl),
    activeHost: safeHost(url),
    diagnostic: inspectSupabaseKey(anonKey, url)
  };
}

export function formatSupabaseApiKeyDiagnostic(rawError?: string): string {
  const cfg = getSupabaseConfig();
  const sourceLabel =
    cfg.source === 'local'
      ? 'Browser Connection Override'
      : cfg.source === 'env'
      ? 'AI Studio Environment Secrets'
      : 'Unconfigured';
  const hostNote = cfg.activeHost ? ` (Project: ${cfg.activeHost})` : '';

  if (cfg.diagnostic.warning) {
    return `Invalid Supabase API key from ${sourceLabel}${hostNote}. ${cfg.diagnostic.warning}`;
  }

  return `${rawError || 'Invalid API key'} from ${sourceLabel}${hostNote}. Verify SUPABASE_URL and SUPABASE_ANON_KEY (public anon or sb_publishable_ key) match in Supabase Dashboard → Project Settings → API.`;
}

let cachedClient: SupabaseClient | null = null;
let cachedClientUrl = '';
let cachedClientKey = '';

export function getSupabase(): SupabaseClient | null {
  const { url, anonKey, isConfigured } = getSupabaseConfig();
  if (!isConfigured) return null;

  if (cachedClient && cachedClientUrl === url && cachedClientKey === anonKey) {
    return cachedClient;
  }

  try {
    cachedClient = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        storage: typeof window !== 'undefined' ? window.sessionStorage : undefined
      }
    });
    cachedClientUrl = url;
    cachedClientKey = anonKey;
    return cachedClient;
  } catch (err) {
    console.error('Failed to create Supabase client:', err);
    return null;
  }
}

export function saveSupabaseConfig(url: string, anonKey: string): void {
  const trimmedUrl = sanitizeSupabaseUrl(url);
  const trimmedKey = sanitizeSupabaseKey(anonKey);

  if (typeof localStorage !== 'undefined') {
    if (trimmedUrl) {
      localStorage.setItem('erp_supabase_url', trimmedUrl);
    } else {
      localStorage.removeItem('erp_supabase_url');
    }

    if (trimmedKey) {
      localStorage.setItem('erp_supabase_anon_key', trimmedKey);
    } else {
      localStorage.removeItem('erp_supabase_anon_key');
    }
  }

  // Invalidate cached client
  cachedClient = null;
  cachedClientUrl = '';
  cachedClientKey = '';
}

export function clearLocalSupabaseConfig(): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem('erp_supabase_url');
    localStorage.removeItem('erp_supabase_anon_key');
  }
  cachedClient = null;
  cachedClientUrl = '';
  cachedClientKey = '';
}

export async function testSupabaseConnection(
  url?: string,
  anonKey?: string
): Promise<{ success: boolean; message: string; tablesVerified?: string[]; missingTables?: string[] }> {
  try {
    const activeConfig = getSupabaseConfig();
    const cleanedUrl = sanitizeSupabaseUrl(url);
    const cleanedKey = sanitizeSupabaseKey(anonKey);
    const targetUrl = cleanedUrl || activeConfig.url;
    const targetKey = cleanedKey || activeConfig.anonKey;

    if (!targetUrl || !targetKey) {
      return { success: false, message: 'No Supabase credentials detected in Environment Secrets or Browser Settings.' };
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(targetUrl);
    } catch {
      return { success: false, message: 'Invalid Supabase URL format. Expected a valid https://... URL.' };
    }

    if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
      return { success: false, message: 'Supabase URL must start with https:// (or http:// for local Supabase).' };
    }

    const keyCheck = inspectSupabaseKey(targetKey, targetUrl);
    if (!keyCheck.isValidFormat && keyCheck.warning) {
      return { success: false, message: keyCheck.warning };
    }

    const testClient = createClient(targetUrl, targetKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    });
    const coreTables = ['companies', 'projects', 'project_rfis', 'project_resource_transfers', 'requisitions', 'purchase_orders'];
    const tablesVerified: string[] = [];
    const missingTables: string[] = [];

    for (const tbl of coreTables) {
      const { error } = await testClient.from(tbl).select('id').limit(1);
      if (!error) {
        tablesVerified.push(tbl);
      } else if (
        error.code === '42P01' ||
        error.code === 'PGRST205' ||
        error.message.includes('does not exist') ||
        error.message.includes('Could not find the table')
      ) {
        missingTables.push(tbl);
      } else if (/invalid api key/i.test(error.message)) {
        return {
          success: false,
          message: `Supabase rejected the API key for ${parsedUrl.host}: "Invalid API key". Double-check your Project URL and public anon / publishable key in Supabase Dashboard → Project Settings → API.`
        };
      } else {
        return { success: false, message: `Supabase Error (${tbl}): ${error.message} (Code: ${error.code})` };
      }
    }

    if (missingTables.length > 0 && tablesVerified.length === 0) {
      return {
        success: true,
        tablesVerified,
        missingTables,
        message: 'Credentials verified! However, core ERP tables were not found yet. Run the SQL schema in your Supabase SQL Editor.'
      };
    }

    if (missingTables.length > 0) {
      return {
        success: true,
        tablesVerified,
        missingTables,
        message: `Connected to Supabase! Verified ${tablesVerified.length} core tables; missing ${missingTables.join(', ')} (run latest SQL schema to add them).`
      };
    }

    return {
      success: true,
      tablesVerified,
      missingTables: [],
      message: 'Connected to Supabase PostgreSQL database! All core module tables verified.'
    };
  } catch (err: any) {
    return { success: false, message: `Connection failed: ${err?.message || 'Network error'}` };
  }
}
