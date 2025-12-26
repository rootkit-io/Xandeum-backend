'use client'

import { motion } from 'framer-motion'
import { ReactNode } from 'react'

export interface GlassCardProps {
  children: ReactNode
  className?: string
  variant?: 'default' | 'dark' | 'strong'
  delay?: number
  animate?: boolean
  hover?: boolean
}

export function GlassCard({
  children,
  className = '',
  variant = 'default',
  delay = 0,
  animate = true,
  hover = false,
}: GlassCardProps) {
  const variantClasses = {
    default: 'glass',
    dark: 'glass-dark',
    strong: 'glass-strong',
  }

  const hoverClasses = hover ? 'transition-all duration-300 hover:scale-[1.02] hover:shadow-xl' : ''

  if (!animate) {
    return (
      <div className={`${variantClasses[variant]} rounded-2xl p-6 ${hoverClasses} ${className}`}>
        {children}
      </div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ 
        duration: 0.4, 
        delay,
        ease: [0.4, 0, 0.2, 1]
      }}
      whileHover={hover ? { scale: 1.02 } : undefined}
      className={`${variantClasses[variant]} rounded-2xl p-6 ${hoverClasses} ${className}`}
    >
      {children}
    </motion.div>
  )
}
