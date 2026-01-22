# Configuración de Vercel KV

Este documento explica cómo configurar Vercel KV para la aplicación de batallas de rap.

## ¿Por qué Vercel KV?

Vercel KV (Redis) es necesario para persistir las salas entre invocaciones de funciones serverless. Sin esto, las salas se pierden cuando diferentes usuarios se conectan desde diferentes instancias de servidor.

## Pasos para Configurar

### 1. Crear Base de Datos KV en Vercel

1. Ve a tu proyecto en [Vercel Dashboard](https://vercel.com/dashboard)
2. Navega a la pestaña **Storage**
3. Haz clic en **Create Database**
4. Selecciona **KV** (Redis)
5. Elige el plan (el plan gratuito es suficiente para empezar)
6. Crea la base de datos

### 2. Configurar Variables de Entorno

Vercel automáticamente agregará las siguientes variables de entorno a tu proyecto:

- `KV_REST_API_URL` - URL de la API REST de KV
- `KV_REST_API_TOKEN` - Token de autenticación
- `KV_REST_API_READ_ONLY_TOKEN` - Token de solo lectura (opcional)

**Nota:** Estas variables se configuran automáticamente en producción. No necesitas hacer nada adicional.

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
