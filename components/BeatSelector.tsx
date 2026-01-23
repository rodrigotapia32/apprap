'use client'

import { useState, useRef } from 'react'

interface BeatSelectorProps {
  onBeatSelect: (url: string, file?: File) => void
  preloadedBeats?: string[]
  disabled?: boolean
}

/**
 * Componente para seleccionar beats (pre-cargados o subir archivo)
 */
export default function BeatSelector({ onBeatSelect, preloadedBeats = [], disabled = false }: BeatSelectorProps) {
  const [selectedBeat, setSelectedBeat] = useState<string | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  /**
   * Maneja la selección de un beat pre-cargado
   */
  const handlePreloadedBeatSelect = (beatUrl: string) => {
    setSelectedBeat(beatUrl)
    onBeatSelect(beatUrl)
  }

  /**
   * Maneja la subida de un archivo de beat
   */
  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    // Validar que sea un archivo de audio
    if (!file.type.startsWith('audio/')) {
      alert('Por favor selecciona un archivo de audio válido')
      return
    }

    setIsUploading(true)
    try {
      // Crear URL local para el archivo
      const url = URL.createObjectURL(file)
      setSelectedBeat(url)
      onBeatSelect(url, file)
    } catch (error) {
      console.error('Error procesando archivo:', error)
      alert('Error al procesar el archivo')
    } finally {
      setIsUploading(false)
    }
  }

  /**
   * Abre el selector de archivos
   */
  const handleUploadClick = () => {
    fileInputRef.current?.click()
  }

  return (
    <div style={{
      backgroundColor: 'rgba(255, 255, 255, 0.1)',
      backdropFilter: 'blur(10px)',
      padding: '1.5rem',
      borderRadius: '15px',
      marginBottom: '1.5rem',
    }}>
      <h3 style={{
        color: 'white',
        marginBottom: '1rem',
        fontSize: '1.2rem',
      }}>
        Seleccionar Beat
      </h3>

      {/* Beats pre-cargados */}
      {preloadedBeats.length > 0 && (
        <div style={{ marginBottom: '1rem' }}>
          <p style={{ color: 'rgba(255,255,255,0.8)', marginBottom: '0.5rem', fontSize: '0.9rem' }}>
            Beats disponibles ({preloadedBeats.length}):
          </p>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
            gap: '0.5rem',
          }}>
            {preloadedBeats.map((beat, index) => {
              // Extraer nombre del beat del path
              const beatName = beat.split('/').pop()?.replace('.mp3', '') || `Beat ${index + 1}`
              return (
              <button
                key={index}
                onClick={() => handlePreloadedBeatSelect(beat)}
                disabled={disabled}
                style={{
                  padding: '0.8rem',
                  backgroundColor: selectedBeat === beat 
                    ? 'rgba(76, 175, 80, 0.3)' 
                    : 'rgba(255, 255, 255, 0.1)',
                  border: selectedBeat === beat 
                    ? '2px solid #4CAF50' 
                    : '2px solid transparent',
                  borderRadius: '10px',
                  color: 'white',
                  cursor: disabled ? 'not-allowed' : 'pointer',
                  opacity: disabled ? 0.5 : 1,
                  transition: 'all 0.3s',
                  fontSize: '0.9rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                }}
              >
                🎵 {beatName}
              </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Subir beat */}
      <div>
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          onChange={handleFileSelect}
          style={{ display: 'none' }}
        />
        <button
          onClick={handleUploadClick}
          disabled={isUploading || disabled}
          style={{
            width: '100%',
            padding: '0.8rem',
            backgroundColor: (isUploading || disabled)
              ? 'rgba(255, 255, 255, 0.2)' 
              : 'rgba(33, 150, 243, 0.3)',
            border: '2px dashed rgba(255, 255, 255, 0.3)',
            borderRadius: '10px',
            color: 'white',
            cursor: (isUploading || disabled) ? 'not-allowed' : 'pointer',
            opacity: disabled ? 0.5 : 1,
            transition: 'all 0.3s',
            fontSize: '0.9rem',
          }}
        >
          {isUploading ? 'Procesando...' : '📁 Subir Beat'}
        </button>
      </div>

      {selectedBeat && (
        <div style={{
          marginTop: '1rem',
          padding: '0.5rem',
          backgroundColor: 'rgba(76, 175, 80, 0.2)',
          borderRadius: '8px',
          color: 'white',
          fontSize: '0.85rem',
        }}>
          ✓ Beat seleccionado
        </div>
      )}
    </div>
  )
}
