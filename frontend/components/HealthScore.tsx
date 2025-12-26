'use client'

import type { HealthMetrics } from '@/lib/healthScore'
import { getHealthColor, getHealthBgColor, getHealthLabel } from '@/lib/healthScore'

interface HealthScoreProps {
  metrics: HealthMetrics
  className?: string
}

export function HealthScore({ metrics, className = '' }: HealthScoreProps) {
  return (
    <div className={`space-y-4 ${className}`}>
      {/* Overall Score */}
      <div className="text-center">
        <div className="relative inline-flex items-center justify-center">
          <svg className="h-32 w-32 -rotate-90 transform">
            <circle
              cx="64"
              cy="64"
              r="56"
              stroke="currentColor"
              strokeWidth="8"
              fill="none"
              className="text-muted/30"
            />
            <circle
              cx="64"
              cy="64"
              r="56"
              stroke="currentColor"
              strokeWidth="8"
              fill="none"
              strokeDasharray={`${(metrics.overallScore / 100) * 352} 352`}
              className={getHealthColor(metrics.overallScore)}
            />
          </svg>
          <div className="absolute flex flex-col items-center">
            <span className={`text-3xl font-bold ${getHealthColor(metrics.overallScore)}`}>
              {metrics.overallScore}
            </span>
            <span className="text-xs text-muted-foreground">
              {getHealthLabel(metrics.overallScore)}
            </span>
          </div>
        </div>
      </div>

      {/* Score Breakdown */}
      <div className="space-y-3">
        <ScoreBar
          label="Availability"
          score={metrics.availabilityScore}
          description={`${metrics.onlineNodes}/${metrics.totalNodes} nodes online`}
          weight="40%"
        />
        <ScoreBar
          label="Version Health"
          score={metrics.versionHealthScore}
          description={`Nodes on ${metrics.latestVersion}`}
          weight="35%"
        />
        <ScoreBar
          label="Distribution"
          score={metrics.distributionScore}
          description={`${metrics.uniqueCountries} unique regions`}
          weight="25%"
        />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-2 pt-2 text-sm">
        <div className="rounded-lg bg-muted/50 p-2 text-center">
          <div className="text-lg font-semibold">{metrics.totalNodes}</div>
          <div className="text-muted-foreground">Total Nodes</div>
        </div>
        <div className="rounded-lg bg-muted/50 p-2 text-center">
          <div className="text-lg font-semibold text-yellow-500">
            {metrics.atRiskNodes}
          </div>
          <div className="text-muted-foreground">At Risk</div>
        </div>
      </div>
    </div>
  )
}

interface ScoreBarProps {
  label: string
  score: number
  description: string
  weight: string
}

function ScoreBar({ label, score, description, weight }: ScoreBarProps) {
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground">
          {score}% <span className="text-xs">({weight})</span>
        </span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-muted/30">
        <div
          className={`h-full rounded-full transition-all ${getHealthBgColor(score)}`}
          style={{ width: `${score}%` }}
        />
      </div>
      <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
    </div>
  )
}

interface HealthBadgeProps {
  score: number
  size?: 'sm' | 'md' | 'lg'
}

export function HealthBadge({ score, size = 'md' }: HealthBadgeProps) {
  const sizeClasses = {
    sm: 'h-6 w-6 text-xs',
    md: 'h-8 w-8 text-sm',
    lg: 'h-10 w-10 text-base',
  }

  return (
    <div
      className={`inline-flex items-center justify-center rounded-full font-bold ${sizeClasses[size]} ${getHealthBgColor(score)} text-white`}
      title={`Network Health: ${getHealthLabel(score)}`}
    >
      {score}
    </div>
  )
}
