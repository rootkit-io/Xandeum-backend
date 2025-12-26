/**
 * Base API client with error handling and rate limit support
 */

import { env } from '../env'

export interface ApiError {
  error: string
  statusCode: number
  message?: string
  retryAfter?: number
}

export class ApiClientError extends Error {
  constructor(
    public statusCode: number,
    public error: string,
    public retryAfter?: number
  ) {
    super(error)
    this.name = 'ApiClientError'
  }
}

const API_BASE = `${env.apiUrl}${env.apiPrefix}`

/**
 * Base fetch wrapper with error handling
 */
async function apiFetch<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const url = `${API_BASE}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`

  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
    })

    // Handle rate limiting
    if (response.status === 429) {
      const retryAfter = response.headers.get('Retry-After')
      const data = await response.json().catch(() => ({}))
      throw new ApiClientError(
        429,
        data.message || 'Rate limit exceeded',
        retryAfter ? parseInt(retryAfter, 10) : undefined
      )
    }

    // Handle other errors
    if (!response.ok) {
      const data = await response.json().catch(() => ({
        error: 'Unknown error',
        statusCode: response.status,
      }))
      throw new ApiClientError(
        response.status,
        data.error || data.message || 'Request failed',
        data.retryAfter
      )
    }

    // Handle empty responses
    const contentType = response.headers.get('content-type')
    if (!contentType || !contentType.includes('application/json')) {
      return {} as T
    }

    return response.json()
  } catch (error) {
    if (error instanceof ApiClientError) {
      throw error
    }
    throw new ApiClientError(500, (error as Error).message)
  }
}

/**
 * GET request
 */
export async function get<T>(endpoint: string, params?: Record<string, any>): Promise<T> {
  const searchParams = new URLSearchParams()
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        searchParams.append(key, String(value))
      }
    })
  }

  const queryString = searchParams.toString()
  const url = queryString ? `${endpoint}?${queryString}` : endpoint

  return apiFetch<T>(url, {
    method: 'GET',
  })
}

/**
 * POST request
 */
export async function post<T>(
  endpoint: string,
  data?: any
): Promise<T> {
  return apiFetch<T>(endpoint, {
    method: 'POST',
    body: data ? JSON.stringify(data) : undefined,
  })
}

/**
 * PATCH request
 */
export async function patch<T>(
  endpoint: string,
  data?: any
): Promise<T> {
  return apiFetch<T>(endpoint, {
    method: 'PATCH',
    body: data ? JSON.stringify(data) : undefined,
  })
}

/**
 * DELETE request
 */
export async function del<T>(endpoint: string): Promise<T> {
  return apiFetch<T>(endpoint, {
    method: 'DELETE',
  })
}

/**
 * Health check (not rate limited)
 */
export async function getHealth(): Promise<{
  status: string
  timestamp: string
  database: string
  redis: string
  version: string
}> {
  const url = `${env.apiUrl}/health`
  const response = await fetch(url)
  if (!response.ok) {
    throw new ApiClientError(response.status, 'Health check failed')
  }
  return response.json()
}

/**
 * API info
 */
export async function getApiInfo(): Promise<{
  name: string
  version: string
  description: string
  endpoints: Record<string, string>
}> {
  const url = `${env.apiUrl}/`
  const response = await fetch(url)
  if (!response.ok) {
    throw new ApiClientError(response.status, 'Failed to get API info')
  }
  return response.json()
}

