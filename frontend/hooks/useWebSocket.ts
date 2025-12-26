/**
 * WebSocket hook for real-time updates
 */

import { useEffect, useRef, useState, useCallback } from 'react'
import { getWebSocketClient, type WebSocketClient } from '@/lib/websocket'
import { env } from '@/lib/env'
import type { WebSocketMessageType, AlertTriggeredData } from '@/types/api'
import { useQueryClient } from '@tanstack/react-query'
import { alertsKeys } from './useAlerts'
import { pnodesKeys } from './usePNodes'
import { statsKeys } from './useStats'

export interface UseWebSocketOptions {
  autoConnect?: boolean
  onAlertTriggered?: (data: AlertTriggeredData) => void
  onConnected?: () => void
  onError?: (error: any) => void
}

/**
 * Hook for WebSocket real-time updates
 */
export function useWebSocket(options: UseWebSocketOptions = {}) {
  const {
    autoConnect = true,
    onAlertTriggered,
    onConnected,
    onError,
  } = options

  const queryClient = useQueryClient()
  const wsClientRef = useRef<WebSocketClient | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const [clientCount, setClientCount] = useState<number | null>(null)

  // Initialize WebSocket client
  useEffect(() => {
    if (!wsClientRef.current) {
      wsClientRef.current = getWebSocketClient()
    }

    const client = wsClientRef.current

    // Set up event handlers
    const unsubscribeConnected = client.on('connected', (data) => {
      setIsConnected(true)
      setClientCount(data.clientCount || null)
      onConnected?.()
    })

    const unsubscribeClientCount = client.on('client_count', (data) => {
      setClientCount(data.count || null)
    })

    const unsubscribeAlertTriggered = client.on(
      'alert_triggered',
      (data: AlertTriggeredData) => {
        // Invalidate queries to refetch latest data
        queryClient.invalidateQueries({ queryKey: alertsKeys.notifications() })
        queryClient.invalidateQueries({ queryKey: alertsKeys.lists() })
        queryClient.invalidateQueries({ queryKey: pnodesKeys.detail(data.pnodeId) })
        queryClient.invalidateQueries({ queryKey: statsKeys.network() })

        onAlertTriggered?.(data)
      }
    )

    const unsubscribeError = client.on('error', (data) => {
      onError?.(data)
    })

    // Connect if auto-connect is enabled and WebSocket is enabled in env
    if (autoConnect && env.enableWebSocket && !client.isConnected) {
      client.connect()
    }

    // Cleanup
    return () => {
      unsubscribeConnected()
      unsubscribeClientCount()
      unsubscribeAlertTriggered()
      unsubscribeError()
    }
  }, [autoConnect, onAlertTriggered, onConnected, onError, queryClient])

  // Update connection status
  useEffect(() => {
    if (!wsClientRef.current) return

    const checkConnection = () => {
      setIsConnected(wsClientRef.current?.isConnected || false)
    }

    // Check initially and periodically
    checkConnection()
    const interval = setInterval(checkConnection, 1000)

    return () => clearInterval(interval)
  }, [])

  // Manual connect/disconnect functions
  const connect = useCallback(() => {
    wsClientRef.current?.connect()
  }, [])

  const disconnect = useCallback(() => {
    wsClientRef.current?.disconnect()
    setIsConnected(false)
  }, [])

  const send = useCallback((type: string, data?: any) => {
    wsClientRef.current?.send(type, data)
  }, [])

  const ping = useCallback(() => {
    wsClientRef.current?.ping()
  }, [])

  return {
    isConnected,
    clientCount,
    connect,
    disconnect,
    send,
    ping,
  }
}

