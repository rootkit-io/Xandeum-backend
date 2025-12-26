/**
 * Environment variable utilities
 * Validates and provides type-safe access to environment variables
 */

function getEnvVar(key: string, defaultValue?: string): string {
  const value = process.env[key] || defaultValue
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`)
  }
  return value
}

function getOptionalEnvVar(key: string, defaultValue?: string): string | undefined {
  return process.env[key] || defaultValue
}

/**
 * Get API URL with proper protocol and port handling
 */
function getApiUrl(): string {
  const url = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'
  
  // Ensure URL has protocol
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    return `http://${url}`
  }
  
  return url
}

/**
 * Get WebSocket URL from API URL
 */
function getWebSocketUrl(): string {
  const apiUrl = getApiUrl()
  const url = new URL(apiUrl)
  const wsProtocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${wsProtocol}//${url.host}/ws`
}

export const env = {
  // ============================================
  // API Configuration (Public - exposed to browser)
  // ============================================
  apiUrl: getApiUrl(),
  apiPrefix: process.env.NEXT_PUBLIC_API_PREFIX || '/api',
  wsUrl: getWebSocketUrl(),
  
  // ============================================
  // Environment
  // ============================================
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  isDevelopment: process.env.NODE_ENV === 'development',
  isTest: process.env.NODE_ENV === 'test',
  
  // ============================================
  // Feature Flags (Public)
  // ============================================
  enableWebSocket: process.env.NEXT_PUBLIC_ENABLE_WEBSOCKET !== 'false', // Default: true
  enableDevtools: process.env.NEXT_PUBLIC_ENABLE_DEVTOOLS === 'true',
  
  // ============================================
  // API Configuration (Advanced)
  // ============================================
  apiTimeout: parseInt(process.env.NEXT_PUBLIC_API_TIMEOUT || '30000', 10), // 30 seconds default
  apiRetryAttempts: parseInt(process.env.NEXT_PUBLIC_API_RETRY_ATTEMPTS || '3', 10),
  
  // ============================================
  // WebSocket Configuration
  // ============================================
  wsReconnectDelay: parseInt(process.env.NEXT_PUBLIC_WS_RECONNECT_DELAY || '1000', 10),
  wsMaxReconnectAttempts: parseInt(process.env.NEXT_PUBLIC_WS_MAX_RECONNECT || '5', 10),
  
  // ============================================
  // Query/Data Configuration
  // ============================================
  defaultStaleTime: parseInt(process.env.NEXT_PUBLIC_DEFAULT_STALE_TIME || '60000', 10), // 1 minute
  networkStatsRefetchInterval: parseInt(
    process.env.NEXT_PUBLIC_NETWORK_STATS_REFETCH_INTERVAL || '30000',
    10
  ), // 30 seconds
  notificationsRefetchInterval: parseInt(
    process.env.NEXT_PUBLIC_NOTIFICATIONS_REFETCH_INTERVAL || '30000',
    10
  ), // 30 seconds
  leaderboardRefetchInterval: parseInt(
    process.env.NEXT_PUBLIC_LEADERBOARD_REFETCH_INTERVAL || '60000',
    10
  ), // 60 seconds
  
  // ============================================
  // UI Configuration (Public)
  // ============================================
  appName: process.env.NEXT_PUBLIC_APP_NAME || 'Xandeum pNode Analytics',
  appVersion: process.env.NEXT_PUBLIC_APP_VERSION || '1.0.0',
  
  // ============================================
  // Server-only environment variables
  // ============================================
  // These are only available on the server side
  server: {
    // Add any server-only env vars here if needed in the future
  },
} as const

/**
 * Validate required environment variables
 * Call this at app startup to catch missing env vars early
 */
export function validateEnv(): void {
  const requiredVars: string[] = []
  
  // Add any required vars here
  // For now, all vars have defaults, so none are strictly required
  
  if (requiredVars.length > 0) {
    const missing = requiredVars.filter((key) => !process.env[key])
    if (missing.length > 0) {
      throw new Error(
        `Missing required environment variables: ${missing.join(', ')}\n` +
        `Please check your .env.local file.`
      )
    }
  }
}

/**
 * Get full API URL for a specific endpoint
 */
export function getApiEndpoint(path: string): string {
  const baseUrl = env.apiUrl
  const prefix = env.apiPrefix
  const cleanPath = path.startsWith('/') ? path.slice(1) : path
  return `${baseUrl}${prefix}/${cleanPath}`
}

/**
 * Check if we're running in a browser
 */
export const isBrowser = typeof window !== 'undefined'

/**
 * Log environment configuration (development only)
 */
if (env.isDevelopment && isBrowser) {
  console.log('🔧 Environment Configuration:', {
    apiUrl: env.apiUrl,
    wsUrl: env.wsUrl,
    nodeEnv: env.nodeEnv,
    enableWebSocket: env.enableWebSocket,
  })
}

