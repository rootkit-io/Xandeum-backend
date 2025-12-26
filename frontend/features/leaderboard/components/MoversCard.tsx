'use client'

import { motion } from 'framer-motion'
import { GlassCard } from './GlassCard'
import { FaArrowUp, FaArrowDown } from 'react-icons/fa'

interface MoversCardProps {
  gainers: Array<{
    pubkey: string
    creditsChange: number
    currentCredits: number
  }>
  losers: Array<{
    pubkey: string
    creditsChange: number
    currentCredits: number
  }>
  isLoading?: boolean
}

export function MoversCard({ gainers, losers, isLoading }: MoversCardProps) {
  if (isLoading) {
    return (
      <GlassCard>
        <div className="space-y-4">
          <div className="h-5 w-32 skeleton rounded" />
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-12 skeleton rounded-lg" />
          ))}
        </div>
      </GlassCard>
    )
  }

  const hasData = gainers.length > 0 || losers.length > 0

  if (!hasData) {
    return (
      <GlassCard>
        <div className="text-center py-6">
          <p className="text-white/40 text-sm">No movers data available</p>
        </div>
      </GlassCard>
    )
  }

  return (
    <GlassCard className="p-0 overflow-hidden">
      {/* Gainers Section */}
      {gainers.length > 0 && (
        <div className="p-4 border-b border-white/5">
          <div className="flex items-center gap-2 mb-3">
            <FaArrowUp className="text-emerald-400 w-3 h-3" />
            <h3 className="text-sm font-medium text-white/70">Top Gainers</h3>
          </div>
          <div className="space-y-2">
            {gainers.slice(0, 5).map((gainer, index) => (
              <motion.div
                key={gainer.pubkey}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.2, delay: index * 0.03 }}
                className="flex items-center justify-between py-2 px-3 rounded-lg bg-white/[0.02] hover:bg-white/[0.05] transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-xs text-white/70 truncate" title={gainer.pubkey}>
                    {gainer.pubkey.slice(0, 8)}...{gainer.pubkey.slice(-4)}
                  </div>
                  <div className="text-xs text-white/40 tabular-nums">
                    {gainer.currentCredits.toLocaleString()}
                  </div>
                </div>
                <div className="text-emerald-400 font-medium text-sm tabular-nums ml-3">
                  +{gainer.creditsChange.toLocaleString()}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* Losers Section */}
      {losers.length > 0 && (
        <div className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <FaArrowDown className="text-red-400 w-3 h-3" />
            <h3 className="text-sm font-medium text-white/70">Top Losers</h3>
          </div>
          <div className="space-y-2">
            {losers.slice(0, 5).map((loser, index) => (
              <motion.div
                key={loser.pubkey}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.2, delay: index * 0.03 }}
                className="flex items-center justify-between py-2 px-3 rounded-lg bg-white/[0.02] hover:bg-white/[0.05] transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-xs text-white/70 truncate" title={loser.pubkey}>
                    {loser.pubkey.slice(0, 8)}...{loser.pubkey.slice(-4)}
                  </div>
                  <div className="text-xs text-white/40 tabular-nums">
                    {loser.currentCredits.toLocaleString()}
                  </div>
                </div>
                <div className="text-red-400 font-medium text-sm tabular-nums ml-3">
                  {loser.creditsChange.toLocaleString()}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </GlassCard>
  )
}
