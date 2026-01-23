/**
 * Cliente WebRTC para conexión peer-to-peer
 * Maneja la señalización y establecimiento de conexión P2P
 */

export interface WebRTCEvents {
  onConnectionStateChange: (state: RTCPeerConnectionState) => void
  onRemoteStream: (stream: MediaStream) => void
  onDataChannel: (channel: RTCDataChannel) => void
  onIceCandidate: (candidate: RTCIceCandidate) => void
  onError: (error: Error) => void
}

export class WebRTCClient {
  private pc: RTCPeerConnection | null = null
  private localStream: MediaStream | null = null
  private dataChannel: RTCDataChannel | null = null
  private isInitiator: boolean = false
  private signalingUrl: string = ''
  private events: WebRTCEvents

  constructor(events: WebRTCEvents) {
    this.events = events
  }

  /**
   * Inicializa la conexión WebRTC
   * @param isInitiator - Si es true, crea la oferta. Si es false, espera la oferta.
   * @param signalingUrl - URL base para señalización (API de Vercel)
   */
  async initialize(isInitiator: boolean, signalingUrl: string = ''): Promise<void> {
    this.isInitiator = isInitiator
    this.signalingUrl = signalingUrl

    // Configuración para baja latencia
    const configuration: RTCConfiguration = {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
      ],
      iceCandidatePoolSize: 10,
    }

    this.pc = new RTCPeerConnection(configuration)

    // Notificar estado inicial inmediatamente
    if (this.events.onConnectionStateChange) {
      this.events.onConnectionStateChange(this.pc.connectionState)
    }

    // Manejar cambios de estado de conexión
    this.pc.onconnectionstatechange = () => {
      if (this.pc) {
        this.events.onConnectionStateChange(this.pc.connectionState)
      }
    }

    // Manejar stream remoto (audio del otro usuario)
    this.pc.ontrack = (event) => {
      if (event.streams && event.streams[0]) {
        this.events.onRemoteStream(event.streams[0])
      }
    }

    // Manejar errores ICE
    this.pc.oniceconnectionstatechange = () => {
      if (this.pc?.iceConnectionState === 'failed') {
        this.events.onError(new Error('Conexión ICE falló'))
      }
    }

    // Manejar ICE candidates
    this.pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.events.onIceCandidate(event.candidate)
      }
    }

    // Crear DataChannel para sincronización de comandos
    if (this.isInitiator) {
      this.dataChannel = this.pc.createDataChannel('sync', {
        ordered: true,
      })
      this.setupDataChannel(this.dataChannel)
    } else {
      this.pc.ondatachannel = (event) => {
        this.dataChannel = event.channel
        this.setupDataChannel(this.dataChannel)
      }
    }
  }

  /**
   * Configura el DataChannel para comunicación de comandos
   */
  private setupDataChannel(channel: RTCDataChannel): void {
    channel.onopen = () => {
      console.log('DataChannel abierto')
    }

    channel.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data)
        this.events.onDataChannel(channel)
      } catch (error) {
        console.error('Error parseando mensaje DataChannel:', error)
      }
    }

    channel.onerror = (error) => {
      console.error('Error en DataChannel:', error)
      this.events.onError(new Error('Error en DataChannel'))
    }
  }

  /**
   * Agrega el stream local (micrófono) a la conexión
   */
  async addLocalStream(stream: MediaStream): Promise<void> {
    if (!this.pc) {
      throw new Error('WebRTC no inicializado')
    }

    this.localStream = stream
    stream.getTracks().forEach((track) => {
      if (this.pc) {
        this.pc.addTrack(track, stream)
      }
    })
  }

  /**
   * Crea y envía la oferta WebRTC (solo para el iniciador)
   */
  async createOffer(): Promise<RTCSessionDescriptionInit> {
    if (!this.pc) {
      throw new Error('WebRTC no inicializado')
    }

    if (!this.isInitiator) {
      throw new Error('Solo el iniciador puede crear la oferta')
    }

    const offer = await this.pc.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: false,
    })

    await this.pc.setLocalDescription(offer)
    return offer
  }

  /**
   * Procesa la oferta recibida y crea la respuesta (solo para el receptor)
   */
  async handleOffer(offer: RTCSessionDescriptionInit): Promise<RTCSessionDescriptionInit> {
    if (!this.pc) {
      throw new Error('WebRTC no inicializado')
    }

    if (this.isInitiator) {
      throw new Error('El iniciador no puede procesar ofertas')
    }

    await this.pc.setRemoteDescription(new RTCSessionDescription(offer))
    const answer = await this.pc.createAnswer()
    await this.pc.setLocalDescription(answer)
    return answer
  }

  /**
   * Procesa la respuesta recibida (solo para el iniciador)
   */
  async handleAnswer(answer: RTCSessionDescriptionInit): Promise<void> {
    if (!this.pc) {
      throw new Error('WebRTC no inicializado')
    }

    if (!this.isInitiator) {
      throw new Error('Solo el iniciador puede procesar respuestas')
    }

    await this.pc.setRemoteDescription(new RTCSessionDescription(answer))
  }

  /**
   * Agrega un ICE candidate
   */
  async addIceCandidate(candidate: RTCIceCandidateInit): Promise<void> {
    if (!this.pc) {
      throw new Error('WebRTC no inicializado')
    }

    try {
      await this.pc.addIceCandidate(new RTCIceCandidate(candidate))
    } catch (error) {
      console.error('Error agregando ICE candidate:', error)
    }
  }

  /**
   * Envía un mensaje a través del DataChannel
   */
  sendMessage(message: any): void {
    if (this.dataChannel && this.dataChannel.readyState === 'open') {
      this.dataChannel.send(JSON.stringify(message))
    } else {
      console.warn('DataChannel no está abierto')
    }
  }

  /**
   * Cierra la conexión y limpia recursos
   */
  close(): void {
    if (this.localStream) {
      this.localStream.getTracks().forEach((track) => track.stop())
      this.localStream = null
    }

    if (this.dataChannel) {
      this.dataChannel.close()
      this.dataChannel = null
    }

    if (this.pc) {
      this.pc.close()
      this.pc = null
    }
  }

  /**
   * Obtiene el estado actual de la conexión
   */
  getConnectionState(): RTCPeerConnectionState | null {
    return this.pc?.connectionState || null
  }
}
