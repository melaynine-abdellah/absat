import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatRelative(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const s = Math.floor(diff / 1000)
  if (s < 60)   return 'just now'
  const m = Math.floor(s / 60)
  if (m < 60)   return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24)   return `${h}h ago`
  const d = Math.floor(h / 24)
  if (d < 7)    return `${d}d ago`
  return new Date(dateStr).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function templateTypeLabel(type: string): string {
  const map: Record<string, string> = {
    news_image:  'News Image',
    social_post: 'Social Post',
    video:       'Video',
  }
  return map[type] ?? type
}

export function templateTypeBadgeClass(type: string): string {
  const map: Record<string, string> = {
    news_image:  'badge-blue',
    social_post: 'badge-purple',
    video:       'badge-red',
  }
  return map[type] ?? 'badge-gold'
}
