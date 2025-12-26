/**
 * WebSocket client for real-time updates
 */

import { env } from './env'
import type {
  WebSocketMessage,
  WebSocketMessageType,
  AlertTriggeredData,
} from '@/types/api'

export type WebSocketEventHandler = (data: any) => void

export class WebSocketClient {
  private ws: WebSocket | null = null
  private reconnectAttempts = 0
  private maxReconnectAttempts = env.wsMaxReconnectAttempts
  private reconnectDelay = env.wsReconnectDelay
  private eventHandlers: Map<WebSocketMessageType, Set<WebSocketEventHandler>> =
    new Map()
  private isConnecting = false

  constructor(private url: string = '') {
    if (!url) {
      // Use WebSocket URL from env configuration
      this.url = env.wsUrl
    }
  }

  /**
   * Connect to WebSocket server
   */
  connect(): void {
    if (this.ws?.readyState === WebSocket.OPEN || this.isConnecting) {
      return
    }

    this.isConnecting = true

    try {
      this.ws = new WebSocket(this.url)

      this.ws.onopen = () => {
        this.isConnecting = false
        this.reconnectAttempts = 0
        console.log('WebSocket connected')
      }

      this.ws.onmessage = (event) => {
        try {
          const message: WebSocketMessage = JSON.parse(event.data)
          this.handleMessage(message)
        } catch (error) {
          console.error('Failed to parse WebSocket message:', error)
        }
      }

      this.ws.onerror = (error) => {
        this.isConnecting = false
        console.error('WebSocket error:', error)
        this.emit('error', { message: 'WebSocket connection error' })
      }

      this.ws.onclose = () => {
        this.isConnecting = false
        console.log('WebSocket disconnected')
        this.attemptReconnect()
      }
    } catch (error) {
      this.isConnecting = false
      console.error('Failed to create WebSocket:', error)
      this.attemptReconnect()
    }
  }

  /**
   * Disconnect from WebSocket server
   */
  disconnect(): void {
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
    this.reconnectAttempts = this.maxReconnectAttempts // Prevent reconnection
  }

  /**
   * Send a message to the server
   */
  send(type: string, data?: any): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, ...(data && { data }) }))
    } else {
      console.warn('WebSocket is not connected. Message not sent:', type)
    }
  }

  /**
   * Subscribe to a message type
   */
  on(type: WebSocketMessageType, handler: WebSocketEventHandler): () => void {
    if (!this.eventHandlers.has(type)) {
      this.eventHandlers.set(type, new Set())
    }
    this.eventHandlers.get(type)!.add(handler)

    // Return unsubscribe function
    return () => {
      this.off(type, handler)
    }
  }

  /**
   * Unsubscribe from a message type
   */
  off(type: WebSocketMessageType, handler: WebSocketEventHandler): void {
    const handlers = this.eventHandlers.get(type)
    if (handlers) {
      handlers.delete(handler)
    }
  }

  /**
   * Emit event to all handlers
   */
  private emit(type: WebSocketMessageType, data: any): void {
    const handlers = this.eventHandlers.get(type)
    if (handlers) {
      handlers.forEach((handler) => {
        try {
          handler(data)
        } catch (error) {
          console.error(`Error in WebSocket handler for ${type}:`, error)
        }
      })
    }
  }

  /**
   * Handle incoming message
   */
  private handleMessage(message: WebSocketMessage): void {
    this.emit(message.type, message.data)
  }

  /**
   * Attempt to reconnect with exponential backoff
   */
  private attemptReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('Max reconnection attempts reached')
      return
    }

    this.reconnectAttempts++
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1)

    setTimeout(() => {
      console.log(`Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`)
      this.connect()
    }, delay)
  }

  /**
   * Check if WebSocket is connected
   */
  get isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN
  }

  /**
   * Send ping to test connection
   */
  ping(): void {
    this.send('ping')
  }
}

// Singleton instance
let wsClient: WebSocketClient | null = null

export function getWebSocketClient(): WebSocketClient {
  if (!wsClient) {
    wsClient = new WebSocketClient()
  }
  return wsClient
}

