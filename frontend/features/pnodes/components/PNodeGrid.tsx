'use client'

import { PNode } from '@/types/api'
import { PNodeCard } from './PNodeCard'
import { GlassCard } from '@/features/leaderboard/components/GlassCard'

interface PNodeGridProps {
  pnodes: PNode[]
  onSelect?: (pnode: PNode) => void
  isLoading?: boolean
}

export function PNodeGrid({ pnodes, onSelect, isLoading }: PNodeGridProps) {
  if (isLoading) {
    return (
      <GlassCard>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-white"></div>
        </div>
      </GlassCard>
    )
  }

  if (!pnodes || pnodes.length === 0) {
    return (
      <GlassCard>
        <div className="text-center py-12">
          <p className="text-white/60">No pNodes found</p>
        </div>
      </GlassCard>
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      {pnodes.map((pnode, index) => (
        <PNodeCard
          key={pnode.pubkey}
          pnode={pnode}
          onClick={() => onSelect?.(pnode)}
          delay={index * 0.05}
        />
      ))}
    </div>
  )
}
