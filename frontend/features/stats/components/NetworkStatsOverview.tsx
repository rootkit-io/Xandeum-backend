'use client'

import { NetworkStats } from '@/types/api'
import { StatsCard } from '@/features/leaderboard/components/StatsCard'
import { FaServer, FaHdd, FaMemory, FaMicrochip, FaUsers } from 'react-icons/fa'

interface NetworkStatsOverviewProps {
  stats: NetworkStats
  isLoading?: boolean
}

export function NetworkStatsOverview({
  stats,
  isLoading,
}: NetworkStatsOverviewProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="glass rounded-2xl p-6 h-32 animate-pulse"
          />
        ))}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      <StatsCard
        title="Total pNodes"
        value={stats.totalPNodes}
        icon={<FaServer className="w-5 h-5" />}
        delay={0}
      />
      <StatsCard
        title="Online pNodes"
        value={stats.onlinePNodes}
        icon={<FaUsers className="w-5 h-5" />}
        delay={0.1}
        change={stats.onlinePNodes - stats.offlinePNodes}
        changeLabel="vs offline"
      />
      <StatsCard
        title="Total Storage"
        value={stats.totalStorage}
        icon={<FaHdd className="w-5 h-5" />}
        delay={0.2}
        formatValue={(val) => `${val.toFixed(1)} GB`}
      />
      <StatsCard
        title="Used Storage"
        value={stats.usedStorage}
        icon={<FaHdd className="w-5 h-5" />}
        delay={0.3}
        formatValue={(val) => `${val.toFixed(1)} GB`}
      />
      <StatsCard
        title="Avg CPU Usage"
        value={stats.averageCpuUsage}
        icon={<FaMicrochip className="w-5 h-5" />}
        delay={0.4}
        formatValue={(val) => `${val.toFixed(1)}%`}
      />
      <StatsCard
        title="Avg Memory Usage"
        value={stats.averageMemoryUsage}
        icon={<FaMemory className="w-5 h-5" />}
        delay={0.5}
        formatValue={(val) => `${val.toFixed(1)}%`}
      />
      <StatsCard
        title="Avg Peers"
        value={stats.averagePeersCount}
        icon={<FaUsers className="w-5 h-5" />}
        delay={0.6}
        formatValue={(val) => val.toFixed(1)}
      />
      <StatsCard
        title="Total Files"
        value={stats.totalFilesCount}
        icon={<FaHdd className="w-5 h-5" />}
        delay={0.7}
        formatValue={(val) => val.toLocaleString()}
      />
    </div>
  )
}


