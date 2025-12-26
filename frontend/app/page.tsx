'use client'

import { useSearchParams, useRouter } from 'next/navigation'
import { useCallback, Suspense } from 'react'
import SplineScene from '@/components/SplineScene'
import { Navigation } from '@/components/Navigation'
import { AiChat } from '@/components/AiChat'
import { LeaderboardPage } from '@/features/leaderboard'
import { PNodesPage } from '@/features/pnodes'
import { StatsPage } from '@/features/stats'

type Page = 'leaderboard' | 'pnodes' | 'stats'

function HomeContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  
  // Get current page from URL, default to 'leaderboard'
  const currentPage = (searchParams.get('tab') as Page) || 'leaderboard'
  
  const handlePageChange = useCallback((page: Page) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set('tab', page)
    // Reset page number when switching tabs
    params.delete('page')
    router.push(`?${params.toString()}`, { scroll: false })
  }, [searchParams, router])

  const renderPage = () => {
    switch (currentPage) {
      case 'leaderboard':
        return <LeaderboardPage />
      case 'pnodes':
        return <PNodesPage />
      case 'stats':
        return <StatsPage />
      default:
        return <LeaderboardPage />
    }
  }

  return (
    <>
      {/* Navigation */}
      <Navigation currentPage={currentPage} onPageChange={handlePageChange} />
      
      {/* Content Overlay */}
      <div className="absolute inset-0 z-10 overflow-y-auto pt-20">
        {renderPage()}
      </div>
    </>
  )
}

export default function Home() {
  return (
    <main className="fixed inset-0 w-screen h-screen overflow-hidden">
      {/* 3D Background */}
      <div className="absolute inset-0 z-0">
        <SplineScene scene="https://prod.spline.design/hLq5mPKfN0BOnd0r/scene.splinecode" />
      </div>
      
      <Suspense fallback={<div className="flex items-center justify-center h-screen text-white">Loading...</div>}>
        <HomeContent />
      </Suspense>
      
      {/* AI Chat Assistant */}
      <AiChat />
    </main>
  )
}
