'use client'

import type { Badge } from '@/lib/badges'

interface BadgeDisplayProps {
  badges: Badge[]
  size?: 'sm' | 'md' | 'lg'
  showLabels?: boolean
  maxDisplay?: number
  className?: string
}

export function BadgeDisplay({
  badges,
  size = 'md',
  showLabels = false,
  maxDisplay,
  className = '',
}: BadgeDisplayProps) {
  const displayBadges = maxDisplay ? badges.slice(0, maxDisplay) : badges
  const remaining = maxDisplay && badges.length > maxDisplay ? badges.length - maxDisplay : 0

  const sizeClasses = {
    sm: 'text-xs px-1.5 py-0.5',
    md: 'text-sm px-2 py-1',
    lg: 'text-base px-3 py-1.5',
  }

  const iconSizes = {
    sm: 'text-sm',
    md: 'text-base',
    lg: 'text-lg',
  }

  if (badges.length === 0) {
    return null
  }

  return (
    <div className={`flex flex-wrap gap-1.5 ${className}`}>
      {displayBadges.map((badge) => (
        <span
          key={badge.type}
          className={`inline-flex items-center gap-1 rounded-md border ${badge.color} ${sizeClasses[size]}`}
          title={badge.description}
        >
          <span className={iconSizes[size]}>{badge.icon}</span>
          {showLabels && <span className="font-medium">{badge.name}</span>}
        </span>
      ))}
      {remaining > 0 && (
        <span
          className={`inline-flex items-center rounded-md border border-border bg-muted/50 text-muted-foreground ${sizeClasses[size]}`}
        >
          +{remaining}
        </span>
      )}
    </div>
  )
}

interface BadgeListProps {
  badges: Badge[]
  className?: string
}

export function BadgeList({ badges, className = '' }: BadgeListProps) {
  if (badges.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">No badges earned yet</p>
    )
  }

  return (
    <div className={`space-y-2 ${className}`}>
      {badges.map((badge) => (
        <div
          key={badge.type}
          className={`flex items-start gap-3 rounded-lg border p-3 ${badge.color}`}
        >
          <span className="text-2xl">{badge.icon}</span>
          <div>
            <h4 className="font-semibold">{badge.name}</h4>
            <p className="text-sm opacity-80">{badge.description}</p>
          </div>
        </div>
      ))}
    </div>
  )
}
