/**
 * Gestor de salas usando Vercel KV (Redis)
 * Persiste datos entre invocaciones de funciones serverless
 */

import { kv, isKVConfigured } from './kv'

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
  signaling: Record<string, SignalingData[]> // userId -> signals (serializable)
}

// Fallback a memoria si KV no está configurado
const memoryRooms = new Map<string, Room>()
const ROOM_TIMEOUT = 30 * 60 * 1000 // 30 minutos

/**
 * Obtiene el prefijo de la clave para una sala
 */
function getRoomKey(roomId: string): string {
  return `room:${roomId}`
}

/**
 * Obtiene el prefijo de la clave para señales de señalización
 */
function getSignalingKey(roomId: string, userId: string): string {
  return `signaling:${roomId}:${userId}`
}

/**
 * Verifica si debemos usar KV o memoria
 */
async function shouldUseKV(): Promise<boolean> {
  try {
    return await isKVConfigured()
  } catch {
    return false
  }
}

/**
 * Crea una nueva sala
 */
export async function createRoom(): Promise<string> {
  const id = generateRoomId()
  const room: Room = {
    id,
    users: [],
    createdAt: Date.now(),
    lastActivity: Date.now(),
    signaling: {},
  }

  if (await shouldUseKV()) {
    await kv.set(getRoomKey(id), room, { ex: Math.floor(ROOM_TIMEOUT / 1000) })
  } else {
    memoryRooms.set(id, room)
  }

  return id
}

/**
 * Crea una sala con un ID específico (útil cuando la sala no existe en esta instancia)
 */
export async function createRoomWithId(roomId: string): Promise<Room | null> {
  // Verificar que el ID sea válido
  if (roomId.length !== 6 || !/^[A-Z0-9]+$/.test(roomId)) {
    return null
  }

  if (await shouldUseKV()) {
    // Verificar si la sala ya existe
    const existing = await kv.get<Room>(getRoomKey(roomId))
    if (existing) {
      return existing
    }

    // Crear nueva sala
    const room: Room = {
      id: roomId,
      users: [],
      createdAt: Date.now(),
      lastActivity: Date.now(),
      signaling: {},
    }
    await kv.set(getRoomKey(roomId), room, { ex: Math.floor(ROOM_TIMEOUT / 1000) })
    return room
  } else {
    // Modo memoria
    const existing = memoryRooms.get(roomId)
    if (existing) {
      return existing
    }

    const room: Room = {
      id: roomId,
      users: [],
      createdAt: Date.now(),
      lastActivity: Date.now(),
      signaling: {},
    }
    memoryRooms.set(roomId, room)
    return room
  }
}

/**
 * Obtiene el estado de una sala
 */
export async function getRoom(roomId: string, updateActivity: boolean = false): Promise<Room | null> {
  if (await shouldUseKV()) {
    const room = await kv.get<Room>(getRoomKey(roomId))
    if (room && updateActivity) {
      // Solo actualizar lastActivity si se solicita explícitamente
      room.lastActivity = Date.now()
      await kv.set(getRoomKey(roomId), room, { ex: Math.floor(ROOM_TIMEOUT / 1000) })
    }
    return room
  } else {
    const room = memoryRooms.get(roomId)
    if (room && updateActivity) {
      room.lastActivity = Date.now()
    }
    return room || null
  }
}

/**
 * Guarda una sala (helper interno)
 */
async function saveRoom(room: Room): Promise<void> {
  if (await shouldUseKV()) {
    await kv.set(getRoomKey(room.id), room, { ex: Math.floor(ROOM_TIMEOUT / 1000) })
  } else {
    memoryRooms.set(room.id, room)
  }
}

/**
 * Agrega un usuario a una sala
 * Si el usuario ya existe, lo reemplaza (reconexión)
 */
export async function addUserToRoom(roomId: string, userId: string): Promise<boolean> {
  const room = await getRoom(roomId)
  if (!room) return false

  // Verificar si el usuario ya está en la sala (reconexión)
  const isReconnecting = room.users.includes(userId)
  
  // Si no es reconexión y la sala está llena, rechazar
  if (!isReconnecting && room.users.length >= 2) {
    return false // Sala llena
  }

  // Remover userId si ya existe (para evitar duplicados o actualizar posición)
  room.users = room.users.filter(id => id !== userId)

  // Agregar el nuevo usuario (o reconectar)
  room.users.push(userId)
  room.lastActivity = Date.now()
  await saveRoom(room)
  return true
}

/**
 * Remueve un usuario de una sala
 */
export async function removeUserFromRoom(roomId: string, userId: string): Promise<void> {
  const room = await getRoom(roomId)
  if (room) {
    room.users = room.users.filter(id => id !== userId)
    room.lastActivity = Date.now()

    // Eliminar sala si está vacía
    if (room.users.length === 0) {
      if (await shouldUseKV()) {
        await kv.del(getRoomKey(roomId))
      } else {
        memoryRooms.delete(roomId)
      }
    } else {
      await saveRoom(room)
    }
  }
}

/**
 * Almacena una señal de señalización WebRTC
 */
export async function addSignaling(roomId: string, userId: string, signal: SignalingData): Promise<void> {
  const room = await getRoom(roomId)
  if (!room) return

  if (!room.signaling[userId]) {
    room.signaling[userId] = []
  }

  const signals = room.signaling[userId]
  signals.push(signal)
  room.lastActivity = Date.now()

  // Mantener solo las últimas 50 señales por usuario
  if (signals.length > 50) {
    signals.shift()
  }

  await saveRoom(room)
}

/**
 * Obtiene señales de señalización para un usuario
 */
export async function getSignaling(roomId: string, userId: string, since?: number): Promise<SignalingData[]> {
  const room = await getRoom(roomId)
  if (!room) return []

  const allSignals: SignalingData[] = []

  // Obtener señales de otros usuarios
  for (const [otherUserId, signals] of Object.entries(room.signaling)) {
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
export async function clearSignaling(roomId: string, userId: string): Promise<void> {
  const room = await getRoom(roomId)
  if (room) {
    delete room.signaling[userId]
    await saveRoom(room)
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
