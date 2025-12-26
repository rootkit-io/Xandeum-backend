'use client'

import { motion } from 'framer-motion'
import { LeaderboardEntry } from '@/types/api'
import { GlassCard } from './GlassCard'

interface Leaderboard3DProps {
  topEntries: LeaderboardEntry[]
  isLoading?: boolean
}

export function Leaderboard3D({ topEntries, isLoading }: Leaderboard3DProps) {
  if (isLoading) {
    return (
      <GlassCard>
        <div className="flex items-center justify-center h-48">
          <div className="h-6 w-6 border-2 border-white/20 border-t-white/60 rounded-full animate-spin" />
        </div>
      </GlassCard>
    )
  }

  const top3 = topEntries.slice(0, 3)

  if (top3.length === 0) return null

  const podiumOrder = [top3[1], top3[0], top3[2]].filter(Boolean)
  const heights = { 0: 'h-24', 1: 'h-32', 2: 'h-20' }
  const positions = { 0: 2, 1: 1, 2: 3 }

  return (
    <GlassCard className="overflow-hidden">
      <div className="mb-5">
        <h2 className="text-lg font-semibold text-white">Top Performers</h2>
        <p className="text-xs text-white/40 mt-0.5">Leading by credits</p>
      </div>
      
      <div className="flex items-end justify-center gap-3 pb-2">
        {podiumOrder.map((entry, index) => {
          if (!entry) return null
          const actualRank = positions[index as keyof typeof positions]
          const height = heights[index as keyof typeof heights]
          
          return (
            <motion.div
              key={entry.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: index * 0.1, ease: [0.4, 0, 0.2, 1] }}
              className="flex flex-col items-center"
            >
              {/* Podium block */}
              <div 
                className={`${height} w-24 md:w-28 glass-strong rounded-t-xl flex flex-col items-center justify-center p-3 ${
                  actualRank === 1 ? 'border-t-2 border-amber-400/50' : ''
                }`}
              >
                <div className={`text-2xl mb-1.5 ${
                  actualRank === 1 ? 'text-3xl' : actualRank === 2 ? 'text-2xl' : 'text-xl'
                }`}>
                  {actualRank === 1 ? '🥇' : actualRank === 2 ? '🥈' : '🥉'}
                </div>
                <div 
                  className="font-mono text-[10px] text-white/60 text-center truncate w-full"
                  title={entry.pubkey}
                >
                  {entry.pubkey.slice(0, 6)}...
                </div>
              </div>
              
              {/* Credits */}
              <div className="text-center mt-2">
                <div className={`font-semibold tabular-nums ${
                  actualRank === 1 
                    ? 'text-amber-400 text-base' 
                    : 'text-white/80 text-sm'
                }`}>
                  {entry.credits.toLocaleString()}
                </div>
                <div className="text-[10px] text-white/40 mt-0.5">credits</div>
              </div>
            </motion.div>
          )
        })}
      </div>
    </GlassCard>
  )
}
