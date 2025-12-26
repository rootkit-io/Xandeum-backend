'use client'

import { useCallback, useState } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import {
  usePNodes,
  usePNode,
  usePNodeHistory,
  useTriggerSnapshot,
  useVersions,
} from '../queries'
import { PNodeGrid } from './PNodeGrid'
import { PNodeDetails } from './PNodeDetails'
import { GlassCard } from '@/features/leaderboard/components/GlassCard'
import { FaSearch, FaSync, FaChevronLeft, FaDatabase } from 'react-icons/fa'

export function PNodesPage() {
  const searchParams = useSearchParams()
  const router = useRouter()
  
  const pageParam = searchParams.get('page')
  const page = pageParam ? Math.max(0, parseInt(pageParam, 10) - 1) : 0
  const search = searchParams.get('search') || ''
  const versionFilter = searchParams.get('version') || 'all'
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

  const setVersionFilter = useCallback((value: string) => {
    updateParams({ version: value === 'all' ? null : value, page: null })
  }, [updateParams])

  const setSelectedPNode = useCallback((pubkey: string | null) => {
    updateParams({ pnode: pubkey })
  }, [updateParams])

  const { data: pnodesData, isLoading: pnodesLoading } = usePNodes({
    search: search || undefined,
    version: versionFilter !== 'all' ? versionFilter : undefined,
    limit,
    offset: page * limit,
    sort: 'storage_committed',
    order: 'desc',
  })

  const { data: versionsData } = useVersions()
  const { data: selectedPNodeData } = usePNode(selectedPNode || '', !!selectedPNode)
  const { data: selectedPNodeHistory } = usePNodeHistory(
    selectedPNode || '',
    { period: '7d' },
    !!selectedPNode
  )

  const snapshotMutation = useTriggerSnapshot()

  const handleSnapshot = () => {
    snapshotMutation.mutate()
  }

  const totalPages = pnodesData ? Math.ceil(pnodesData.pagination.total / limit) : 0

  // Stats summary from current data
  const totalPNodes = pnodesData?.pagination.total || 0
  const publicCount = pnodesData?.data.filter(p => p.is_public).length || 0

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
          history={selectedPNodeHistory?.history}
          isLoading={!selectedPNodeHistory}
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
          <p className="text-white/50 text-sm mt-1">
            {totalPNodes} nodes • {publicCount} public
          </p>
        </div>
        <button
          onClick={handleSnapshot}
          disabled={snapshotMutation.isPending}
          className="glass-strong px-5 py-2.5 rounded-xl flex items-center gap-2 text-white text-sm font-medium transition-all duration-200 hover:bg-white/10 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <FaSync
            className={`w-4 h-4 ${snapshotMutation.isPending ? 'animate-spin' : ''}`}
          />
          Take Snapshot
        </button>
      </motion.div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <GlassCard className="p-4 text-center">
          <div className="text-2xl font-bold text-white">{totalPNodes}</div>
          <div className="text-xs text-white/50">Total pNodes</div>
        </GlassCard>
        <GlassCard className="p-4 text-center">
          <div className="text-2xl font-bold text-emerald-400">{publicCount}</div>
          <div className="text-xs text-white/50">Public</div>
        </GlassCard>
        <GlassCard className="p-4 text-center">
          <div className="text-2xl font-bold text-blue-400">
            {versionsData?.versions[0]?.version || '-'}
          </div>
          <div className="text-xs text-white/50">Latest Version</div>
        </GlassCard>
        <GlassCard className="p-4 text-center">
          <div className="text-2xl font-bold text-purple-400">
            <FaDatabase className="inline w-5 h-5" />
          </div>
          <div className="text-xs text-white/50">Raw pRPC Data</div>
        </GlassCard>
      </div>

      {/* Filters */}
      <GlassCard className="p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <FaSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-white/40 w-4 h-4" />
            <input
              type="text"
              placeholder="Search by pubkey..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 glass-input rounded-lg text-sm text-white placeholder-white/40"
            />
          </div>
          <select
            value={versionFilter}
            onChange={(e) => setVersionFilter(e.target.value)}
            className="px-4 py-2.5 glass-input rounded-lg text-sm text-white min-w-[140px]"
          >
            <option value="all">All Versions</option>
            {versionsData?.versions.map((v) => (
              <option key={v.version} value={v.version}>
                {v.version} ({v.count})
              </option>
            ))}
          </select>
        </div>
      </GlassCard>

      {/* pNodes Grid */}
      <PNodeGrid
        pnodes={pnodesData?.data || []}
        onSelect={(pnode) => setSelectedPNode(pnode.pubkey)}
        isLoading={pnodesLoading}
      />

      {/* Pagination */}
      {pnodesData && pnodesData.pagination.total > 0 && (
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
            disabled={!pnodesData.pagination.hasMore}
            className="glass px-4 py-2 rounded-lg text-sm text-white/80 disabled:opacity-30 disabled:cursor-not-allowed transition-opacity hover:text-white"
          >
            Next →
          </button>
        </div>
      )}
    </div>
  )
}
