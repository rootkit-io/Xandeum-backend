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

Copy `.env.example` to `.env.local` and fill in your environment variables.

## Commit Convention

This project uses [Conventional Commits](https://www.conventionalcommits.org/). Commit messages must follow the format:

```
<type>(<scope>): <subject>
```

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`

## Package Manager

This project **only** supports Bun. Using npm or yarn will result in an error.

# Trigger rebuild
