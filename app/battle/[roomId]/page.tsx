'use client'

import { useEffect, useState, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { WebRTCClient } from '@/lib/webrtc'
import { BeatSynchronizer } from '@/lib/beatSync'
import { AudioRecorder } from '@/lib/audioRecorder'
import ConnectionStatus from '@/components/ConnectionStatus'
import BeatSelector from '@/components/BeatSelector'
import AudioControls from '@/components/AudioControls'

/**
 * Página principal de batalla de rap
 * Maneja la conexión WebRTC, sincronización de beats y transmisión de audio
 */
export default function BattlePage() {
  const params = useParams()
  const router = useRouter()
  const roomId = params.roomId as string

  // Estado de la conexión
  const [connectionState, setConnectionState] = useState<RTCPeerConnectionState | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const [isInitiator, setIsInitiator] = useState(false)
  const [userId, setUserId] = useState<string>('')

  // Estado del beat
  const [beatLoaded, setBeatLoaded] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [selectedBeatUrl, setSelectedBeatUrl] = useState<string | null>(null)
  
  // Estado de ready
  const [isReady, setIsReady] = useState(false)
  const [opponentReady, setOpponentReady] = useState(false)
  const [battleStarted, setBattleStarted] = useState(false)

  // Referencias a las instancias
  const webrtcRef = useRef<WebRTCClient | null>(null)
  const beatSyncRef = useRef<BeatSynchronizer | null>(null)
  const audioRecorderRef = useRef<AudioRecorder | null>(null)
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null)
  const signalingPollIntervalRef = useRef<NodeJS.Timeout | null>(null)

  /**
   * Enviar beat seleccionado cuando se conecta
   */
  useEffect(() => {
    if (isConnected && isInitiator && selectedBeatUrl && webrtcRef.current) {
      webrtcRef.current.sendMessage({
        type: 'beat-selected',
        beatUrl: selectedBeatUrl,
      })
    }
  }, [isConnected, isInitiator, selectedBeatUrl])

  /**
   * Inicializa la conexión cuando se monta el componente
   */
  useEffect(() => {
    initializeRoom()

    // Agregar listener para cuando el usuario cierra la pestaña/navegador
    const handleBeforeUnload = () => {
      cleanup()
    }

    // Agregar listener para cuando la página se oculta (cambio de pestaña, etc.)
    const handleVisibilityChange = () => {
      if (document.hidden) {
        // Opcional: puedes hacer algo cuando la pestaña se oculta
      }
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      // Limpiar recursos al desmontar
      cleanup()
      window.removeEventListener('beforeunload', handleBeforeUnload)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId])

  /**
   * Inicializa la sala y determina si es iniciador o receptor
   */
  const initializeRoom = async () => {
    try {
      console.log('Iniciando inicialización de sala...')
      
      // Verificar si la sala existe
      const response = await fetch(`/api/rooms?roomId=${roomId}`)
      console.log('Respuesta de verificación de sala:', response.status)
      
      if (response.status === 404) {
        alert('Sala no encontrada')
        router.push('/')
        return
      }

      const roomData = await response.json()
      console.log('Datos de sala:', roomData)
      
      // Determinar si es iniciador (primer usuario) o receptor
      const willBeInitiator = roomData.userCount === 0
      console.log('Será iniciador:', willBeInitiator)
      setIsInitiator(willBeInitiator)

      // Agregar usuario a la sala
      console.log('Agregando usuario a la sala...')
      const addUserResponse = await fetch(`/api/rooms/${roomId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })

      if (!addUserResponse.ok) {
        const errorData = await addUserResponse.json()
        console.error('Error agregando usuario:', errorData)
        
        if (addUserResponse.status === 404) {
          alert('Sala no encontrada. La sala puede haber expirado.')
        } else if (addUserResponse.status === 400) {
          alert(errorData.message || 'La sala está llena o no se pudo agregar el usuario.')
        } else {
          alert('Error al conectar a la sala. Intenta de nuevo.')
        }
        
        router.push('/')
        return
      }

      const addUserData = await addUserResponse.json()
      console.log('Usuario agregado:', addUserData)
      
      if (!addUserData.userId) {
        throw new Error('No se recibió userId del servidor')
      }
      setUserId(addUserData.userId)

      // Inicializar componentes
      console.log('Inicializando WebRTC...')
      await initializeWebRTC(willBeInitiator)
      console.log('WebRTC inicializado, estado actual:', webrtcRef.current?.getConnectionState())
      
      console.log('Inicializando BeatSync...')
      await initializeBeatSync()
      console.log('BeatSync inicializado')
      
      console.log('Inicializando AudioRecorder...')
      await initializeAudioRecorder()
      console.log('AudioRecorder inicializado')
      
      console.log('Inicialización completa')

    } catch (error) {
      console.error('Error inicializando sala:', error)
      alert('Error al conectar a la sala: ' + (error instanceof Error ? error.message : 'Error desconocido'))
    }
  }

  /**
   * Inicializa la conexión WebRTC
   */
  const initializeWebRTC = async (isInitiator: boolean) => {
    const webrtc = new WebRTCClient({
      onConnectionStateChange: (state) => {
        setConnectionState(state)
        setIsConnected(state === 'connected')
      },
      onRemoteStream: (stream) => {
        // Reproducir audio remoto
        if (remoteAudioRef.current) {
          remoteAudioRef.current.srcObject = stream
          remoteAudioRef.current.play().catch(console.error)
        }
      },
      onDataChannel: (channel) => {
        // Configurar listener para mensajes de sincronización
        channel.onmessage = (event) => {
          try {
            const message = JSON.parse(event.data)
            handleSyncMessage(message)
          } catch (error) {
            console.error('Error parseando mensaje:', error)
          }
        }
      },
      onIceCandidate: async (candidate) => {
        // Enviar ICE candidate al otro usuario
        if (userId) {
          try {
            await fetch(`/api/rooms/${roomId}/signaling`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                userId,
                type: 'ice-candidate',
                data: candidate.toJSON(),
              }),
            })
          } catch (error) {
            console.error('Error enviando ICE candidate:', error)
          }
        }
      },
      onError: (error) => {
        console.error('Error WebRTC:', error)
        alert('Error en la conexión: ' + error.message)
      },
    })

    await webrtc.initialize(isInitiator)
    webrtcRef.current = webrtc
    
    // Actualizar estado inicial
    const initialState = webrtc.getConnectionState()
    console.log('Estado inicial de WebRTC:', initialState)
    if (initialState) {
      setConnectionState(initialState)
    }

    // Iniciar sistema de señalización
    console.log('=== INICIANDO SISTEMA DE SEÑALIZACIÓN ===')
    startSignaling(isInitiator)
  }

  /**
   * Sistema de señalización usando polling
   * Intercambia ofertas, respuestas e ICE candidates vía API
   */
  const startSignaling = async (isInitiator: boolean) => {
    console.log('startSignaling llamado - isInitiator:', isInitiator, 'userId:', userId, 'webrtcRef:', !!webrtcRef.current)
    if (!webrtcRef.current || !userId) {
      console.error('startSignaling abortado - webrtcRef o userId faltante')
      return
    }

    // Iniciar desde 5 segundos antes para capturar señales que fueron enviadas
    // justo antes de que este usuario empezara a hacer polling
    let lastSignalTime = Date.now() - 5000
    console.log('lastSignalTime inicial:', lastSignalTime)

    // Polling para obtener señales
    const pollSignals = async () => {
      try {
        const url = `/api/rooms/${roomId}/signaling?userId=${userId}&since=${lastSignalTime}`
        const response = await fetch(url)
        
        if (!response.ok) {
          console.error('Error en respuesta de señales:', response.status)
          return
        }
        
        const data = await response.json()

        if (data.signals && data.signals.length > 0) {
          console.log(`✓ Recibidas ${data.signals.length} señal(es)`)
          for (const signal of data.signals) {
            console.log(`  → Procesando señal: ${signal.type} (de: ${signal.from}, timestamp: ${signal.timestamp})`)
            await handleSignaling(signal, isInitiator)
            lastSignalTime = Math.max(lastSignalTime, signal.timestamp)
          }
        }
      } catch (error) {
        console.error('✗ Error obteniendo señales:', error)
      }
    }

    // Hacer un poll inicial inmediato para capturar señales existentes
    console.log('Haciendo poll inicial de señales...')
    await pollSignals()

    // Poll cada 500ms
    const pollInterval = setInterval(() => {
      pollSignals()
    }, 500)
    signalingPollIntervalRef.current = pollInterval
    console.log('Polling de señales iniciado cada 500ms')

    // Si es iniciador, crear y enviar oferta
    // Esperar un poco para que el segundo usuario tenga tiempo de empezar el polling
    if (isInitiator) {
      console.log('Soy iniciador, creando oferta en 2 segundos...')
      // Esperar 2 segundos antes de enviar la oferta para dar tiempo al segundo usuario
      setTimeout(async () => {
        try {
          if (!webrtcRef.current) {
            console.error('WebRTC no está disponible')
            return
          }
          console.log('Creando oferta WebRTC...')
          const offer = await webrtcRef.current.createOffer()
          console.log('Oferta creada:', offer.type, offer.sdp?.substring(0, 50) + '...')
          
          // Enviar oferta
          const response = await fetch(`/api/rooms/${roomId}/signaling`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId,
              type: 'offer',
              data: offer,
            }),
          })
          
          if (response.ok) {
            console.log('✓ Oferta enviada exitosamente')
          } else {
            console.error('✗ Error enviando oferta:', response.status, await response.text())
          }
        } catch (error) {
          console.error('✗ Error creando/enviando oferta:', error)
        }
      }, 2000)
    } else {
      console.log('Esperando oferta del iniciador... (haciendo polling cada 500ms)')
    }
    
    // Log periódico del estado de conexión
    const statusInterval = setInterval(() => {
      if (webrtcRef.current) {
        const state = webrtcRef.current.getConnectionState()
        console.log('Estado de conexión WebRTC:', state)
      }
    }, 2000)
    
    // Limpiar intervalo cuando se desmonte
    return () => {
      clearInterval(statusInterval)
    }
  }


  /**
   * Maneja señales de señalización recibidas
   */
  const handleSignaling = async (signal: any, isInitiator: boolean) => {
    if (!webrtcRef.current) return

    try {
      if (signal.type === 'offer' && !isInitiator) {
        console.log('✓✓✓ OFERTA RECIBIDA - Creando respuesta...')
        // Recibir oferta y crear respuesta
        const answer = await webrtcRef.current.handleOffer(signal.data)
        console.log('✓ Respuesta creada, estado actual:', webrtcRef.current.getConnectionState())
        
        // Enviar respuesta
        const response = await fetch(`/api/rooms/${roomId}/signaling`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId,
            type: 'answer',
            data: answer,
          }),
        })
        
        if (response.ok) {
          console.log('✓✓✓ RESPUESTA ENVIADA EXITOSAMENTE')
        } else {
          console.error('✗ Error enviando respuesta:', response.status)
        }
      } else if (signal.type === 'answer' && isInitiator) {
        console.log('✓✓✓ RESPUESTA RECIBIDA - Estableciendo conexión...')
        // Recibir respuesta
        await webrtcRef.current.handleAnswer(signal.data)
        const state = webrtcRef.current.getConnectionState()
        console.log('✓ Respuesta procesada, estado actual:', state)
        setConnectionState(state)
        setIsConnected(state === 'connected')
      } else if (signal.type === 'ice-candidate') {
        console.log('→ Agregando ICE candidate...')
        // Agregar ICE candidate
        await webrtcRef.current.addIceCandidate(signal.data)
        const state = webrtcRef.current.getConnectionState()
        console.log('✓ ICE candidate agregado, estado:', state)
        setConnectionState(state)
        setIsConnected(state === 'connected')
      }
    } catch (error) {
      console.error('Error manejando señal:', error)
    }
  }

  /**
   * Inicia la batalla (reproduce el beat)
   */
  const startBattle = () => {
    if (!beatSyncRef.current || battleStarted) return
    
    console.log('Iniciando batalla...')
    setBattleStarted(true)
    
    // Reproducir el beat
    if (beatSyncRef.current) {
      beatSyncRef.current.play()
      setIsPlaying(true)
    }
  }
  
  /**
   * Maneja mensajes de sincronización recibidos
   */
  const handleSyncMessage = (message: any) => {
    if (message.type === 'play') {
      const { timestamp, offset } = message
      beatSyncRef.current?.play(timestamp, offset)
      setIsPlaying(true)
    } else if (message.type === 'pause') {
      beatSyncRef.current?.pause()
      setIsPlaying(false)
    } else if (message.type === 'stop') {
      beatSyncRef.current?.stop()
      setIsPlaying(false)
      setCurrentTime(0)
    } else if (message.type === 'ready') {
      setOpponentReady(message.ready)
      console.log('Oponente está ready:', message.ready)
      // Si ambos están ready y conectados, iniciar batalla
      if (isReady && message.ready && isConnected) {
        setTimeout(() => startBattle(), 500) // Pequeño delay para asegurar sincronización
      }
    } else if (message.type === 'beat-selected') {
      // El iniciador seleccionó un beat, cargarlo
      if (!isInitiator && message.beatUrl) {
        handleBeatSelect(message.beatUrl)
      }
    } else if (message.type === 'start-battle') {
      // Iniciar batalla cuando ambos estén ready
      if (isReady && opponentReady) {
        startBattle()
      }
    }
  }
  
  /**
   * Maneja el click en el botón Ready
   */
  const handleReady = () => {
    if (!webrtcRef.current || !isConnected) {
      alert('Espera a que la conexión se establezca')
      return
    }
    
    const newReadyState = !isReady
    setIsReady(newReadyState)
    
    // Enviar estado de ready al otro usuario
    webrtcRef.current.sendMessage({
      type: 'ready',
      ready: newReadyState,
    })
    
    // Si ambos están ready y conectados, iniciar batalla
    if (newReadyState && opponentReady && isConnected) {
      setTimeout(() => startBattle(), 500) // Pequeño delay para asegurar sincronización
    }
  }

  /**
   * Inicializa el sincronizador de beats
   */
  const initializeBeatSync = async () => {
    const beatSync = new BeatSynchronizer({
      onPlay: () => setIsPlaying(true),
      onPause: () => setIsPlaying(false),
      onTimeUpdate: (time) => setCurrentTime(time),
      onEnded: () => {
        setIsPlaying(false)
        setCurrentTime(0)
      },
    })

    await beatSync.initialize()
    beatSyncRef.current = beatSync
  }

  /**
   * Inicializa el grabador de audio
   */
  const initializeAudioRecorder = async () => {
    const recorder = new AudioRecorder({
      onStreamReady: async (stream) => {
        // Agregar stream al WebRTC
        if (webrtcRef.current) {
          await webrtcRef.current.addLocalStream(stream)
        }
      },
      onError: (error) => {
        console.error('Error en grabador:', error)
        alert('Error al acceder al micrófono: ' + error.message)
      },
    })

    audioRecorderRef.current = recorder

    // Iniciar grabación automáticamente
    try {
      await recorder.startRecording()
    } catch (error) {
      console.error('Error iniciando grabación:', error)
    }
  }

  /**
   * Maneja la selección de un beat
   */
  const handleBeatSelect = async (url: string, file?: File) => {
    if (!beatSyncRef.current) return
    
    // Solo el iniciador puede seleccionar el beat
    if (!isInitiator) {
      alert('Solo el creador de la sala puede seleccionar el beat')
      return
    }

    try {
      if (file) {
        await beatSyncRef.current.loadBeatFromFile(file)
      } else {
        await beatSyncRef.current.loadBeat(url)
      }

      setSelectedBeatUrl(url)
      setBeatLoaded(true)
      setDuration(beatSyncRef.current.getDuration())
      
      // Enviar beat seleccionado al otro usuario
      if (webrtcRef.current && isConnected) {
        webrtcRef.current.sendMessage({
          type: 'beat-selected',
          beatUrl: url,
        })
      }
    } catch (error) {
      console.error('Error cargando beat:', error)
      alert('Error al cargar el beat')
    }
  }

  /**
   * Reproduce el beat (sincronizado)
   */
  const handlePlay = () => {
    if (!beatSyncRef.current || !webrtcRef.current) return

    const offset = beatSyncRef.current.getCurrentTime()
    const timestamp = Date.now() + 500 // 500ms de margen para sincronización

    // Enviar comando de play al otro usuario
    webrtcRef.current.sendMessage({
      type: 'play',
      timestamp,
      offset,
    })

    // Reproducir localmente
    beatSyncRef.current.play(timestamp, offset)
    setIsPlaying(true)
  }

  /**
   * Pausa el beat (sincronizado)
   */
  const handlePause = () => {
    if (!beatSyncRef.current || !webrtcRef.current) return

    // Enviar comando de pause al otro usuario
    webrtcRef.current.sendMessage({
      type: 'pause',
    })

    beatSyncRef.current.pause()
    setIsPlaying(false)
  }

  /**
   * Detiene el beat (sincronizado)
   */
  const handleStop = () => {
    if (!beatSyncRef.current || !webrtcRef.current) return

    // Enviar comando de stop al otro usuario
    webrtcRef.current.sendMessage({
      type: 'stop',
    })

    beatSyncRef.current.stop()
    setIsPlaying(false)
    setCurrentTime(0)
  }

  /**
   * Limpia recursos al desmontar
   */
  const cleanup = () => {
    if (signalingPollIntervalRef.current) {
      clearInterval(signalingPollIntervalRef.current)
      signalingPollIntervalRef.current = null
    }
    if (webrtcRef.current) {
      webrtcRef.current.close()
    }
    if (beatSyncRef.current) {
      beatSyncRef.current.dispose()
    }
    if (audioRecorderRef.current) {
      audioRecorderRef.current.dispose()
    }
    
    // Remover usuario de la sala
    if (userId && roomId) {
      // Usar sendBeacon para asegurar que se envíe incluso si la página se cierra
      if (navigator.sendBeacon) {
        const url = `/api/rooms/${roomId}?userId=${userId}`
        navigator.sendBeacon(url, '')
      } else {
        // Fallback a fetch con keepalive
        fetch(`/api/rooms/${roomId}?userId=${userId}`, { 
          method: 'DELETE',
          keepalive: true 
        }).catch(console.error)
      }
    }
  }

  return (
    <div style={{
      minHeight: '100vh',
      padding: '2rem',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
    }}>
      {/* Header */}
      <div style={{
        width: '100%',
        maxWidth: '800px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '2rem',
      }}>
        <h1 style={{
          color: 'white',
          fontSize: '2rem',
          textShadow: '2px 2px 4px rgba(0,0,0,0.3)',
        }}>
          🎤 Batalla de Rap
        </h1>
        <ConnectionStatus 
          connectionState={connectionState} 
          isConnected={isConnected} 
        />
      </div>

      {/* Información de sala */}
      <div style={{
        width: '100%',
        maxWidth: '800px',
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        backdropFilter: 'blur(10px)',
        padding: '1rem',
        borderRadius: '10px',
        marginBottom: '1rem',
        textAlign: 'center',
      }}>
        <p style={{ color: 'white', marginBottom: '0.5rem' }}>
          Sala: <strong>{roomId}</strong>
        </p>
        <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.9rem' }}>
          {isInitiator ? '👑 Creador de la sala' : '👤 Participante'}
        </p>
        <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.8rem', marginTop: '0.5rem' }}>
          Comparte esta URL para que otro rapero se una
        </p>
      </div>

      {/* Selector de beats - Solo para el iniciador */}
      {isInitiator && (
        <div style={{ width: '100%', maxWidth: '800px', marginBottom: '1.5rem' }}>
          <BeatSelector 
            onBeatSelect={handleBeatSelect}
            preloadedBeats={[
              '/beats/beat1.mp3',
              '/beats/beat2.mp3',
            ]}
            disabled={battleStarted}
          />
        </div>
      )}
      
      {/* Mensaje para el participante */}
      {!isInitiator && (
        <div style={{
          width: '100%',
          maxWidth: '800px',
          backgroundColor: 'rgba(255, 255, 255, 0.1)',
          backdropFilter: 'blur(10px)',
          padding: '1rem',
          borderRadius: '10px',
          marginBottom: '1.5rem',
          textAlign: 'center',
        }}>
          <p style={{ color: 'white', fontSize: '0.9rem' }}>
            {selectedBeatUrl ? '✓ Beat seleccionado por el creador' : '⏳ Esperando a que el creador seleccione un beat...'}
          </p>
        </div>
      )}
      
      {/* Botón Ready y estado */}
      {isConnected && beatLoaded && (
        <div style={{
          width: '100%',
          maxWidth: '800px',
          backgroundColor: 'rgba(255, 255, 255, 0.1)',
          backdropFilter: 'blur(10px)',
          padding: '1.5rem',
          borderRadius: '15px',
          marginBottom: '1.5rem',
          textAlign: 'center',
        }}>
          <h3 style={{ color: 'white', marginBottom: '1rem', fontSize: '1.2rem' }}>
            Estado de Preparación
          </h3>
          
          <div style={{
            display: 'flex',
            justifyContent: 'space-around',
            marginBottom: '1rem',
            gap: '1rem',
          }}>
            <div style={{ flex: 1 }}>
              <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.9rem', marginBottom: '0.5rem' }}>
                {isInitiator ? 'Tú (Creador)' : 'Tú (Participante)'}
              </p>
              <div style={{
                padding: '0.5rem',
                backgroundColor: isReady ? 'rgba(76, 175, 80, 0.3)' : 'rgba(255, 255, 255, 0.1)',
                borderRadius: '8px',
                color: 'white',
              }}>
                {isReady ? '✓ Ready' : '⏳ No Ready'}
              </div>
            </div>
            
            <div style={{ flex: 1 }}>
              <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.9rem', marginBottom: '0.5rem' }}>
                {isInitiator ? 'Participante' : 'Creador'}
              </p>
              <div style={{
                padding: '0.5rem',
                backgroundColor: opponentReady ? 'rgba(76, 175, 80, 0.3)' : 'rgba(255, 255, 255, 0.1)',
                borderRadius: '8px',
                color: 'white',
              }}>
                {opponentReady ? '✓ Ready' : '⏳ No Ready'}
              </div>
            </div>
          </div>
          
          <button
            onClick={handleReady}
            disabled={battleStarted}
            style={{
              width: '100%',
              padding: '1rem',
              fontSize: '1.1rem',
              fontWeight: 'bold',
              backgroundColor: isReady 
                ? 'rgba(244, 67, 54, 0.3)' 
                : 'rgba(76, 175, 80, 0.3)',
              border: `2px solid ${isReady ? '#f44336' : '#4CAF50'}`,
              borderRadius: '10px',
              color: 'white',
              cursor: battleStarted ? 'not-allowed' : 'pointer',
              transition: 'all 0.3s',
            }}
          >
            {battleStarted ? '🎤 Batalla en curso...' : (isReady ? '❌ No Ready' : '✅ Ready')}
          </button>
          
          {isReady && opponentReady && !battleStarted && (
            <p style={{ 
              color: '#4CAF50', 
              marginTop: '1rem', 
              fontSize: '0.9rem',
              fontWeight: 'bold',
            }}>
              ¡Ambos están ready! La batalla comenzará automáticamente...
            </p>
          )}
        </div>
      )}

      {/* Controles de audio - Solo cuando la batalla ha comenzado */}
      {battleStarted && beatLoaded && (
        <div style={{ width: '100%', maxWidth: '800px', marginBottom: '1.5rem' }}>
          <AudioControls
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={duration}
            onPlay={handlePlay}
            onPause={handlePause}
            onStop={handleStop}
            disabled={!isConnected}
          />
        </div>
      )}

      {/* Audio element para audio remoto (oculto) */}
      <audio
        ref={remoteAudioRef}
        autoPlay
        style={{ display: 'none' }}
      />

      {/* Botón para volver */}
      <button
        onClick={() => router.push('/')}
        style={{
          padding: '0.8rem 1.5rem',
          backgroundColor: 'rgba(255, 255, 255, 0.1)',
          border: '2px solid rgba(255, 255, 255, 0.3)',
          borderRadius: '10px',
          color: 'white',
          cursor: 'pointer',
          fontSize: '0.9rem',
          marginTop: '2rem',
        }}
      >
        ← Volver al inicio
      </button>
    </div>
  )
}
