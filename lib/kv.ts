/**
 * Cliente Vercel KV
 * Configuración y utilidades para acceder a Vercel KV
 */

import { kv } from '@vercel/kv'

export { kv }

/**
 * Verifica si KV está configurado correctamente
 */
export async function isKVConfigured(): Promise<boolean> {
  try {
    // Verificar si las variables de entorno están configuradas
    if (!process.env.KV_REST_API_URL || !process.env.KV_REST_API_TOKEN) {
      return false
    }
    // Intentar una operación simple para verificar la conexión
    await kv.get('__kv_test__')
    return true
  } catch (error) {
    // Si hay error, KV no está configurado o no está disponible
    return false
  }
}
