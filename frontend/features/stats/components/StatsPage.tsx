'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  useNetworkStats,
  useNetworkSize,
  useStorageTrend,
  useNewNodes,
  useSnapshots,
} from '../queries'
import { useVersions } from '@/features/pnodes/queries'
import { GlassCard } from '@/features/leaderboard/components/GlassCard'
import { FaDatabase, FaServer, FaGlobe, FaClock, FaPlus, FaCamera } from 'react-icons/fa'

type Period = '24h' | '7d' | '30d' | '90d'

export function StatsPage() {
  const [period, setPeriod] = useState<Period>('7d')

  const { data: networkStats, isLoading: networkStatsLoading } = useNetworkStats()
  const { data: networkSize } = useNetworkSize({ period })
  const { data: storageTrend } = useStorageTrend({ period })
  const { data: versions } = useVersions()
  const { data: newNodes } = useNewNodes({ period })
  const { data: snapshots } = useSnapshots({ period })

  const formatBytes = (bytes: number) => {
    if (bytes >= 1e12) return `${(bytes / 1e12).toFixed(2)} TB`
    if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(2)} GB`
    return `${bytes} B`
  }

  return (
    <div className="min-h-screen p-4 md:p-8 space-y-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <h1 className="text-4xl font-bold text-white mb-2">Network Statistics</h1>
        <p className="text-white/60">Raw pRPC data · No invented metrics</p>
      </motion.div>

      {/* Network Stats Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <GlassCard className="p-6">
          <div className="flex items-center gap-3 mb-2">
            <FaServer className="w-5 h-5 text-blue-400" />
            <p className="text-sm text-white/50">Total pNodes</p>
          </div>
          <p className="text-3xl font-bold text-white">
            {networkStatsLoading ? '...' : networkStats?.total_pnodes || 0}
          </p>
        </GlassCard>
        
        <GlassCard className="p-6">
          <div className="flex items-center gap-3 mb-2">
            <FaGlobe className="w-5 h-5 text-green-400" />
            <p className="text-sm text-white/50">Public pNodes</p>
          </div>
          <p className="text-3xl font-bold text-white">
            {networkStatsLoading ? '...' : networkStats?.public_pnodes || 0}
          </p>
        </GlassCard>
        
        <GlassCard className="p-6">
          <div className="flex items-center gap-3 mb-2">
            <FaDatabase className="w-5 h-5 text-purple-400" />
            <p className="text-sm text-white/50">Storage Committed</p>
          </div>
          <p className="text-3xl font-bold text-white">
            {networkStatsLoading ? '...' : networkStats?.storage?.total_committed_formatted || '0'}
          </p>
        </GlassCard>
        
        <GlassCard className="p-6">
          <div className="flex items-center gap-3 mb-2">
            <FaClock className="w-5 h-5 text-yellow-400" />
            <p className="text-sm text-white/50">Avg Uptime</p>
          </div>
          <p className="text-3xl font-bold text-white">
            {networkStatsLoading ? '...' : `${networkStats?.average_uptime_days || 0} days`}
          </p>
        </GlassCard>
      </div>

      {/* Period Selector */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-white">Trends</h2>
        <div className="flex gap-2">
          {(['24h', '7d', '30d', '90d'] as Period[]).map((p) => (
            <motion.button
              key={p}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setPeriod(p)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                period === p
                  ? 'glass-strong text-white'
                  : 'glass text-white/60 hover:text-white'
              }`}
            >
              {p}
            </motion.button>
          ))}
        </div>
      </div>

      {/* Trends Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Network Size Chart */}
        <GlassCard className="p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <FaServer className="w-4 h-4" />
            pNode Count Over Time
          </h3>
          {networkSize?.data && networkSize.data.length > 0 ? (
            <div className="space-y-2">
              {networkSize.data.slice(-10).map((point, i) => (
                <div key={i} className="flex items-center justify-between text-sm">
                  <span className="text-white/60">
                    {new Date(point.timestamp).toLocaleDateString()}
                  </span>
                  <span className="text-white font-medium">{point.pnode_count} pNodes</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-white/50 text-center py-8">No data available</p>
          )}
        </GlassCard>

        {/* Storage Trend */}
        <GlassCard className="p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <FaDatabase className="w-4 h-4" />
            Storage Over Time
          </h3>
          {storageTrend?.data && storageTrend.data.length > 0 ? (
            <div className="space-y-2">
              {storageTrend.data.slice(-10).map((point, i) => (
                <div key={i} className="flex items-center justify-between text-sm">
                  <span className="text-white/60">
                    {new Date(point.timestamp).toLocaleDateString()}
                  </span>
                  <span className="text-white font-medium">{point.storage_committed_gb} GB</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-white/50 text-center py-8">No data available</p>
          )}
        </GlassCard>
      </div>

      {/* Version Distribution */}
      <GlassCard className="p-6">
        <h3 className="text-lg font-semibold text-white mb-4">Version Distribution</h3>
        {versions?.versions && versions.versions.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {versions.versions.map((v, i) => (
              <div key={i} className="glass-dark rounded-lg p-4">
                <p className="text-xl font-bold text-white">{v.version || 'unknown'}</p>
                <p className="text-sm text-white/60">
                  {v.count} nodes ({v.percentage}%)
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-white/50 text-center py-8">No version data</p>
        )}
      </GlassCard>

      {/* New Nodes */}
      <GlassCard className="p-6">
        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <FaPlus className="w-4 h-4" />
          New pNodes Discovered ({period})
        </h3>
        {newNodes?.recent && newNodes.recent.length > 0 ? (
          <div className="space-y-3">
            {newNodes.recent.slice(0, 10).map((node, i) => (
              <div
                key={i}
                className="flex items-center justify-between p-3 rounded-lg bg-white/5"
              >
                <div>
                  <p className="font-mono text-white">
                    {node.pubkey.slice(0, 12)}...{node.pubkey.slice(-8)}
                  </p>
                  <p className="text-xs text-white/50">
                    {new Date(node.first_observed_at).toLocaleString()}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-white">{node.storage_committed_gb} GB</p>
                  <p className="text-xs text-white/50">{node.version}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-white/50 text-center py-8">
            No new pNodes discovered in this period
          </p>
        )}
        {newNodes && (
          <p className="text-sm text-white/40 mt-4">
            Total new: {newNodes.total_new} in {period}
          </p>
        )}
      </GlassCard>

      {/* Recent Snapshots */}
      <GlassCard className="p-6">
        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <FaCamera className="w-4 h-4" />
          Recent Snapshots
        </h3>
        {snapshots?.snapshots && snapshots.snapshots.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-white/50 text-left border-b border-white/10">
                  <th className="pb-2 pr-4">Taken At</th>
                  <th className="pb-2 pr-4">Source</th>
                  <th className="pb-2 pr-4">pNodes</th>
                  <th className="pb-2">Storage</th>
                </tr>
              </thead>
              <tbody>
                {snapshots.snapshots.slice(0, 10).map((s) => (
                  <tr key={s.id} className="border-b border-white/5 text-white/80">
                    <td className="py-2 pr-4">
                      {new Date(s.taken_at).toLocaleString()}
                    </td>
                    <td className="py-2 pr-4 font-mono text-xs">{s.source_node}</td>
                    <td className="py-2 pr-4">{s.pnodes_observed}</td>
                    <td className="py-2">{s.storage_committed_gb} GB</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-white/50 text-center py-8">No snapshots available</p>
        )}
      </GlassCard>
    </div>
  )
}
