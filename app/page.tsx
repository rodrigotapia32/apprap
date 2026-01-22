'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

/**
 * Página principal - Crear o unirse a una batalla
 */
export default function Home() {
  const router = useRouter()
  const [roomId, setRoomId] = useState('')
  const [isCreating, setIsCreating] = useState(false)

  /**
   * Crea una nueva sala de batalla
   */
  const createRoom = async () => {
    setIsCreating(true)
    try {
      const response = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      })
      const data = await response.json()
      if (data.roomId) {
        router.push(`/battle/${data.roomId}`)
      }
    } catch (error) {
      console.error('Error creando sala:', error)
      alert('Error al crear la sala. Intenta de nuevo.')
    } finally {
      setIsCreating(false)
    }
  }

  /**
   * Se une a una sala existente
   */
  const joinRoom = () => {
    if (roomId.trim()) {
      router.push(`/battle/${roomId.trim()}`)
    } else {
      alert('Por favor ingresa un ID de sala válido')
    }
  }

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '100vh',
      padding: '20px',
      color: 'white',
    }}>
      <h1 style={{
        fontSize: '3rem',
        marginBottom: '2rem',
        textAlign: 'center',
        textShadow: '2px 2px 4px rgba(0,0,0,0.3)',
      }}>
      🎤 Batalla de Rap
      </h1>
      
      <div style={{
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        backdropFilter: 'blur(10px)',
        padding: '2rem',
        borderRadius: '20px',
        boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
        width: '100%',
        maxWidth: '500px',
      }}>
        <button
          onClick={createRoom}
          disabled={isCreating}
          style={{
            width: '100%',
            padding: '1rem',
            fontSize: '1.2rem',
            fontWeight: 'bold',
            backgroundColor: '#4CAF50',
            color: 'white',
            border: 'none',
            borderRadius: '10px',
            cursor: isCreating ? 'not-allowed' : 'pointer',
            marginBottom: '1.5rem',
            opacity: isCreating ? 0.7 : 1,
            transition: 'all 0.3s',
          }}
        >
          {isCreating ? 'Creando...' : 'Crear Nueva Batalla'}
        </button>

        <div style={{ textAlign: 'center', marginBottom: '1rem' }}>
          <span style={{ fontSize: '1.1rem' }}>O</span>
        </div>

        <div style={{ marginBottom: '1rem' }}>
          <input
            type="text"
            placeholder="Ingresa el ID de la sala"
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && joinRoom()}
            style={{
              width: '100%',
              padding: '0.8rem',
              fontSize: '1rem',
              borderRadius: '10px',
              border: '2px solid rgba(255,255,255,0.3)',
              backgroundColor: 'rgba(255,255,255,0.1)',
              color: 'white',
              marginBottom: '1rem',
            }}
          />
          <button
            onClick={joinRoom}
            style={{
              width: '100%',
              padding: '0.8rem',
              fontSize: '1.1rem',
              fontWeight: 'bold',
              backgroundColor: '#2196F3',
              color: 'white',
              border: 'none',
              borderRadius: '10px',
              cursor: 'pointer',
              transition: 'all 0.3s',
            }}
          >
            Unirse a Batalla
          </button>
        </div>
      </div>
    </div>
  )
}
