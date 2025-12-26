'use client'

import { motion } from 'framer-motion'
import { ReactNode } from 'react'

interface GlassCardProps {
  children: ReactNode
  className?: string
  variant?: 'default' | 'dark' | 'strong'
  delay?: number
  animate?: boolean
}

export function GlassCard({
  children,
  className = '',
  variant = 'default',
  delay = 0,
  animate = true,
}: GlassCardProps) {
  const variantClasses = {
    default: 'glass',
    dark: 'glass-dark',
    strong: 'glass-strong',
  }

  if (!animate) {
    return (
      <div className={`${variantClasses[variant]} rounded-2xl p-6 ${className}`}>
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
      className={`${variantClasses[variant]} rounded-2xl p-6 ${className}`}
    >
      {children}
    </motion.div>
  )
}
