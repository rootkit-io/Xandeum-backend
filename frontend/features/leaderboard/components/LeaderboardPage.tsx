'use client'

import { useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import * as leaderboardApi from '../apis'
import { GlassCard } from './GlassCard'
import { FaDatabase, FaServer, FaMedal, FaGlobe, FaLock, FaHeart } from 'react-icons/fa'
import { RefreshTimer } from '@/components/RefreshTimer'
import { ExportButton } from '@/components/ExportButton'
import { BadgeDisplay } from '@/components/BadgeDisplay'
import { HealthBadge } from '@/components/HealthScore'
import { calculateHealthMetrics } from '@/lib/healthScore'
import { getNodeBadges } from '@/lib/badges'
import type { RawPNode } from '@/lib/prpc'

export function LeaderboardPage() {
  const [sortBy, setSortBy] = useState<'storage_committed' | 'uptime' | 'observation_count'>('storage_committed')
  const queryClient = useQueryClient()
  
  const { data: rankingData, isLoading: rankingLoading, refetch: refetchRanking } = useQuery({
    queryKey: ['ranking', sortBy],
    queryFn: () => leaderboardApi.getRanking({ sort: sortBy, limit: 50 }),
    staleTime: 60000,
  })

  const { data: statsData, refetch: refetchStats } = useQuery({
    queryKey: ['leaderboard-stats'],
    queryFn: () => leaderboardApi.getNetworkStats(),
    staleTime: 30000,
  })

  // Calculate health metrics from stats
  const healthScore = useMemo(() => {
    if (!statsData) return null
    // Create minimal nodes array for health calculation
    const nodes: RawPNode[] = Array(statsData.total_pnodes || 0).fill(null).map(() => ({
      pubkey: '',
      address: '',
      version: '0.8.0',
      storage_committed: 0,
      storage_used: 0,
      storage_usage_percent: 0,
      uptime: 0,
      last_seen_timestamp: 0,
      is_public: true,
      rpc_port: 6000,
    }))
    return calculateHealthMetrics(nodes)
  }, [statsData])

  // Get raw nodes for export
  const exportNodes = useMemo(() => {
    return rankingData?.ranking?.map(node => ({
      pubkey: node.pubkey,
      address: node.address || '',
      version: node.version || '',
      storage_committed: node.storage_committed || 0,
      storage_used: 0,
      storage_usage_percent: 0,
      uptime: (node.uptime_days || 0) * 86400,
      last_seen_timestamp: Date.now() / 1000,
      is_public: node.is_public || false,
      rpc_port: 6000,
    } as RawPNode)) || []
  }, [rankingData])

  const handleRefresh = async () => {
    await Promise.all([refetchRanking(), refetchStats()])
  }

  const formatStorage = (bytes: number | null) => {
    if (!bytes) return '0 GB'
    const gb = bytes / 1e9
    if (gb >= 1000) return `${(gb / 1000).toFixed(1)} TB`
    return `${gb.toFixed(0)} GB`
  }

  const getRankIcon = (rank: number) => {
    if (rank === 1) return '🥇'
    if (rank === 2) return '🥈'
    if (rank === 3) return '🥉'
    return `#${rank}`
  }

  const getRankColor = (rank: number) => {
    if (rank === 1) return 'from-yellow-500/20 to-yellow-600/10 border-yellow-500/30'
    if (rank === 2) return 'from-gray-400/20 to-gray-500/10 border-gray-400/30'
    if (rank === 3) return 'from-amber-600/20 to-amber-700/10 border-amber-600/30'
    return ''
  }

  return (
    <div className="min-h-screen p-4 md:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
        className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
      >
        <div className="flex items-center gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold text-white flex items-center gap-2">
              <FaMedal className="text-yellow-400" />
              Storage Ranking
            </h1>
            <p className="text-white/50 text-sm mt-1">
              pNodes ranked by storage committed to the network
            </p>
          </div>
          {healthScore && (
            <HealthBadge score={healthScore.overallScore} size="lg" />
          )}
        </div>
        <div className="flex items-center gap-3">
          <RefreshTimer
            intervalMs={60000}
            onRefresh={handleRefresh}
          />
          <ExportButton nodes={exportNodes} />
        </div>
      </motion.div>

      {/* Stats Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <GlassCard className="p-4 text-center">
          <FaServer className="w-6 h-6 text-blue-400 mx-auto mb-2" />
          <p className="text-2xl font-bold text-white">{statsData?.total_pnodes || 0}</p>
          <p className="text-xs text-white/50">Total pNodes</p>
        </GlassCard>
        <GlassCard className="p-4 text-center">
          <FaDatabase className="w-6 h-6 text-purple-400 mx-auto mb-2" />
          <p className="text-2xl font-bold text-white">
            {statsData?.total_storage_committed_formatted || '0'}
          </p>
          <p className="text-xs text-white/50">Total Committed</p>
        </GlassCard>
        <GlassCard className="p-4 text-center">
          <FaGlobe className="w-6 h-6 text-green-400 mx-auto mb-2" />
          <p className="text-2xl font-bold text-white">{statsData?.public_pnodes || 0}</p>
          <p className="text-xs text-white/50">Public pNodes</p>
        </GlassCard>
        <GlassCard className="p-4 text-center">
          <FaLock className="w-6 h-6 text-yellow-400 mx-auto mb-2" />
          <p className="text-2xl font-bold text-white">{statsData?.private_pnodes || 0}</p>
          <p className="text-xs text-white/50">Private pNodes</p>
        </GlassCard>
      </div>

      {/* Sort Options */}
      <div className="flex gap-2">
        {[
          { key: 'storage_committed', label: 'Storage' },
          { key: 'uptime', label: 'Uptime' },
          { key: 'observation_count', label: 'Observations' },
        ].map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setSortBy(key as typeof sortBy)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              sortBy === key
                ? 'glass-strong text-white'
                : 'glass text-white/60 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Top 3 Podium */}
      {rankingData?.ranking && rankingData.ranking.length >= 3 && (
        <div className="grid grid-cols-3 gap-4">
          {/* 2nd Place */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <GlassCard className={`p-6 text-center bg-gradient-to-br ${getRankColor(2)} border`}>
              <div className="text-4xl mb-2">🥈</div>
              <p className="font-mono text-sm text-white/80 mb-1">
                {rankingData.ranking[1]?.pubkey.slice(0, 8)}...
              </p>
              <p className="text-2xl font-bold text-white">
                {formatStorage(rankingData.ranking[1]?.storage_committed)}
              </p>
            </GlassCard>
          </motion.div>

          {/* 1st Place */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0 }}
            className="transform scale-110"
          >
            <GlassCard className={`p-6 text-center bg-gradient-to-br ${getRankColor(1)} border`}>
              <div className="text-5xl mb-2">🥇</div>
              <p className="font-mono text-sm text-white/80 mb-1">
                {rankingData.ranking[0]?.pubkey.slice(0, 8)}...
              </p>
              <p className="text-3xl font-bold text-white">
                {formatStorage(rankingData.ranking[0]?.storage_committed)}
              </p>
            </GlassCard>
          </motion.div>

          {/* 3rd Place */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <GlassCard className={`p-6 text-center bg-gradient-to-br ${getRankColor(3)} border`}>
              <div className="text-4xl mb-2">🥉</div>
              <p className="font-mono text-sm text-white/80 mb-1">
                {rankingData.ranking[2]?.pubkey.slice(0, 8)}...
              </p>
              <p className="text-2xl font-bold text-white">
                {formatStorage(rankingData.ranking[2]?.storage_committed)}
              </p>
            </GlassCard>
          </motion.div>
        </div>
      )}

      {/* Full Ranking Table */}
      <GlassCard>
        {rankingLoading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-white"></div>
          </div>
        ) : rankingData?.ranking && rankingData.ranking.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-white/50 text-left text-sm border-b border-white/10">
                  <th className="pb-3 pr-4">Rank</th>
                  <th className="pb-3 pr-4">Pubkey</th>
                  <th className="pb-3 pr-4">Storage</th>
                  <th className="pb-3 pr-4">Uptime</th>
                  <th className="pb-3 pr-4">Version</th>
                  <th className="pb-3 pr-4">Badges</th>
                  <th className="pb-3">Public</th>
                </tr>
              </thead>
              <tbody>
                {rankingData.ranking.map((node, index) => (
                  <motion.tr
                    key={node.pubkey}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.02 }}
                    className="border-b border-white/5 hover:bg-white/5 transition-colors"
                  >
                    <td className="py-3 pr-4">
                      <span className="font-medium text-white">
                        {getRankIcon(node.rank || index + 1)}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      <span className="font-mono text-white/80">
                        {node.pubkey.slice(0, 12)}...{node.pubkey.slice(-6)}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      <span className="font-semibold text-white">
                        {formatStorage(node.storage_committed)}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-white/70">
                      {node.uptime_days?.toFixed(1) || 0} days
                    </td>
                    <td className="py-3 pr-4 text-white/70 font-mono text-sm">
                      {node.version || '—'}
                    </td>
                    <td className="py-3 pr-4">
                      <BadgeDisplay
                        badges={getNodeBadges(
                          {
                            pubkey: node.pubkey,
                            address: node.address || '',
                            version: node.version || '',
                            storage_committed: node.storage_committed || 0,
                            storage_used: 0,
                            storage_usage_percent: 0,
                            uptime: (node.uptime_days || 0) * 86400,
                            last_seen_timestamp: Date.now() / 1000,
                            is_public: node.is_public || false,
                            rpc_port: 6000,
                          },
                          exportNodes
                        )}
                        size="sm"
                        maxDisplay={3}
                      />
                    </td>
                    <td className="py-3">
                      {node.is_public ? (
                        <FaGlobe className="w-4 h-4 text-green-400" />
                      ) : (
                        <FaLock className="w-4 h-4 text-yellow-400" />
                      )}
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-12">
            <p className="text-white/60">No ranking data available</p>
          </div>
        )}
      </GlassCard>
    </div>
  )
}
