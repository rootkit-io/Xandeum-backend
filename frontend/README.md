# Xandeum Frontend

Next.js frontend application for Xandeum pNode Analytics.

## Getting Started

This project uses **Bun** as the package manager. Please install Bun before proceeding.

### Prerequisites

- [Bun](https://bun.sh) (>= 1.0.0)
- Node.js 20+

### Installation

```bash
bun install
```

### Development

```bash
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

### Build

```bash
bun build
```

### Start Production Server

```bash
bun start
```

## Project Structure

```
├── app/              # Next.js app directory
├── components/       # Reusable UI components
├── hooks/           # Custom React hooks
├── lib/             # Library utilities and configurations
├── utils/           # Utility functions
├── types/           # TypeScript type definitions
├── public/          # Static assets
└── styles/          # Global styles
```

## Environment Variables

Copy `.env.example` to `.env.local` and fill in your environment variables:

```env
# Backend API URL
NEXT_PUBLIC_API_URL=http://localhost:3000

# AI Assistant - Groq (FREE)
# Get your API key at: https://console.groq.com/keys
GROQ_API_KEY=gsk_your_api_key_here
```

### Getting a Groq API Key (FREE)

1. Go to https://console.groq.com/keys
2. Sign up for a free account
3. Create a new API key
4. Add it to your `.env.local` file

## Commit Convention

This project uses [Conventional Commits](https://www.conventionalcommits.org/). Commit messages must follow the format:

```
<type>(<scope>): <subject>
```

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`

## Package Manager

This project **only** supports Bun. Using npm or yarn will result in an error.

# Trigger rebuild
