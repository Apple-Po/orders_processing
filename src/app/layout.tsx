import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import SessionWrapper from '@/components/SessionWrapper'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Yes We Fulfill - Order Processing System',
  description: 'A comprehensive order processing and shipping management system by Yes We Fulfill',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <SessionWrapper>
          {children}
        </SessionWrapper>
      </body>
    </html>
  )
} 