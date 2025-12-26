/**
 * TanStack Query hooks for Alerts
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import * as alertsApi from '@/lib/api/alerts'
import type {
  CreateAlertRequest,
  UpdateAlertRequest,
  MarkNotificationsReadRequest,
} from '@/types/api'

// Query keys
export const alertsKeys = {
  all: ['alerts'] as const,
  lists: () => [...alertsKeys.all, 'list'] as const,
  list: (params?: { activeOnly?: boolean }) =>
    [...alertsKeys.lists(), params] as const,
  details: () => [...alertsKeys.all, 'detail'] as const,
  detail: (id: string) => [...alertsKeys.details(), id] as const,
  notifications: (params?: any) =>
    [...alertsKeys.all, 'notifications', params] as const,
}

/**
 * Get all alerts
 */
export function useAlerts(params?: { activeOnly?: boolean }) {
  return useQuery({
    queryKey: alertsKeys.list(params),
    queryFn: () => alertsApi.getAlerts(params),
    staleTime: 30000,
  })
}

/**
 * Get alert details
 */
export function useAlert(id: string, enabled = true) {
  return useQuery({
    queryKey: alertsKeys.detail(id),
    queryFn: () => alertsApi.getAlert(id),
    enabled: enabled && !!id,
    staleTime: 30000,
  })
}

/**
 * Get alert notifications
 */
export function useAlertNotifications(params?: {
  alertId?: string
  unreadOnly?: boolean
  limit?: number
}) {
  return useQuery({
    queryKey: alertsKeys.notifications(params),
    queryFn: () => alertsApi.getAlertNotifications(params),
    staleTime: 10000, // 10 seconds - notifications change frequently
    refetchInterval: 30000, // Auto-refetch every 30 seconds
  })
}

/**
 * Create a new alert
 */
export function useCreateAlert() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateAlertRequest) => alertsApi.createAlert(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: alertsKeys.lists() })
    },
  })
}

/**
 * Update an alert
 */
export function useUpdateAlert() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateAlertRequest }) =>
      alertsApi.updateAlert(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: alertsKeys.detail(variables.id) })
      queryClient.invalidateQueries({ queryKey: alertsKeys.lists() })
    },
  })
}

/**
 * Delete an alert
 */
export function useDeleteAlert() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => alertsApi.deleteAlert(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: alertsKeys.lists() })
    },
  })
}

/**
 * Toggle alert active status
 */
export function useToggleAlert() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => alertsApi.toggleAlert(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: alertsKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: alertsKeys.lists() })
    },
  })
}

/**
 * Mark notifications as read
 */
export function useMarkNotificationsRead() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: MarkNotificationsReadRequest) =>
      alertsApi.markNotificationsRead(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: alertsKeys.notifications() })
    },
  })
}

/**
 * Manually trigger alert check
 */
export function useCheckAlerts() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => alertsApi.checkAlerts(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: alertsKeys.notifications() })
    },
  })
}

