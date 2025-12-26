/**
 * Alerts API functions
 * Moved to features/alerts structure
 */

import { get, post, patch, del } from '@/lib/api/client'
import type {
  Alert,
  AlertsResponse,
  AlertNotificationsResponse,
  CreateAlertRequest,
  UpdateAlertRequest,
  MarkNotificationsReadRequest,
} from '@/types/api'

/**
 * Get all alerts
 */
export async function getAlerts(params?: {
  activeOnly?: boolean
}): Promise<AlertsResponse> {
  return get<AlertsResponse>('/alerts', params)
}

/**
 * Create a new alert
 */
export async function createAlert(
  data: CreateAlertRequest
): Promise<Alert> {
  return post<Alert>('/alerts', data)
}

/**
 * Get alert notifications
 */
export async function getAlertNotifications(params?: {
  alertId?: string
  unreadOnly?: boolean
  limit?: number
}): Promise<AlertNotificationsResponse> {
  return get<AlertNotificationsResponse>('/alerts/notifications', params)
}

/**
 * Mark notifications as read
 */
export async function markNotificationsRead(
  data: MarkNotificationsReadRequest
): Promise<{
  message: string
  count: number
}> {
  return post('/alerts/notifications/read', data)
}

/**
 * Manually trigger alert check
 */
export async function checkAlerts(): Promise<{
  message: string
  totalChecked: number
  triggeredCount: number
  triggered: Array<{
    alertId: string
    pnodeId: string
    triggered: boolean
    currentValue: string
    message: string
  }>
}> {
  return post('/alerts/check')
}

/**
 * Get alert details
 */
export async function getAlert(id: string): Promise<Alert> {
  return get<Alert>(`/alerts/${id}`)
}

/**
 * Update an alert
 */
export async function updateAlert(
  id: string,
  data: UpdateAlertRequest
): Promise<Alert> {
  return patch<Alert>(`/alerts/${id}`, data)
}

/**
 * Delete an alert
 */
export async function deleteAlert(id: string): Promise<{
  message: string
  id: string
}> {
  return del(`/alerts/${id}`)
}

/**
 * Toggle alert active status
 */
export async function toggleAlert(id: string): Promise<{
  message: string
  alert: Alert
}> {
  return post(`/alerts/${id}/toggle`)
}


