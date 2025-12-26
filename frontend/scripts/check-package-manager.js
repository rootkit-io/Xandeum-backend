#!/usr/bin/env node

/**
 * Package Manager Check Script
 * Ensures only Bun is used for this project
 */

const userAgent = process.env.npm_config_user_agent || ''

if (!userAgent.includes('bun')) {
  console.error('❌ Error: This project requires Bun as the package manager.')
  console.error('')
  console.error('Please install Bun: https://bun.sh')
  console.error('Then use: bun install')
  console.error('')
  process.exit(1)
}

console.log('✅ Using Bun as package manager')

