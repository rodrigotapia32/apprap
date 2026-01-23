import { NextRequest, NextResponse } from 'next/server'
import { getRoom, addUserToRoom, removeUserFromRoom, createRoomWithId } from '@/lib/roomManager'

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
    
    // Verificar que la sala existe primero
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
    if (room.users.length >= 2) {
      // Intentar limpiar usuarios inactivos antes de rechazar
      // Esto ayuda a remover usuarios "fantasma" que no se limpiaron correctamente
      const cleanedRoom = await getRoom(resolvedParams.roomId)
      if (cleanedRoom && cleanedRoom.users.length >= 2) {
        return NextResponse.json(
          { 
            error: 'Sala llena',
            roomId: resolvedParams.roomId,
            userCount: cleanedRoom.users.length,
            message: 'La sala ya tiene 2 usuarios. Si crees que esto es un error, espera unos segundos e intenta de nuevo.'
          },
          { status: 400 }
        )
      }
      // Si después de limpiar hay espacio, continuar
      room = cleanedRoom || room
    }
    
    const success = await addUserToRoom(resolvedParams.roomId, userId)
    
    // Obtener la sala actualizada para el conteo correcto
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
