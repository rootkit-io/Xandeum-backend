'use client'

import { motion } from 'framer-motion'
import { LeaderboardEntry } from '@/types/api'
import { GlassCard } from './GlassCard'

interface LeaderboardTableProps {
  data: LeaderboardEntry[]
  isLoading?: boolean
  onSelect?: (entry: LeaderboardEntry) => void
  selectedId?: string | null
}

export function LeaderboardTable({
  data,
  isLoading,
  onSelect,
  selectedId,
}: LeaderboardTableProps) {
  const getRankBadge = (rank: number) => {
    if (rank === 1) return '🥇'
    if (rank === 2) return '🥈'
    if (rank === 3) return '🥉'
    return `#${rank}`
  }

  const getRankStyle = (rank: number) => {
    if (rank === 1) return 'text-amber-400'
    if (rank === 2) return 'text-slate-300'
    if (rank === 3) return 'text-orange-400'
    return 'text-white/70'
  }

  const getStatusStyle = (status: string) => {
    switch (status) {
      case 'online':
        return 'status-online'
      case 'offline':
        return 'status-offline'
      default:
        return 'status-unknown'
    }
  }

  if (isLoading) {
    return (
      <GlassCard className="overflow-hidden">
        <div className="p-6 border-b border-white/10">
          <div className="h-7 w-48 skeleton rounded mb-2" />
          <div className="h-4 w-32 skeleton rounded" />
        </div>
        <div className="p-4 space-y-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-14 skeleton rounded-lg" />
          ))}
        </div>
      </GlassCard>
    )
  }

  if (!data || data.length === 0) {
    return (
      <GlassCard className="overflow-hidden">
        <div className="p-6 border-b border-white/10">
          <h2 className="text-xl font-semibold text-white">Credits Leaderboard</h2>
          <p className="text-sm text-white/50 mt-1">Top performers by credits</p>
        </div>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <p className="text-white/60 text-base mb-1">No data available</p>
            <p className="text-white/40 text-sm">The leaderboard is empty</p>
          </div>
        </div>
      </GlassCard>
    )
  }

  return (
    <GlassCard className="overflow-hidden p-0">
      <div className="p-5 border-b border-white/10">
        <h2 className="text-xl font-semibold text-white">Credits Leaderboard</h2>
        <p className="text-sm text-white/50 mt-0.5">Top performers by credits</p>
      </div>
      <div className="overflow-x-auto glass-scrollbar max-h-[600px]">
        <table className="w-full">
          <thead className="sticky top-0 bg-black/40 backdrop-blur-sm">
            <tr className="border-b border-white/10">
              <th className="text-left px-5 py-3 text-xs font-medium text-white/50 uppercase tracking-wider">
                Rank
              </th>
              <th className="text-left px-5 py-3 text-xs font-medium text-white/50 uppercase tracking-wider">
                Pubkey
              </th>
              <th className="text-right px-5 py-3 text-xs font-medium text-white/50 uppercase tracking-wider">
                Credits
              </th>
              <th className="text-right px-5 py-3 text-xs font-medium text-white/50 uppercase tracking-wider">
                Change
              </th>
              <th className="text-right px-5 py-3 text-xs font-medium text-white/50 uppercase tracking-wider">
                Uptime
              </th>
              <th className="text-center px-5 py-3 text-xs font-medium text-white/50 uppercase tracking-wider">
                Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {data.map((entry, index) => (
              <motion.tr
                key={entry.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.2, delay: Math.min(index * 0.02, 0.3) }}
                onClick={() => onSelect?.(entry)}
                className={`table-row-hover cursor-pointer transition-colors duration-150 ${
                  selectedId === entry.id 
                    ? 'bg-indigo-500/10 border-l-2 border-l-indigo-400' 
                    : 'border-l-2 border-l-transparent'
                }`}
              >
                <td className="px-5 py-4">
                  <span className={`text-base font-semibold ${getRankStyle(entry.rank)}`}>
                    {getRankBadge(entry.rank)}
                  </span>
                </td>
                <td className="px-5 py-4">
                  <div 
                    className="font-mono text-sm text-white/80 truncate max-w-[140px]" 
                    title={entry.pubkey}
                  >
                    {entry.pubkey.slice(0, 8)}...{entry.pubkey.slice(-6)}
                  </div>
                </td>
                <td className="px-5 py-4 text-right">
                  <span className="font-semibold text-white tabular-nums">
                    {entry.credits.toLocaleString()}
                  </span>
                </td>
                <td className="px-5 py-4 text-right">
                  {entry.creditsChange !== null && (
                    <span
                      className={`font-medium tabular-nums ${
                        entry.creditsChange > 0
                          ? 'text-emerald-400'
                          : entry.creditsChange < 0
                            ? 'text-red-400'
                            : 'text-white/40'
                      }`}
                    >
                      {entry.creditsChange > 0 && '+'}
                      {entry.creditsChange.toLocaleString()}
                    </span>
                  )}
                </td>
                <td className="px-5 py-4 text-right">
                  <span className="text-white/60 tabular-nums">
                    {entry.uptimePercentage !== null 
                      ? `${entry.uptimePercentage.toFixed(1)}%`
                      : '—'
                    }
                  </span>
                </td>
                <td className="px-5 py-4">
                  <div className="flex items-center justify-center">
                    <span
                      className={`w-2 h-2 rounded-full ${getStatusStyle(entry.status)}`}
                    />
                  </div>
                </td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
    </GlassCard>
  )
}
