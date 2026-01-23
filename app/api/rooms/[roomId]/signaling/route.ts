import { NextRequest, NextResponse } from 'next/server'
import { addSignaling, getSignaling, clearSignaling } from '@/lib/roomManager'

/**
 * POST /api/rooms/[roomId]/signaling - Envía una señal de señalización WebRTC
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> | { roomId: string } }
) {
  try {
    // Next.js 14+ puede requerir await en params
    const resolvedParams = await Promise.resolve(params)
    const body = await request.json()
    const { userId, type, data } = body

    if (!userId || !type || !data) {
      return NextResponse.json(
        { error: 'userId, type y data son requeridos' },
        { status: 400 }
      )
    }

    await addSignaling(resolvedParams.roomId, userId, {
      type,
      data,
      from: userId,
      timestamp: Date.now(),
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error enviando señal:', error)
    return NextResponse.json(
      { error: 'Error al enviar señal' },
      { status: 500 }
    )
  }
}

/**
 * GET /api/rooms/[roomId]/signaling?userId=xxx&since=timestamp - Obtiene señales de señalización
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> | { roomId: string } }
) {
  try {
    // Next.js 14+ puede requerir await en params
    const resolvedParams = await Promise.resolve(params)
    const searchParams = request.nextUrl.searchParams
    const userId = searchParams.get('userId')
    const since = searchParams.get('since')

    if (!userId) {
      return NextResponse.json(
        { error: 'userId es requerido' },
        { status: 400 }
      )
    }

    const signals = await getSignaling(
      resolvedParams.roomId,
      userId,
      since ? parseInt(since) : undefined
    )

    return NextResponse.json({ signals })
  } catch (error) {
    console.error('Error obteniendo señales:', error)
    return NextResponse.json(
      { error: 'Error al obtener señales' },
      { status: 500 }
    )
  }
}

/**
 * DELETE /api/rooms/[roomId]/signaling?userId=xxx - Limpia señales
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
      await clearSignaling(resolvedParams.roomId, userId)
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error limpiando señales:', error)
    return NextResponse.json(
      { error: 'Error al limpiar señales' },
      { status: 500 }
    )
  }
}
