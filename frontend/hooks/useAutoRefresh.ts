/**
 * Auto-refresh hook with countdown timer
 */
import { useState, useEffect, useCallback } from 'react'

interface UseAutoRefreshOptions {
  intervalMs: number
  onRefresh: () => void | Promise<void>
  enabled?: boolean
}

interface UseAutoRefreshReturn {
  secondsUntilRefresh: number
  isRefreshing: boolean
  isPaused: boolean
  pause: () => void
  resume: () => void
  refreshNow: () => Promise<void>
}

export function useAutoRefresh({
  intervalMs,
  onRefresh,
  enabled = true,
}: UseAutoRefreshOptions): UseAutoRefreshReturn {
  const [secondsUntilRefresh, setSecondsUntilRefresh] = useState(
    Math.floor(intervalMs / 1000)
  )
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isPaused, setIsPaused] = useState(false)

  const refreshNow = useCallback(async () => {
    setIsRefreshing(true)
    try {
      await onRefresh()
    } finally {
      setIsRefreshing(false)
      setSecondsUntilRefresh(Math.floor(intervalMs / 1000))
    }
  }, [onRefresh, intervalMs])

  const pause = useCallback(() => setIsPaused(true), [])
  const resume = useCallback(() => setIsPaused(false), [])

  useEffect(() => {
    if (!enabled || isPaused) return

    const countdown = setInterval(() => {
      setSecondsUntilRefresh((prev) => {
        if (prev <= 1) {
          // Trigger refresh
          refreshNow()
          return Math.floor(intervalMs / 1000)
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(countdown)
  }, [enabled, isPaused, intervalMs, refreshNow])

  return {
    secondsUntilRefresh,
    isRefreshing,
    isPaused,
    pause,
    resume,
    refreshNow,
  }
}

/**
 * Format seconds to mm:ss
 */
export function formatCountdown(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}
