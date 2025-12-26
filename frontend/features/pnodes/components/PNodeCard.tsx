'use client'

import { motion } from 'framer-motion'
import { PNode } from '@/types/api'
import { GlassCard } from '@/features/leaderboard/components/GlassCard'
import { FaServer, FaGlobe, FaLock, FaDatabase } from 'react-icons/fa'

interface PNodeCardProps {
  pnode: PNode
  onClick?: () => void
  delay?: number
}

export function PNodeCard({ pnode, onClick, delay = 0 }: PNodeCardProps) {
  // Format storage in GB/TB
  const formatStorage = (bytes: number | null) => {
    if (!bytes) return '0 GB'
    const gb = bytes / 1e9
    if (gb >= 1000) return `${(gb / 1000).toFixed(1)} TB`
    return `${gb.toFixed(0)} GB`
  }

  // Format uptime
  const formatUptime = (seconds: number | null) => {
    if (!seconds) return '—'
    const days = Math.floor(seconds / 86400)
    const hours = Math.floor((seconds % 86400) / 3600)
    if (days > 0) return `${days}d ${hours}h`
    return `${hours}h`
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3, delay }}
      onClick={onClick}
      className="cursor-pointer"
    >
      <GlassCard hover className="h-full">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-white/10">
              <FaServer className="w-6 h-6 text-white/80" />
            </div>
            <div>
              <h3 className="font-bold text-white text-lg">
                {pnode.pubkey.slice(0, 8)}...{pnode.pubkey.slice(-6)}
              </h3>
              <p className="text-sm text-white/60 font-mono">
                {pnode.address?.split(':')[0] || 'No address'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {pnode.is_public ? (
              <FaGlobe className="w-4 h-4 text-green-400" title="Public" />
            ) : (
              <FaLock className="w-4 h-4 text-yellow-400" title="Private" />
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 mt-4">
          <div>
            <p className="text-xs text-white/50 mb-1">Storage Committed</p>
            <p className="text-lg font-bold text-white">
              {formatStorage(pnode.storage_committed)}
            </p>
            {pnode.rank && (
              <p className="text-xs text-white/40">Rank #{pnode.rank}</p>
            )}
          </div>
          <div>
            <p className="text-xs text-white/50 mb-1">Uptime</p>
            <p className="text-lg font-bold text-white">
              {formatUptime(pnode.uptime_seconds)}
            </p>
            <p className="text-xs text-white/40">
              {pnode.observation_count} observations
            </p>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-white/10 flex items-center justify-between">
          <div>
            <p className="text-xs text-white/50">Version</p>
            <p className="text-sm font-medium text-white/80">{pnode.version || '—'}</p>
          </div>
          <div className="flex items-center gap-1 text-xs text-white/40">
            <FaDatabase className="w-3 h-3" />
            {formatStorage(pnode.storage_used)} used
          </div>
        </div>
      </GlassCard>
    </motion.div>
  )
}
