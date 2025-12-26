/**
 * API client utilities
 * Centralized API configuration and helper functions
 * 
 * @deprecated Use lib/api/client.ts and lib/api/*.ts files instead
 * This file is kept for backward compatibility
 */

import { env } from './env'

const API_BASE = `${env.apiUrl}${env.apiPrefix}`

export const api = {
  baseUrl: API_BASE,
  
  /**
   * Build a full API URL
   */
  url: (path: string): string => {
    return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`
  },
  
  /**
   * Default fetch options
   */
  defaultOptions: {
    headers: {
      'Content-Type': 'application/json',
    },
  },
} as const
