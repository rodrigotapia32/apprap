/**
 * Cliente Vercel KV / Redis
 * Configuración y utilidades para acceder a Redis (Vercel KV o Redis del Marketplace)
 */

import { kv as vercelKv } from '@vercel/kv'
import Redis from 'ioredis'

// Cliente Redis para REDIS_URL (Redis del Marketplace)
let redisClient: Redis | null = null

/**
 * Obtiene el cliente Redis apropiado
 */
function getRedisClient(): Redis | typeof vercelKv {
  // Si tenemos REDIS_URL, usar ioredis
  if (process.env.REDIS_URL && !redisClient) {
    redisClient = new Redis(process.env.REDIS_URL, {
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      lazyConnect: true,
    })
  }
  
  // Si tenemos KV_REST_API_*, usar @vercel/kv
  if (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) {
    return vercelKv
  }
  
  // Si tenemos REDIS_URL, usar el cliente ioredis
  if (redisClient) {
    return redisClient
  }
  
  return vercelKv // Fallback
}

/**
 * Cliente unificado que funciona con ambos tipos de Redis
 */
export const kv = {
  async get<T = any>(key: string): Promise<T | null> {
    const client = getRedisClient()
    if (client instanceof Redis) {
      const value = await client.get(key)
      return value ? JSON.parse(value) : null
    }
    return await (client as any).get(key) as T | null
  },
  
  async set(key: string, value: any, options?: { ex?: number }): Promise<void> {
    const client = getRedisClient()
    if (client instanceof Redis) {
      if (options?.ex) {
        await client.setex(key, options.ex, JSON.stringify(value))
      } else {
        await client.set(key, JSON.stringify(value))
      }
    } else {
      await (client as any).set(key, value, options)
    }
  },
  
  async del(key: string): Promise<number> {
    const client = getRedisClient()
    if (client instanceof Redis) {
      return await client.del(key)
    }
    return await (client as any).del(key)
  },
}

/**
 * Verifica si Redis/KV está configurado correctamente
 * Soporta tanto REDIS_URL (Redis del Marketplace) como KV_REST_API_* (Vercel KV tradicional)
 */
export async function isKVConfigured(): Promise<boolean> {
  try {
    // Verificar si alguna de las variables de entorno está configurada
    const hasRedisUrl = !!process.env.REDIS_URL
    const hasKVRestApi = !!(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN)
    
    if (!hasRedisUrl && !hasKVRestApi) {
      return false
    }
    
    // Intentar una operación simple para verificar la conexión
    await kv.get('__kv_test__')
    return true
  } catch (error) {
    // Si hay error, Redis/KV no está configurado o no está disponible
    return false
  }
}
