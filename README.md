# 🎤 Rap Battle App - Batallas de Rap en Tiempo Real

Aplicación web para batallas de rap en tiempo real con sincronización perfecta de beats y transmisión de audio sin delay.

## Características

- ✅ Conexión peer-to-peer mediante WebRTC (sin delay)
- ✅ Sincronización precisa de beats usando Web Audio API
- ✅ Transmisión de voz en tiempo real
- ✅ Selector de beats (pre-cargados o subir archivo)
- ✅ Hosting en Vercel

## Tecnologías

- **Next.js 14** - Framework React
- **WebRTC** - Comunicación peer-to-peer
- **Web Audio API** - Sincronización precisa de audio
- **TypeScript** - Tipado estático
- **Vercel** - Hosting y Serverless Functions

## Instalación

```bash
# Instalar dependencias
npm install

# Ejecutar en desarrollo
npm run dev

# Build para producción
npm run build

# Ejecutar producción
npm start
```

## Uso

1. Abre la aplicación en tu navegador
2. Crea una nueva batalla o únete a una existente usando el ID de sala
3. Selecciona un beat (pre-cargado o sube uno)
4. Espera a que ambos usuarios estén conectados
5. ¡Inicia la batalla y rapea!

## Estructura del Proyecto

```
/
├── app/
│   ├── api/rooms/          # API de salas (Serverless Functions)
│   ├── battle/[roomId]/     # Página de batalla
│   └── page.tsx            # Página principal
├── components/             # Componentes React
├── lib/                    # Lógica de negocio
│   ├── webrtc.ts          # Cliente WebRTC
│   ├── beatSync.ts        # Sincronizador de beats
│   ├── audioRecorder.ts   # Grabador de audio
│   └── roomManager.ts      # Gestión de salas
└── public/                 # Archivos estáticos
```

## Deployment en Vercel

1. Conecta tu repositorio a Vercel
2. Vercel detectará automáticamente Next.js
3. El proyecto se desplegará automáticamente

## Configuración de Vercel KV

**IMPORTANTE**: Esta aplicación requiere Vercel KV (Redis) para funcionar correctamente en producción.

### Pasos Rápidos:

1. Ve a tu proyecto en [Vercel Dashboard](https://vercel.com/dashboard)
2. Navega a **Storage** > **Create Database** > **KV**
3. Crea la base de datos (plan gratuito disponible)
4. Vercel automáticamente configurará las variables de entorno
5. Haz redeploy de tu aplicación

Para más detalles, consulta [VERCEL_KV_SETUP.md](./VERCEL_KV_SETUP.md)

## Notas Importantes

- **Vercel KV**: **Requerido** para producción. Sin KV, las salas no persisten entre instancias de servidor. La app tiene fallback a memoria para desarrollo local.
- **Señalización WebRTC**: Implementada usando polling a través de API REST. Funciona bien para 2 usuarios, pero para escalar considera usar WebSockets o un servicio de señalización dedicado (Firebase, Ably, etc.)
- **Beats**: Los beats se cargan localmente desde archivos o se suben. Para beats compartidos entre usuarios, considera usar Vercel Blob Storage o un CDN
- **HTTPS Requerido**: WebRTC requiere HTTPS en producción. Vercel lo proporciona automáticamente

## Licencia

MIT
