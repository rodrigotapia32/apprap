/**
 * Grabador de audio para capturar voz del micrófono
 * Se integra con WebRTC para transmisión en tiempo real
 */

export interface AudioRecorderEvents {
  onStreamReady: (stream: MediaStream) => void
  onError: (error: Error) => void
}

export class AudioRecorder {
  private stream: MediaStream | null = null
  private events: AudioRecorderEvents

  constructor(events: AudioRecorderEvents) {
    this.events = events
  }

  /**
   * Solicita acceso al micrófono y obtiene el stream
   */
  async startRecording(): Promise<MediaStream> {
    try {
      // Solicitar acceso al micrófono con configuración optimizada para baja latencia
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          latency: 0.01, // Baja latencia (10ms)
          sampleRate: 48000, // Alta calidad
        },
        video: false,
      })

      this.events.onStreamReady(this.stream)
      return this.stream
    } catch (error) {
      const err = error instanceof Error 
        ? error 
        : new Error('Error al acceder al micrófono')
      
      this.events.onError(err)
      throw err
    }
  }

  /**
   * Detiene la grabación y cierra el stream
   */
  stopRecording(): void {
    if (this.stream) {
      this.stream.getTracks().forEach((track) => {
        track.stop()
      })
      this.stream = null
    }
  }

  /**
   * Verifica si hay un stream activo
   */
  isRecording(): boolean {
    return this.stream !== null && this.stream.active
  }

  /**
   * Obtiene el stream actual (si existe)
   */
  getStream(): MediaStream | null {
    return this.stream
  }

  /**
   * Limpia recursos
   */
  dispose(): void {
    this.stopRecording()
  }
}
