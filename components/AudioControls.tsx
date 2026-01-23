'use client'

import { useEffect, useState } from 'react'

interface AudioControlsProps {
  isPlaying: boolean
  currentTime: number
  duration: number
  onPlay: () => void
  onPause: () => void
  onStop: () => void
  disabled?: boolean
}

/**
 * Componente de controles de audio para reproducir/pausar beats
 */
export default function AudioControls({ 
  isPlaying,
  currentTime,
  duration,
  onPlay,
  onPause,
  onStop,
  disabled = false,
}: AudioControlsProps) {
  const [volume, setVolume] = useState(1.0)

  /**
   * Formatea el tiempo en formato MM:SS
   */
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  /**
   * Calcula el porcentaje de progreso
   */
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0

  return (
    <div style={{
      backgroundColor: 'rgba(255, 255, 255, 0.1)',
      backdropFilter: 'blur(10px)',
      padding: '1.5rem',
      borderRadius: '15px',
    }}>
      {/* Controles principales */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '1rem',
        marginBottom: '1rem',
      }}>
        <button
          onClick={isPlaying ? onPause : onPlay}
          disabled={disabled}
          style={{
            width: '60px',
            height: '60px',
            borderRadius: '50%',
            backgroundColor: disabled 
              ? 'rgba(255, 255, 255, 0.2)' 
              : isPlaying 
                ? '#f44336' 
                : '#4CAF50',
            border: 'none',
            color: 'white',
            fontSize: '1.5rem',
            cursor: disabled ? 'not-allowed' : 'pointer',
            transition: 'all 0.3s',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {isPlaying ? '⏸️' : '▶️'}
        </button>

        <button
          onClick={onStop}
          disabled={disabled || !isPlaying}
          style={{
            width: '50px',
            height: '50px',
            borderRadius: '50%',
            backgroundColor: disabled 
              ? 'rgba(255, 255, 255, 0.2)' 
              : 'rgba(255, 255, 255, 0.1)',
            border: '2px solid rgba(255, 255, 255, 0.3)',
            color: 'white',
            fontSize: '1.2rem',
            cursor: disabled ? 'not-allowed' : 'pointer',
            transition: 'all 0.3s',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          ⏹️
        </button>
      </div>

      {/* Barra de progreso */}
      <div style={{ marginBottom: '1rem' }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          color: 'rgba(255, 255, 255, 0.8)',
          fontSize: '0.85rem',
          marginBottom: '0.5rem',
        }}>
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(duration)}</span>
        </div>
        <div style={{
          width: '100%',
          height: '6px',
          backgroundColor: 'rgba(255, 255, 255, 0.2)',
          borderRadius: '3px',
          overflow: 'hidden',
        }}>
          <div style={{
            width: `${progress}%`,
            height: '100%',
            backgroundColor: '#4CAF50',
            transition: 'width 0.1s linear',
          }} />
        </div>
      </div>

      {/* Control de volumen */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.5rem',
      }}>
        <span style={{ color: 'white', fontSize: '0.9rem' }}>🔊</span>
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={volume}
          onChange={(e) => setVolume(parseFloat(e.target.value))}
          style={{
            flex: 1,
            height: '6px',
            borderRadius: '3px',
            outline: 'none',
            cursor: 'pointer',
          }}
        />
        <span style={{ color: 'rgba(255, 255, 255, 0.8)', fontSize: '0.85rem', minWidth: '35px' }}>
          {Math.round(volume * 100)}%
        </span>
      </div>
    </div>
  )
}
