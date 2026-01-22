/**
 * Gestor de salas en memoria
 * En producción, esto debería usar Redis o una base de datos
 */

interface SignalingData {
  type: 'offer' | 'answer' | 'ice-candidate'
  data: any
  from: string
  timestamp: number
}

interface Room {
  id: string
  users: string[]
  createdAt: number
  lastActivity: number
  signaling: Map<string, SignalingData[]> // userId -> signals
}

// Almacenamiento en memoria (se reinicia en cada deploy)
const rooms = new Map<string, Room>()

// Limpiar salas inactivas cada 5 minutos
const CLEANUP_INTERVAL = 5 * 60 * 1000
const ROOM_TIMEOUT = 30 * 60 * 1000 // 30 minutos

setInterval(() => {
  const now = Date.now()
  for (const [id, room] of rooms.entries()) {
    if (now - room.lastActivity > ROOM_TIMEOUT) {
      rooms.delete(id)
    }
  }
}, CLEANUP_INTERVAL)

/**
 * Crea una nueva sala
 */
export function createRoom(): string {
  const id = generateRoomId()
  const room: Room = {
    id,
    users: [],
    createdAt: Date.now(),
    lastActivity: Date.now(),
    signaling: new Map(),
  }
  rooms.set(id, room)
  return id
}

/**
 * Crea una sala con un ID específico (útil cuando la sala no existe en esta instancia)
 */
export function createRoomWithId(roomId: string): Room | null {
  // Verificar que el ID sea válido
  if (roomId.length !== 6 || !/^[A-Z0-9]+$/.test(roomId)) {
    return null
  }
  
  // Si la sala ya existe, retornarla
  const existingRoom = rooms.get(roomId)
  if (existingRoom) {
    return existingRoom
  }
  
  // Crear nueva sala con el ID especificado
  const room: Room = {
    id: roomId,
    users: [],
    createdAt: Date.now(),
    lastActivity: Date.now(),
    signaling: new Map(),
  }
  rooms.set(roomId, room)
  return room
}

/**
 * Obtiene el estado de una sala
 */
export function getRoom(roomId: string): Room | null {
  const room = rooms.get(roomId)
  if (room) {
    room.lastActivity = Date.now()
  }
  return room || null
}

/**
 * Agrega un usuario a una sala
 */
export function addUserToRoom(roomId: string, userId: string): boolean {
  const room = rooms.get(roomId)
  if (!room) return false
  
  if (room.users.length >= 2) {
    return false // Sala llena
  }
  
  if (!room.users.includes(userId)) {
    room.users.push(userId)
    room.lastActivity = Date.now()
  }
  return true
}

/**
 * Remueve un usuario de una sala
 */
export function removeUserFromRoom(roomId: string, userId: string): void {
  const room = rooms.get(roomId)
  if (room) {
    room.users = room.users.filter(id => id !== userId)
    room.lastActivity = Date.now()
    
    // Eliminar sala si está vacía
    if (room.users.length === 0) {
      rooms.delete(roomId)
    }
  }
}

/**
 * Almacena una señal de señalización WebRTC
 */
export function addSignaling(roomId: string, userId: string, signal: SignalingData): void {
  const room = rooms.get(roomId)
  if (!room) return

  if (!room.signaling.has(userId)) {
    room.signaling.set(userId, [])
  }

  const signals = room.signaling.get(userId)!
  signals.push(signal)
  room.lastActivity = Date.now()

  // Mantener solo las últimas 50 señales por usuario
  if (signals.length > 50) {
    signals.shift()
  }
}

/**
 * Obtiene señales de señalización para un usuario
 */
export function getSignaling(roomId: string, userId: string, since?: number): SignalingData[] {
  const room = rooms.get(roomId)
  if (!room) return []

  const allSignals: SignalingData[] = []
  
  // Obtener señales de otros usuarios
  for (const [otherUserId, signals] of room.signaling.entries()) {
    if (otherUserId !== userId) {
      if (since) {
        allSignals.push(...signals.filter(s => s.timestamp > since))
      } else {
        allSignals.push(...signals)
      }
    }
  }

  return allSignals.sort((a, b) => a.timestamp - b.timestamp)
}

/**
 * Limpia señales antiguas
 */
export function clearSignaling(roomId: string, userId: string): void {
  const room = rooms.get(roomId)
  if (room) {
    room.signaling.delete(userId)
  }
}

/**
 * Genera un ID único para la sala
 */
function generateRoomId(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  let result = ''
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return result
}
