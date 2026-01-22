import { NextRequest, NextResponse } from 'next/server'
import { createRoom, getRoom } from '@/lib/roomManager'

/**
 * POST /api/rooms - Crea una nueva sala
 */
export async function POST(request: NextRequest) {
  try {
    const roomId = await createRoom()
    return NextResponse.json({ roomId, success: true })
  } catch (error) {
    console.error('Error creando sala:', error)
    return NextResponse.json(
      { error: 'Error al crear la sala' },
      { status: 500 }
    )
  }
}

/**
 * GET /api/rooms?roomId=ABC123 - Obtiene el estado de una sala
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const roomId = searchParams.get('roomId')
    
    if (!roomId) {
      return NextResponse.json(
        { error: 'roomId es requerido' },
        { status: 400 }
      )
    }
    
    const room = await getRoom(roomId)
    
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
