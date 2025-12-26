'use client'

import { useState } from 'react'
import { useAutoRefresh, formatCountdown } from '@/hooks/useAutoRefresh'

interface RefreshTimerProps {
  intervalMs: number
  onRefresh: () => void | Promise<void>
  className?: string
}

export function RefreshTimer({
  intervalMs,
  onRefresh,
  className = '',
}: RefreshTimerProps) {
  const [enabled, setEnabled] = useState(true)

  const {
    secondsUntilRefresh,
    isRefreshing,
    isPaused,
    pause,
    resume,
    refreshNow,
  } = useAutoRefresh({
    intervalMs,
    onRefresh,
    enabled,
  })

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {/* Countdown display */}
      <div className="flex items-center gap-1.5 text-sm">
        <div
          className={`h-2 w-2 rounded-full ${
            isRefreshing
              ? 'animate-pulse bg-blue-500'
              : isPaused
                ? 'bg-yellow-500'
                : 'bg-green-500'
          }`}
        />
        <span className="text-muted-foreground">
          {isRefreshing ? (
            'Refreshing...'
          ) : isPaused ? (
            'Paused'
          ) : (
            <>Next refresh: {formatCountdown(secondsUntilRefresh)}</>
          )}
        </span>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-1">
        {/* Pause/Resume button */}
        <button
          onClick={isPaused ? resume : pause}
          className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          title={isPaused ? 'Resume auto-refresh' : 'Pause auto-refresh'}
        >
          {isPaused ? (
            <svg
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          ) : (
            <svg
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          )}
        </button>

        {/* Refresh now button */}
        <button
          onClick={refreshNow}
          disabled={isRefreshing}
          className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors disabled:opacity-50"
          title="Refresh now"
        >
          <svg
            className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
        </button>

        {/* Toggle auto-refresh */}
        <button
          onClick={() => setEnabled(!enabled)}
          className={`rounded-md px-2 py-1 text-xs font-medium transition-colors ${
            enabled
              ? 'bg-green-500/20 text-green-500 hover:bg-green-500/30'
              : 'bg-muted text-muted-foreground hover:bg-muted/80'
          }`}
          title={enabled ? 'Disable auto-refresh' : 'Enable auto-refresh'}
        >
          {enabled ? 'AUTO' : 'MANUAL'}
        </button>
      </div>
    </div>
  )
}
