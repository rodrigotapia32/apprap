'use client'

import { useEffect, useState } from 'react'

interface ConnectionStatusProps {
  connectionState: RTCPeerConnectionState | null
  isConnected: boolean
}

/**
 * Componente que muestra el estado de la conexión WebRTC
 */
export default function ConnectionStatus({ connectionState, isConnected }: ConnectionStatusProps) {
  const [statusText, setStatusText] = useState('Desconectado')
  const [statusColor, setStatusColor] = useState('#f44336')

  useEffect(() => {
    if (!connectionState) {
      setStatusText('Inicializando...')
      setStatusColor('#ff9800')
      return
    }

    switch (connectionState) {
      case 'new':
        setStatusText('Inicializando...')
        setStatusColor('#ff9800')
        break
      case 'connecting':
        setStatusText('Conectando...')
        setStatusColor('#ff9800')
        break
      case 'connected':
        setStatusText('Conectado')
        setStatusColor('#4CAF50')
        break
      case 'disconnected':
        setStatusText('Desconectado')
        setStatusColor('#f44336')
        break
      case 'failed':
        setStatusText('Error de conexión')
        setStatusColor('#f44336')
        break
      case 'closed':
        setStatusText('Conexión cerrada')
        setStatusColor('#9e9e9e')
        break
      default:
        setStatusText(`Estado: ${connectionState || 'null'}`)
        setStatusColor('#9e9e9e')
    }
  }, [connectionState, isConnected])

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: '0.5rem',
      padding: '0.5rem 1rem',
      backgroundColor: 'rgba(255, 255, 255, 0.1)',
      borderRadius: '20px',
      fontSize: '0.9rem',
    }}>
      <div style={{
        width: '10px',
        height: '10px',
        borderRadius: '50%',
        backgroundColor: statusColor,
        boxShadow: `0 0 10px ${statusColor}`,
        animation: connectionState === 'connecting' ? 'pulse 2s infinite' : 'none',
      }} />
      <span style={{ color: 'white' }}>{statusText}</span>
      <style jsx>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
      `}</style>
    </div>
  )
}
