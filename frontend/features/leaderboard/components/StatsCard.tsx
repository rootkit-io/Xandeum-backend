'use client'

import { motion } from 'framer-motion'
import { ReactNode } from 'react'
import { GlassCard } from './GlassCard'

interface StatsCardProps {
  title: string
  value: string | number
  icon?: ReactNode
  change?: number
  changeLabel?: string
  delay?: number
  formatValue?: (value: number) => string
}

export function StatsCard({
  title,
  value,
  icon,
  change,
  changeLabel,
  delay = 0,
  formatValue,
}: StatsCardProps) {
  const formattedValue =
    typeof value === 'number' && formatValue
      ? formatValue(value)
      : typeof value === 'number'
        ? value.toLocaleString()
        : value

  const isPositive = change !== undefined && change > 0
  const isNegative = change !== undefined && change < 0

  return (
    <GlassCard delay={delay} className="h-full min-h-[120px]">
      <div className="flex flex-col h-full">
        <div className="flex items-start justify-between mb-3">
          <h3 className="text-xs font-medium text-white/50 uppercase tracking-wider">
            {title}
          </h3>
          {icon && (
            <div className="text-white/30">
              {icon}
            </div>
          )}
        </div>
        <div className="flex-1 flex flex-col justify-end">
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: delay + 0.1, ease: [0.4, 0, 0.2, 1] }}
            className="mb-1"
          >
            <span 
              className={`block font-semibold text-white tabular-nums ${
                formattedValue.length > 15 
                  ? 'text-lg' 
                  : formattedValue.length > 10 
                    ? 'text-xl' 
                    : 'text-2xl'
              }`}
              title={formattedValue}
            >
              {formattedValue}
            </span>
          </motion.div>
          {change !== undefined && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.2, delay: delay + 0.2 }}
              className={`text-xs font-medium ${
                isPositive
                  ? 'text-emerald-400'
                  : isNegative
                    ? 'text-red-400'
                    : 'text-white/40'
              }`}
            >
              {isPositive && '+'}
              {change.toLocaleString()}
              {changeLabel && <span className="text-white/40 ml-1">{changeLabel}</span>}
            </motion.div>
          )}
        </div>
      </div>
    </GlassCard>
  )
}
