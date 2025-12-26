'use client'

import { motion } from 'framer-motion'
import { PNode, PNodeStats } from '@/types/api'
import { GlassCard } from '@/features/leaderboard/components/GlassCard'
import { PNodeStatsChart } from './PNodeStatsChart'
import { FaServer, FaCircle, FaClock, FaChartLine } from 'react-icons/fa'

interface PNodeDetailsProps {
  pnode: PNode
  stats?: PNodeStats[]
  isLoading?: boolean
  onClose?: () => void
}

export function PNodeDetails({
  pnode,
  stats,
  isLoading,
  onClose,
}: PNodeDetailsProps) {
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'online':
        return 'text-green-400'
      case 'offline':
        return 'text-red-400'
      default:
        return 'text-gray-400'
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <GlassCard variant="strong">
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="p-4 rounded-xl bg-white/10">
              <FaServer className="w-8 h-8 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-white mb-1">pNode Details</h2>
              <p className="font-mono text-sm text-white/60">{pnode.pubkey}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <FaCircle className={`w-3 h-3 ${getStatusColor(pnode.status)}`} />
            <span className={`font-medium capitalize ${getStatusColor(pnode.status)}`}>
              {pnode.status}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="glass-dark rounded-lg p-4">
            <p className="text-xs text-white/50 mb-1">Credits</p>
            <p className="text-xl font-bold text-white">
              {pnode.credits?.toLocaleString() || '—'}
            </p>
            {pnode.creditsRank && (
              <p className="text-xs text-white/40 mt-1">Rank #{pnode.creditsRank}</p>
            )}
          </div>
          <div className="glass-dark rounded-lg p-4">
            <p className="text-xs text-white/50 mb-1">Uptime</p>
            <p className="text-xl font-bold text-white">
              {pnode.uptimePercentage?.toFixed(1) || '—'}%
            </p>
            {pnode.totalChecks && (
              <p className="text-xs text-white/40 mt-1">
                {pnode.successfulChecks}/{pnode.totalChecks} checks
              </p>
            )}
          </div>
          <div className="glass-dark rounded-lg p-4">
            <p className="text-xs text-white/50 mb-1">Version</p>
            <p className="text-xl font-bold text-white">{pnode.version || '—'}</p>
          </div>
          <div className="glass-dark rounded-lg p-4">
            <p className="text-xs text-white/50 mb-1">IP Address</p>
            <p className="text-xl font-bold text-white">{pnode.ipAddress || '—'}</p>
            {pnode.port && (
              <p className="text-xs text-white/40 mt-1">Port: {pnode.port}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-white/50 mb-1">First Seen</p>
            <p className="text-white">
              {new Date(pnode.firstSeenAt).toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-white/50 mb-1">Last Seen</p>
            <p className="text-white">
              {new Date(pnode.lastSeenAt).toLocaleString()}
            </p>
          </div>
        </div>
      </GlassCard>

      {stats && stats.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <PNodeStatsChart stats={stats} metric="cpu" />
          <PNodeStatsChart stats={stats} metric="memory" />
          <PNodeStatsChart stats={stats} metric="disk" />
          <PNodeStatsChart stats={stats} metric="peers" />
        </div>
      )}
    </motion.div>
  )
}


