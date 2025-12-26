'use client'

import { motion } from 'framer-motion'
import { FaTrophy, FaServer, FaChartLine } from 'react-icons/fa'

type Page = 'leaderboard' | 'pnodes' | 'stats'

interface NavigationProps {
  currentPage: Page
  onPageChange: (page: Page) => void
}

export function Navigation({ currentPage, onPageChange }: NavigationProps) {
  const pages: Array<{ id: Page; label: string; icon: React.ReactNode }> = [
    { id: 'leaderboard', label: 'Ranking', icon: <FaTrophy /> },
    { id: 'pnodes', label: 'pNodes', icon: <FaServer /> },
    { id: 'stats', label: 'Stats', icon: <FaChartLine /> },
  ]

  return (
    <motion.nav
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
      className="fixed top-4 left-0 right-0 z-50 px-4"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        {/* Logo/Title */}
        <motion.div 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.1 }}
          className="flex items-center gap-2"
        >
          <span className="text-2xl font-bold bg-gradient-to-r from-purple-400 via-pink-500 to-orange-400 bg-clip-text text-transparent">
            XANDEUM
          </span>
          <span className="text-white/60 text-sm font-medium hidden sm:inline">
            Analytics
          </span>
        </motion.div>

        {/* Navigation Tabs */}
        <div className="glass-strong rounded-2xl p-1.5 flex gap-1">
        {pages.map((page, index) => (
          <motion.button
            key={page.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: index * 0.05 + 0.1 }}
            onClick={() => onPageChange(page.id)}
            className={`relative px-4 py-2.5 rounded-xl flex items-center gap-2.5 transition-colors duration-200 ${
              currentPage === page.id
                ? 'text-white'
                : 'text-white/50 hover:text-white/80'
            }`}
          >
            {/* Active indicator background */}
            {currentPage === page.id && (
              <motion.div
                layoutId="nav-active"
                className="absolute inset-0 bg-white/10 rounded-xl border border-white/10"
                transition={{ type: 'spring', duration: 0.4, bounce: 0.15 }}
              />
            )}
            <span className="relative z-10 text-base">{page.icon}</span>
            <span className="relative z-10 font-medium text-sm hidden sm:inline tracking-wide">
              {page.label}
            </span>
          </motion.button>
        ))}
        </div>
      </div>
    </motion.nav>
  )
}
