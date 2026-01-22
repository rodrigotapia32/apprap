/**
 * Sincronizador de beats usando Web Audio API
 * Garantiza reproducción sincronizada sin delay entre ambos usuarios
 */

export interface BeatSyncEvents {
  onPlay: () => void
  onPause: () => void
  onTimeUpdate: (currentTime: number) => void
  onEnded: () => void
}

export class BeatSynchronizer {
  private audioContext: AudioContext | null = null
  private audioBuffer: AudioBuffer | null = null
  private sourceNode: AudioBufferSourceNode | null = null
  private gainNode: GainNode | null = null
  private startTime: number = 0
  private pausedTime: number = 0
  private isPlaying: boolean = false
  private events: BeatSyncEvents
  private animationFrameId: number | null = null

  constructor(events: BeatSyncEvents) {
    this.events = events
  }

  /**
   * Inicializa el AudioContext
   */
  async initialize(): Promise<void> {
    if (this.audioContext) {
      return
    }

    // Crear AudioContext con configuración para baja latencia
    this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
      latencyHint: 'interactive', // Baja latencia
    })

    // Crear nodo de ganancia para control de volumen
    this.gainNode = this.audioContext.createGain()
    this.gainNode.connect(this.audioContext.destination)
  }

  /**
   * Carga un beat desde una URL
   */
  async loadBeat(url: string): Promise<void> {
    if (!this.audioContext) {
      await this.initialize()
    }

    if (!this.audioContext) {
      throw new Error('No se pudo inicializar AudioContext')
    }

    try {
      const response = await fetch(url)
      const arrayBuffer = await response.arrayBuffer()
      this.audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer)
    } catch (error) {
      console.error('Error cargando beat:', error)
      throw new Error('No se pudo cargar el beat')
    }
  }

  /**
   * Carga un beat desde un File
   */
  async loadBeatFromFile(file: File): Promise<void> {
    if (!this.audioContext) {
      await this.initialize()
    }

    if (!this.audioContext) {
      throw new Error('No se pudo inicializar AudioContext')
    }

    try {
      const arrayBuffer = await file.arrayBuffer()
      this.audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer)
    } catch (error) {
      console.error('Error cargando beat desde archivo:', error)
      throw new Error('No se pudo cargar el beat')
    }
  }

  /**
   * Reproduce el beat desde un timestamp específico
   * @param startTimestamp - Timestamp absoluto cuando debe iniciar (en milisegundos)
   * @param offset - Offset en segundos desde donde iniciar el beat
   */
  play(startTimestamp?: number, offset: number = 0): void {
    if (!this.audioContext || !this.audioBuffer) {
      throw new Error('Beat no cargado')
    }

    if (this.isPlaying) {
      this.stop()
    }

    // Calcular el tiempo de inicio
    let playTime: number

    if (startTimestamp) {
      // Sincronización con timestamp compartido
      const now = Date.now()
      const delay = Math.max(0, startTimestamp - now)
      playTime = this.audioContext.currentTime + delay / 1000
    } else {
      // Reproducción inmediata
      playTime = this.audioContext.currentTime
    }

    // Crear nuevo source node
    this.sourceNode = this.audioContext.createBufferSource()
    this.sourceNode.buffer = this.audioBuffer
    this.sourceNode.connect(this.gainNode!)

    // Configurar eventos
    this.sourceNode.onended = () => {
      this.isPlaying = false
      this.pausedTime = 0
      this.events.onEnded()
      this.stopTimeUpdate()
    }

    // Iniciar reproducción
    this.sourceNode.start(playTime, offset)
    this.startTime = playTime - offset
    this.isPlaying = true

    this.events.onPlay()
    this.startTimeUpdate()
  }

  /**
   * Pausa la reproducción
   */
  pause(): void {
    if (!this.isPlaying || !this.sourceNode || !this.audioContext) {
      return
    }

    const currentTime = this.audioContext.currentTime
    this.pausedTime = currentTime - this.startTime

    this.sourceNode.stop()
    this.sourceNode = null
    this.isPlaying = false

    this.events.onPause()
    this.stopTimeUpdate()
  }

  /**
   * Detiene la reproducción completamente
   */
  stop(): void {
    if (this.sourceNode) {
      try {
        this.sourceNode.stop()
      } catch (error) {
        // Ignorar error si ya está detenido
      }
      this.sourceNode = null
    }

    this.isPlaying = false
    this.pausedTime = 0
    this.startTime = 0

    this.stopTimeUpdate()
  }

  /**
   * Obtiene el tiempo actual de reproducción en segundos
   */
  getCurrentTime(): number {
    if (!this.audioContext || !this.audioBuffer) {
      return 0
    }

    if (!this.isPlaying) {
      return this.pausedTime
    }

    return this.audioContext.currentTime - this.startTime
  }

  /**
   * Obtiene la duración total del beat en segundos
   */
  getDuration(): number {
    return this.audioBuffer?.duration || 0
  }

  /**
   * Establece el volumen (0.0 a 1.0)
   */
  setVolume(volume: number): void {
    if (this.gainNode) {
      this.gainNode.gain.value = Math.max(0, Math.min(1, volume))
    }
  }

  /**
   * Inicia el loop de actualización de tiempo
   */
  private startTimeUpdate(): void {
    if (this.animationFrameId !== null) {
      return
    }

    const update = () => {
      if (this.isPlaying) {
        this.events.onTimeUpdate(this.getCurrentTime())
        this.animationFrameId = requestAnimationFrame(update)
      }
    }

    update()
  }

  /**
   * Detiene el loop de actualización de tiempo
   */
  private stopTimeUpdate(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId)
      this.animationFrameId = null
    }
  }

  /**
   * Limpia recursos
   */
  dispose(): void {
    this.stop()

    if (this.audioContext) {
      this.audioContext.close().catch(console.error)
      this.audioContext = null
    }

    this.audioBuffer = null
    this.gainNode = null
  }
}
