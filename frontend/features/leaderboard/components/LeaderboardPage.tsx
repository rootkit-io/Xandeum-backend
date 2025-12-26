'use client'

import { useState, useCallback } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import {
  useLeaderboard,
  useLeaderboardStats,
  useMovers,
  useCreditsHistory,
  useSyncCredits,
} from '../queries'
import {
  StatsOverview,
  LeaderboardTable,
  MoversCard,
  Leaderboard3D,
  CreditsChart,
  GlassCard,
} from './'
import { FaSync } from 'react-icons/fa'

export function LeaderboardPage() {
  const searchParams = useSearchParams()
  const router = useRouter()
  
  const pageParam = searchParams.get('page')
  const page = pageParam ? Math.max(0, parseInt(pageParam, 10) - 1) : 0
  const limit = 50

  const setPage = useCallback((newPage: number | ((prev: number) => number)) => {
    const nextPage = typeof newPage === 'function' ? newPage(page) : newPage
    const params = new URLSearchParams(searchParams.toString())
    params.set('page', String(nextPage + 1))
    router.push(`?${params.toString()}`, { scroll: false })
  }, [page, searchParams, router])

  const [selectedPNode, setSelectedPNode] = useState<string | null>(null)

  const { data: leaderboardData, isLoading: leaderboardLoading } = useLeaderboard({
    limit,
    offset: page * limit,
  })

  const { data: statsData, isLoading: statsLoading } = useLeaderboardStats()
  const { data: moversData, isLoading: moversLoading } = useMovers({ limit: 10 })
  const { data: creditsHistory, isLoading: historyLoading } = useCreditsHistory(
    selectedPNode || '',
    undefined,
    !!selectedPNode
  )

  const syncMutation = useSyncCredits()

  const handleSync = () => {
    syncMutation.mutate()
  }

  const totalPages = leaderboardData ? Math.ceil(leaderboardData.total / limit) : 0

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
          <h1 className="text-2xl md:text-3xl font-semibold text-white">Leaderboard</h1>
          <p className="text-white/50 text-sm mt-1">
            Track credits, rankings, and performance metrics
          </p>
        </div>
        <button
          onClick={handleSync}
          disabled={syncMutation.isPending}
          className="glass-strong px-5 py-2.5 rounded-xl flex items-center gap-2 text-white text-sm font-medium transition-all duration-200 hover:bg-white/10 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <FaSync
            className={`w-4 h-4 ${syncMutation.isPending ? 'animate-spin' : ''}`}
          />
          Sync Credits
        </button>
      </motion.div>

      {/* Stats Overview */}
      <StatsOverview stats={statsData} isLoading={statsLoading} />

      {/* Top 3 Podium */}
      {leaderboardData && leaderboardData.data && leaderboardData.data.length > 0 && page === 0 && (
        <Leaderboard3D
          topEntries={leaderboardData.data}
          isLoading={leaderboardLoading}
        />
      )}

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Leaderboard Table */}
        <div className="lg:col-span-2 space-y-4">
          <LeaderboardTable
            data={leaderboardData?.data || []}
            isLoading={leaderboardLoading}
            onSelect={(entry) => setSelectedPNode(entry.id)}
            selectedId={selectedPNode}
          />

          {/* Pagination */}
          {leaderboardData && leaderboardData.total > 0 && (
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
                disabled={!leaderboardData.hasMore}
                className="glass px-4 py-2 rounded-lg text-sm text-white/80 disabled:opacity-30 disabled:cursor-not-allowed transition-opacity hover:text-white"
              >
                Next →
              </button>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Movers */}
          <MoversCard
            gainers={moversData?.gainers || []}
            losers={moversData?.losers || []}
            isLoading={moversLoading}
          />

          {/* Credits History Chart */}
          {selectedPNode && creditsHistory && (
            <CreditsChart
              data={creditsHistory.history}
              currentCredits={creditsHistory.currentCredits}
              isLoading={historyLoading}
            />
          )}

          {!selectedPNode && (
            <GlassCard>
              <div className="text-center py-6">
                <p className="text-white/40 text-sm">
                  Select a pNode to view credits history
                </p>
              </div>
            </GlassCard>
          )}
        </div>
      </div>
    </div>
  )
}
