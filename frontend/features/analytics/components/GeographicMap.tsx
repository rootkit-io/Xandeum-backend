'use client'

import { motion } from 'framer-motion'
import { FaGlobe, FaMapMarkerAlt } from 'react-icons/fa'
import { GlassCard } from '@/features/leaderboard/components/GlassCard'
import { useGeographicDistribution } from '../queries'

// Country flag emoji helper
function getCountryFlag(countryCode: string): string {
  const codePoints = countryCode
    .toUpperCase()
    .split('')
    .map((char) => 127397 + char.charCodeAt(0))
  return String.fromCodePoint(...codePoints)
}

export function GeographicMap() {
  const { data, isLoading } = useGeographicDistribution()

  const topCountries = data?.distribution.slice(0, 10) || []
  const maxCount = topCountries[0]?.count || 1

  return (
    <GlassCard className="p-5">
      <div className="flex items-center gap-2 mb-4">
        <FaGlobe className="w-4 h-4 text-white/50" />
        <div>
          <h3 className="text-base font-semibold text-white">Geographic Distribution</h3>
          <p className="text-xs text-white/40 mt-0.5">
            {data?.totalNodes || 0} nodes across {data?.countriesCount || 0} countries
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-8 skeleton rounded-lg" />
          ))}
        </div>
      ) : (
        <>
          {/* World Map Visualization - Simplified Dots */}
          <div className="relative h-[180px] mb-4 rounded-lg bg-gradient-to-br from-white/[0.02] to-transparent border border-white/5 overflow-hidden">
            {/* Simple world outline using CSS */}
            <div className="absolute inset-0 flex items-center justify-center">
              <svg
                viewBox="0 0 800 400"
                className="w-full h-full opacity-20"
                fill="none"
                stroke="rgba(255,255,255,0.3)"
                strokeWidth="0.5"
              >
                {/* Simplified continents outline */}
                <ellipse cx="400" cy="200" rx="380" ry="180" />
                <path d="M50,200 Q200,100 350,180 T600,150 Q750,180 780,200" />
                <path d="M100,250 Q200,300 350,280 T550,300 Q700,280 750,250" />
              </svg>
            </div>
            
            {/* Node dots positioned based on lat/lng */}
            {data?.nodes.slice(0, 100).map((node, index) => {
              if (!node.latitude || !node.longitude) return null
              
              // Convert lat/lng to x/y position
              const x = ((node.longitude + 180) / 360) * 100
              const y = ((90 - node.latitude) / 180) * 100

              return (
                <motion.div
                  key={node.id}
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.3, delay: index * 0.01 }}
                  className="absolute w-1.5 h-1.5 rounded-full"
                  style={{
                    left: `${x}%`,
                    top: `${y}%`,
                    transform: 'translate(-50%, -50%)',
                    backgroundColor:
                      node.status === 'online'
                        ? '#22c55e'
                        : node.status === 'offline'
                          ? '#ef4444'
                          : '#6b7280',
                    boxShadow:
                      node.status === 'online'
                        ? '0 0 6px #22c55e'
                        : node.status === 'offline'
                          ? '0 0 6px #ef4444'
                          : 'none',
                  }}
                  title={`${node.city || 'Unknown'}, ${node.country || 'Unknown'}`}
                />
              )
            })}

            {/* Legend */}
            <div className="absolute bottom-2 left-2 flex items-center gap-3 text-[10px] text-white/50">
              <div className="flex items-center gap-1">
                <div className="w-2 h-2 rounded-full bg-emerald-400" />
                <span>Online</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-2 h-2 rounded-full bg-red-400" />
                <span>Offline</span>
              </div>
            </div>
          </div>

          {/* Top Countries List */}
          <div className="space-y-2">
            {topCountries.map((country, index) => (
              <motion.div
                key={country.countryCode}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2, delay: index * 0.03 }}
                className="flex items-center gap-3"
              >
                <span className="text-lg w-6">{getCountryFlag(country.countryCode)}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-white/70 truncate">{country.country}</span>
                    <span className="text-white/50 tabular-nums">{country.count} nodes</span>
                  </div>
                  <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${(country.count / maxCount) * 100}%` }}
                      transition={{ duration: 0.4, delay: index * 0.03 }}
                      className="h-full rounded-full bg-gradient-to-r from-blue-500 to-purple-500"
                    />
                  </div>
                </div>
                <span className="text-xs text-white/40 w-12 text-right tabular-nums">
                  {country.percentage.toFixed(1)}%
                </span>
              </motion.div>
            ))}
          </div>
        </>
      )}
    </GlassCard>
  )
}

