import { NextRequest, NextResponse } from 'next/server'
import { getRoom, addUserToRoom, removeUserFromRoom, createRoomWithId } from '@/lib/roomManager'
import { kv } from '@/lib/kv'
import { isKVConfigured } from '@/lib/kv'

// Constantes para limpieza
const ROOM_TIMEOUT = 30 * 60 * 1000 // 30 minutos

function getRoomKey(roomId: string): string {
  return `room:${roomId}`
}

async function shouldUseKV(): Promise<boolean> {
  return await isKVConfigured()
}

/**
 * GET /api/rooms/[roomId] - Obtiene el estado de una sala específica
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> | { roomId: string } }
) {
  try {
    // Next.js 14+ puede requerir await en params
    const resolvedParams = await Promise.resolve(params)
    const room = await getRoom(resolvedParams.roomId)
    
    if (!room) {
      return NextResponse.json(
        { error: 'Sala no encontrada' },
        { status: 404 }
      )
    }
    
    return NextResponse.json({
      roomId: room.id,
      userCount: room.users.length,
      isFull: room.users.length >= 2,
    })
  } catch (error) {
    console.error('Error obteniendo sala:', error)
    return NextResponse.json(
      { error: 'Error al obtener la sala' },
      { status: 500 }
    )
  }
}

/**
 * POST /api/rooms/[roomId] - Agrega un usuario a la sala
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> | { roomId: string } }
) {
  try {
    // Next.js 14+ puede requerir await en params
    const resolvedParams = await Promise.resolve(params)
    
    // Manejar body vacío o mal formado
    let body: any = {}
    try {
      const contentType = request.headers.get('content-type')
      if (contentType?.includes('application/json')) {
        body = await request.json()
      }
    } catch (parseError) {
      // Si el body está vacío o no es JSON válido, usar valores por defecto
      console.log('Body vacío o inválido, usando valores por defecto')
    }

    const userId = body.userId || `user_${Date.now()}_${Math.random()}`
    
    // Verificar que la sala existe primero (sin actualizar actividad)
    let room = await getRoom(resolvedParams.roomId)
    
    // Si la sala no existe, crearla automáticamente
    // Esto es necesario porque en Vercel las funciones serverless son stateless
    // y cada invocación puede estar en una instancia diferente
    // Ahora usamos Vercel KV para persistencia, pero mantenemos esta lógica como fallback
    if (!room) {
      room = await createRoomWithId(resolvedParams.roomId)
      if (!room) {
        return NextResponse.json(
          { 
            error: 'ID de sala inválido',
            roomId: resolvedParams.roomId,
            message: 'El ID de sala debe tener 6 caracteres alfanuméricos'
          },
          { status: 400 }
        )
      }
    }

    // Verificar si la sala está llena
    // Si la sala tiene 2 usuarios pero uno de ellos es el mismo userId que está intentando conectarse,
    // permitir la reconexión (puede ser que el usuario se desconectó y se está reconectando)
    const isReconnecting = room.users.includes(userId)
    
    // Si la sala está llena y no es una reconexión, verificar si hay usuarios inactivos
    // Estrategia más agresiva: si la sala tiene 2 usuarios pero no hay señales recientes,
    // asumir que están desconectados y limpiar
    if (room.users.length >= 2 && !isReconnecting) {
      const now = Date.now()
      const INACTIVE_THRESHOLD = 15 * 1000 // 15 segundos
      
      // Verificar si hay actividad reciente de señalización
      // Si no hay señales en los últimos 15 segundos, los usuarios probablemente se desconectaron
      let hasRecentActivity = false
      
      // Revisar si hay señales de señalización recientes
      for (const [uid, signals] of Object.entries(room.signaling || {})) {
        if (signals && signals.length > 0) {
          const lastSignal = signals[signals.length - 1]
          if (lastSignal && (now - lastSignal.timestamp) < INACTIVE_THRESHOLD) {
            hasRecentActivity = true
            break
          }
        }
      }
      
      // Si no hay actividad reciente, limpiar todos los usuarios (asumir que se desconectaron)
      if (!hasRecentActivity) {
        console.log(`Limpiando usuarios inactivos de sala ${resolvedParams.roomId} - sin actividad reciente`)
        room.users = []
        room.lastActivity = Date.now()
        // Guardar la sala actualizada
        if (await shouldUseKV()) {
          await kv.set(getRoomKey(resolvedParams.roomId), room, { ex: Math.floor(ROOM_TIMEOUT / 1000) })
        }
      } else {
        // Si hay actividad reciente, la sala realmente está llena
        return NextResponse.json(
          { 
            error: 'Sala llena',
            roomId: resolvedParams.roomId,
            userCount: room.users.length,
            message: 'La sala ya tiene 2 usuarios activos. Si crees que esto es un error, espera unos segundos e intenta de nuevo.'
          },
          { status: 400 }
        )
      }
    }
    
    const success = await addUserToRoom(resolvedParams.roomId, userId)
    
    // Obtener la sala actualizada para el conteo correcto (sin actualizar actividad)
    const updatedRoom = await getRoom(resolvedParams.roomId)
    
    if (!success) {
      return NextResponse.json(
        { 
          error: 'No se pudo agregar el usuario',
          roomId: resolvedParams.roomId,
          userId
        },
        { status: 400 }
      )
    }
    
    return NextResponse.json({ 
      success: true, 
      userId,
      roomId: resolvedParams.roomId,
      userCount: updatedRoom?.users.length || room.users.length
    })
  } catch (error) {
    console.error('Error agregando usuario:', error)
    return NextResponse.json(
      { 
        error: 'Error al agregar usuario',
        message: error instanceof Error ? error.message : 'Error desconocido'
      },
      { status: 500 }
    )
  }
}

/**
 * DELETE /api/rooms/[roomId] - Remueve un usuario de la sala
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> | { roomId: string } }
) {
  try {
    // Next.js 14+ puede requerir await en params
    const resolvedParams = await Promise.resolve(params)
    const searchParams = request.nextUrl.searchParams
    const userId = searchParams.get('userId')
    
    if (userId) {
      await removeUserFromRoom(resolvedParams.roomId, userId)
    }
    
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error removiendo usuario:', error)
    return NextResponse.json(
      { error: 'Error al remover usuario' },
      { status: 500 }
    )
  }
}
