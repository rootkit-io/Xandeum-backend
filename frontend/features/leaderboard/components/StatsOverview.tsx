'use client'

import { LeaderboardStats } from '@/types/api'
import { StatsCard } from './StatsCard'
import { FaCoins, FaServer, FaChartLine, FaTrophy } from 'react-icons/fa'

interface StatsOverviewProps {
  stats?: LeaderboardStats | null
  isLoading?: boolean
}

export function StatsOverview({ stats, isLoading }: StatsOverviewProps) {
  if (isLoading || !stats) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="glass rounded-2xl p-5 h-[120px]"
          >
            <div className="h-3 w-20 skeleton rounded mb-3" />
            <div className="h-6 w-24 skeleton rounded" />
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <StatsCard
        title="Total Credits"
        value={stats.totalCredits}
        icon={<FaCoins className="w-4 h-4" />}
        delay={0}
        formatValue={(val) => val.toLocaleString()}
      />
      <StatsCard
        title="Total Pods"
        value={stats.totalPods}
        icon={<FaServer className="w-4 h-4" />}
        delay={0.05}
      />
      <StatsCard
        title="Average Credits"
        value={stats.averageCredits}
        icon={<FaChartLine className="w-4 h-4" />}
        delay={0.1}
        formatValue={(val) => Math.round(val).toLocaleString()}
      />
      <StatsCard
        title="Top Pod"
        value={stats.topPodCredits}
        icon={<FaTrophy className="w-4 h-4" />}
        delay={0.15}
        formatValue={(val) => val.toLocaleString()}
      />
    </div>
  )
}
