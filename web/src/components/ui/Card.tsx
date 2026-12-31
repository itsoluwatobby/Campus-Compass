import type { ElementType, HTMLAttributes } from 'react'

interface CardProps extends HTMLAttributes<HTMLElement> {
  hover?: boolean
  as?: ElementType
}

export function Card({ hover = false, as: Tag = 'div', className = '', ...props }: CardProps) {
  return (
    <Tag
      className={`rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm shadow-slate-900/3 dark:border-slate-800 dark:bg-slate-900 ${
        hover ? 'transition-all duration-200 hover:-translate-y-1 hover:shadow-lg hover:shadow-slate-900/6' : ''
      } ${className}`.trim()}
      {...props}
    />
  )
}
