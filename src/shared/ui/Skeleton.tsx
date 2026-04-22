import type { ReactNode } from 'react'

type SkeletonProps = {
  className?: string
  /** Rounded corners for the skeleton block. */
  rounded?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full'
  /** Optional children; if provided, skeleton becomes a wrapper. */
  children?: ReactNode
}

const roundedClass: Record<NonNullable<SkeletonProps['rounded']>, string> = {
  sm: 'rounded-sm',
  md: 'rounded-md',
  lg: 'rounded-lg',
  xl: 'rounded-xl',
  '2xl': 'rounded-2xl',
  full: 'rounded-full',
}

export function Skeleton({ className = '', rounded = 'xl', children }: SkeletonProps) {
  const base = `animate-pulse bg-white/5 ring-1 ring-white/5 ${roundedClass[rounded]} ${className}`
  if (children) {
    return <div className={base}>{children}</div>
  }
  return <div className={base} aria-hidden />
}

export function SkeletonText({ className = '' }: { className?: string }) {
  return <Skeleton className={`h-3 ${className}`} rounded="full" />
}

export function SkeletonLine({ className = '' }: { className?: string }) {
  return <Skeleton className={`h-4 ${className}`} rounded="full" />
}

