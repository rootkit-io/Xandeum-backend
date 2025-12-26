'use client'

import { motion } from 'framer-motion'
import { PNode, PNodeObservation } from '@/types/api'
import { GlassCard } from '@/features/leaderboard/components/GlassCard'
import { FaServer, FaGlobe, FaLock, FaClock, FaDatabase, FaHistory } from 'react-icons/fa'

interface PNodeDetailsProps {
  pnode: PNode
  history?: PNodeObservation[]
  isLoading?: boolean
}

export function PNodeDetails({ pnode, history, isLoading }: PNodeDetailsProps) {
  // Format storage
  const formatStorage = (bytes: number | null | undefined) => {
    if (!bytes) return '0 GB'
    const gb = bytes / 1e9
    if (gb >= 1000) return `${(gb / 1000).toFixed(2)} TB`
    return `${gb.toFixed(2)} GB`
  }

  // Format uptime
  const formatUptime = (seconds: number | null | undefined) => {
    if (!seconds) return '—'
    const days = Math.floor(seconds / 86400)
    const hours = Math.floor((seconds % 86400) / 3600)
    const mins = Math.floor((seconds % 3600) / 60)
    if (days > 0) return `${days} days, ${hours} hours`
    if (hours > 0) return `${hours} hours, ${mins} mins`
    return `${mins} mins`
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      {/* Main Info Card */}
      <GlassCard variant="strong">
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="p-4 rounded-xl bg-white/10">
              <FaServer className="w-8 h-8 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-white mb-1">pNode Details</h2>
              <p className="font-mono text-sm text-white/60 break-all">{pnode.pubkey}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {pnode.is_public ? (
              <>
                <FaGlobe className="w-4 h-4 text-green-400" />
                <span className="text-green-400 font-medium">Public</span>
              </>
            ) : (
              <>
                <FaLock className="w-4 h-4 text-yellow-400" />
                <span className="text-yellow-400 font-medium">Private</span>
              </>
            )}
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="glass-dark rounded-lg p-4">
            <p className="text-xs text-white/50 mb-1 flex items-center gap-1">
              <FaDatabase className="w-3 h-3" /> Storage Committed
            </p>
            <p className="text-xl font-bold text-white">
              {formatStorage(pnode.storage_committed)}
            </p>
            {pnode.rank && (
              <p className="text-xs text-white/40 mt-1">Rank #{pnode.rank}</p>
            )}
          </div>
          <div className="glass-dark rounded-lg p-4">
            <p className="text-xs text-white/50 mb-1">Storage Used</p>
            <p className="text-xl font-bold text-white">
              {formatStorage(pnode.storage_used)}
            </p>
            {pnode.storage_usage_percent !== null && (
              <p className="text-xs text-white/40 mt-1">
                {(pnode.storage_usage_percent * 100).toFixed(4)}% utilized
              </p>
            )}
          </div>
          <div className="glass-dark rounded-lg p-4">
            <p className="text-xs text-white/50 mb-1 flex items-center gap-1">
              <FaClock className="w-3 h-3" /> Uptime
            </p>
            <p className="text-xl font-bold text-white">
              {formatUptime(pnode.uptime_seconds)}
            </p>
          </div>
          <div className="glass-dark rounded-lg p-4">
            <p className="text-xs text-white/50 mb-1">Version</p>
            <p className="text-xl font-bold text-white">{pnode.version || '—'}</p>
            {pnode.rpc_port && (
              <p className="text-xs text-white/40 mt-1">RPC Port: {pnode.rpc_port}</p>
            )}
          </div>
        </div>

        {/* Additional Info */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div>
            <p className="text-white/50 mb-1">Address</p>
            <p className="text-white font-mono">{pnode.address || '—'}</p>
          </div>
          <div>
            <p className="text-white/50 mb-1">First Observed</p>
            <p className="text-white">
              {new Date(pnode.first_observed_at).toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-white/50 mb-1">Last Observed</p>
            <p className="text-white">
              {new Date(pnode.last_observed_at).toLocaleString()}
            </p>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-white/10">
          <p className="text-sm text-white/50">
            <FaHistory className="inline w-3 h-3 mr-1" />
            Observed {pnode.observation_count} times in network snapshots
          </p>
        </div>
      </GlassCard>

      {/* Observation History */}
      <GlassCard>
        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <FaHistory className="w-4 h-4" />
          Observation History (Last 7 days)
        </h3>

        {isLoading ? (
          <div className="flex items-center justify-center h-32">
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-white"></div>
          </div>
        ) : history && history.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-white/50 text-left border-b border-white/10">
                  <th className="pb-2 pr-4">Observed At</th>
                  <th className="pb-2 pr-4">Version</th>
                  <th className="pb-2 pr-4">Storage</th>
                  <th className="pb-2 pr-4">Uptime</th>
                  <th className="pb-2">Public</th>
                </tr>
              </thead>
              <tbody>
                {history.slice(0, 20).map((obs, i) => (
                  <tr key={i} className="border-b border-white/5 text-white/80">
                    <td className="py-2 pr-4">
                      {new Date(obs.observed_at).toLocaleString()}
                    </td>
                    <td className="py-2 pr-4 font-mono">{obs.version || '—'}</td>
                    <td className="py-2 pr-4">{obs.storage_committed_gb} GB</td>
                    <td className="py-2 pr-4">{obs.uptime_days.toFixed(1)} days</td>
                    <td className="py-2">
                      {obs.is_public ? (
                        <FaGlobe className="w-3 h-3 text-green-400" />
                      ) : (
                        <FaLock className="w-3 h-3 text-yellow-400" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-white/50 text-center py-8">No observation history available</p>
        )}
      </GlassCard>
    </motion.div>
  )
}
