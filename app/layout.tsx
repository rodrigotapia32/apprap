import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Rap Battle - Batallas en Tiempo Real',
  description: 'Aplicación para batallas de rap en tiempo real con sincronización perfecta',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  )
}
