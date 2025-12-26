'use client'

import { useCallback } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import {
  usePNodes,
  usePNodeStatusDistribution,
  usePNode,
  usePNodeStats,
  useDiscoverPNodes,
} from '../queries'
import { PNodeGrid } from './PNodeGrid'
import { StatusDistributionChart } from './StatusDistributionChart'
import { PNodeDetails } from './PNodeDetails'
import { GlassCard } from '@/features/leaderboard/components/GlassCard'
import { FaSearch, FaSync, FaChevronLeft } from 'react-icons/fa'
import type { PNodeStatus } from '@/types/api'

export function PNodesPage() {
  const searchParams = useSearchParams()
  const router = useRouter()
  
  const pageParam = searchParams.get('page')
  const page = pageParam ? Math.max(0, parseInt(pageParam, 10) - 1) : 0
  const search = searchParams.get('search') || ''
  const statusFilter = (searchParams.get('status') as PNodeStatus | 'all') || 'all'
  const selectedPNode = searchParams.get('pnode') || null
  const limit = 20

  const updateParams = useCallback((updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString())
    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === '') {
        params.delete(key)
      } else {
        params.set(key, value)
      }
    })
    router.push(`?${params.toString()}`, { scroll: false })
  }, [searchParams, router])

  const setPage = useCallback((newPage: number | ((prev: number) => number)) => {
    const nextPage = typeof newPage === 'function' ? newPage(page) : newPage
    updateParams({ page: String(nextPage + 1) })
  }, [page, updateParams])

  const setSearch = useCallback((value: string) => {
    updateParams({ search: value || null, page: null })
  }, [updateParams])

  const setStatusFilter = useCallback((value: PNodeStatus | 'all') => {
    updateParams({ status: value === 'all' ? null : value, page: null })
  }, [updateParams])

  const setSelectedPNode = useCallback((id: string | null) => {
    updateParams({ pnode: id })
  }, [updateParams])

  const { data: pnodesData, isLoading: pnodesLoading } = usePNodes({
    search: search || undefined,
    status: statusFilter !== 'all' ? statusFilter : undefined,
    limit,
    offset: page * limit,
  })

  const { data: statusDistribution, isLoading: statusLoading } =
    usePNodeStatusDistribution()

  const { data: selectedPNodeData } = usePNode(selectedPNode || '', !!selectedPNode)
  const { data: selectedPNodeStats } = usePNodeStats(
    selectedPNode || '',
    undefined,
    !!selectedPNode
  )

  const discoverMutation = useDiscoverPNodes()

  const handleDiscover = () => {
    discoverMutation.mutate()
  }

  const totalPages = pnodesData ? Math.ceil(pnodesData.total / limit) : 0

  if (selectedPNode && selectedPNodeData) {
    return (
      <div className="min-h-screen p-4 md:p-6 lg:p-8 space-y-6">
        <button
          onClick={() => setSelectedPNode(null)}
          className="glass px-4 py-2 rounded-lg text-sm text-white/80 hover:text-white transition-colors flex items-center gap-2"
        >
          <FaChevronLeft className="w-3 h-3" />
          Back to List
        </button>
        <PNodeDetails
          pnode={selectedPNodeData}
          stats={selectedPNodeStats?.stats}
          isLoading={!selectedPNodeStats}
        />
      </div>
    )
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
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold text-white">pNodes</h1>
          <p className="text-white/50 text-sm mt-1">Discover and monitor network nodes</p>
        </div>
        <button
          onClick={handleDiscover}
          disabled={discoverMutation.isPending}
          className="glass-strong px-5 py-2.5 rounded-xl flex items-center gap-2 text-white text-sm font-medium transition-all duration-200 hover:bg-white/10 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <FaSync
            className={`w-4 h-4 ${discoverMutation.isPending ? 'animate-spin' : ''}`}
          />
          Discover pNodes
        </button>
      </motion.div>

      {/* Status Distribution */}
      <StatusDistributionChart
        distribution={statusDistribution?.distribution}
        isLoading={statusLoading}
      />

      {/* Filters */}
      <GlassCard className="p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <FaSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-white/40 w-4 h-4" />
            <input
              type="text"
              placeholder="Search by pubkey or IP..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 glass-input rounded-lg text-sm text-white placeholder-white/40"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as PNodeStatus | 'all')}
            className="px-4 py-2.5 glass-input rounded-lg text-sm text-white min-w-[140px]"
          >
            <option value="all">All Status</option>
            <option value="online">Online</option>
            <option value="offline">Offline</option>
            <option value="unknown">Unknown</option>
          </select>
        </div>
      </GlassCard>

      {/* pNodes Grid */}
      <PNodeGrid
        pnodes={pnodesData?.data || []}
        onSelect={(pnode) => setSelectedPNode(pnode.id)}
        isLoading={pnodesLoading}
      />

      {/* Pagination */}
      {pnodesData && pnodesData.total > 0 && (
        <div className="flex items-center justify-between">
          <button
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
            className="glass px-4 py-2 rounded-lg text-sm text-white/80 disabled:opacity-30 disabled:cursor-not-allowed transition-opacity hover:text-white"
          >
            ← Previous
          </button>
          
          <div className="text-sm text-white/60">
            <span className="text-white font-medium">{page + 1}</span>
            <span className="mx-1">/</span>
            <span>{totalPages}</span>
          </div>
          
          <button
            onClick={() => setPage((p) => p + 1)}
            disabled={!pnodesData.hasMore}
            className="glass px-4 py-2 rounded-lg text-sm text-white/80 disabled:opacity-30 disabled:cursor-not-allowed transition-opacity hover:text-white"
          >
            Next →
          </button>
        </div>
      )}
    </div>
  )
}
