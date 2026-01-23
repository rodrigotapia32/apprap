# Configuración de Vercel KV

Este documento explica cómo configurar Vercel KV para la aplicación de batallas de rap.

## ¿Por qué Vercel KV?

Vercel KV (Redis) es necesario para persistir las salas entre invocaciones de funciones serverless. Sin esto, las salas se pierden cuando diferentes usuarios se conectan desde diferentes instancias de servidor.

## Pasos para Configurar

### 1. Crear Base de Datos KV en Vercel

**IMPORTANTE**: KV ahora está disponible a través del **Marketplace**, no como opción integrada. Verás un banner que dice "KV and Postgres are now available through the Marketplace".

**Opción 1: Redis del Marketplace (Recomendado)**

1. Ve a tu proyecto en [Vercel Dashboard](https://vercel.com/dashboard)
2. Navega a la pestaña **Storage**
3. Haz clic en **Create Database**
4. En la sección **"Marketplace Database Providers"**, busca **Redis** (dice "Serverless Redis")
5. Haz clic en **Create** en la opción **Redis**
6. Sigue el proceso de configuración
7. Elige el plan (el plan gratuito es suficiente para empezar)
8. Crea la base de datos

**Opción 2: Upstash Redis (Alternativa con mejor plan gratuito)**

1. En la misma pantalla del Marketplace, busca **Upstash**
2. Haz clic en la flecha (→) junto a Upstash
3. Selecciona **Redis** cuando te pregunte qué tipo de base de datos crear
4. Sigue el proceso de configuración
5. Upstash ofrece 10,000 comandos/día gratis (más que Vercel KV)

**Nota**: Ambas opciones funcionan con el código actual. El código detecta automáticamente las variables de entorno de Redis.

### 2. Conectar el Proyecto

1. En la pantalla de Redis que acabas de crear, haz clic en **"Connect Project"**
2. Selecciona tu proyecto de la aplicación de batallas de rap
3. Vercel automáticamente agregará las variables de entorno necesarias

### 3. Variables de Entorno

Vercel automáticamente configurará las siguientes variables de entorno:

**Para Redis del Marketplace:**
- `REDIS_URL` - URL de conexión a Redis (formato: `redis://...` o `rediss://...`)

**Para Vercel KV tradicional (si lo usas):**
- `KV_REST_API_URL` - URL de la API REST de KV
- `KV_REST_API_TOKEN` - Token de autenticación

**Nota:** El código detecta automáticamente qué variables están disponibles y funciona con ambas opciones.

### 4. Redeploy

Después de conectar el proyecto:
1. Ve a tu proyecto en Vercel Dashboard
2. Haz clic en **"Redeploy"** o espera a que se despliegue automáticamente
3. Las variables de entorno se inyectarán automáticamente

### 3. Para Desarrollo Local

Si quieres probar localmente con KV:

1. Copia las variables de entorno desde Vercel Dashboard
2. Crea un archivo `.env.local` en la raíz del proyecto
3. Agrega las variables:

```env
KV_REST_API_URL=tu_url_aqui
KV_REST_API_TOKEN=tu_token_aqui
```

4. Reinicia el servidor de desarrollo: `npm run dev`

### 4. Verificar la Configuración

La aplicación automáticamente detecta si KV está configurado. Si no está configurado, usará almacenamiento en memoria como fallback (con las limitaciones conocidas).

## Plan Gratuito de Vercel KV

El plan gratuito incluye:
- ✅ 3,000 comandos por día
- ✅ 256 MB de almacenamiento
- ✅ 7 días de retención de datos
- ✅ Sin tarjeta de crédito requerida

Esto es suficiente para:
- ~100-150 batallas por día
- Desarrollo y pruebas
- Uso personal

## Solución de Problemas

### Error: "KV not configured"

Si ves este error, significa que las variables de entorno no están configuradas. Verifica:

1. Que hayas creado la base de datos KV en Vercel
2. Que las variables de entorno estén en el dashboard de Vercel
3. Que hayas hecho redeploy después de crear la base de datos

### La aplicación funciona sin KV

La aplicación tiene un fallback a memoria, pero esto tiene limitaciones:
- Las salas no persisten entre instancias de servidor
- Los usuarios pueden tener problemas conectándose

Para producción, **siempre usa Vercel KV**.

## Migración desde Memoria

Si ya tenías la aplicación funcionando sin KV, no necesitas hacer nada. La aplicación automáticamente detecta y usa KV si está disponible, o usa memoria como fallback.

## Más Información

- [Documentación de Vercel KV](https://vercel.com/docs/storage/vercel-kv)
- [Precios de Vercel KV](https://vercel.com/pricing)
