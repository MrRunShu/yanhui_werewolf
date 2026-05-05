import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: '盐灰狼人杀',
  description: '暗黑悬疑文字冒险游戏',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh">
      <body>{children}</body>
    </html>
  )
}
