import { NextRequest, NextResponse } from 'next/server'
import { getRoom, addUserToRoom, removeUserFromRoom } from '@/lib/roomManager'

/**
 * GET /api/rooms/[roomId] - Obtiene el estado de una sala específica
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { roomId: string } }
) {
  try {
    const room = getRoom(params.roomId)
    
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
  { params }: { params: { roomId: string } }
) {
  try {
    const body = await request.json()
    const userId = body.userId || `user_${Date.now()}_${Math.random()}`
    
    const success = addUserToRoom(params.roomId, userId)
    
    if (!success) {
      return NextResponse.json(
        { error: 'Sala no encontrada o llena' },
        { status: 400 }
      )
    }
    
    return NextResponse.json({ success: true, userId })
  } catch (error) {
    console.error('Error agregando usuario:', error)
    return NextResponse.json(
      { error: 'Error al agregar usuario' },
      { status: 500 }
    )
  }
}

/**
 * DELETE /api/rooms/[roomId] - Remueve un usuario de la sala
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: { roomId: string } }
) {
  try {
    const searchParams = request.nextUrl.searchParams
    const userId = searchParams.get('userId')
    
    if (userId) {
      removeUserFromRoom(params.roomId, userId)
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
