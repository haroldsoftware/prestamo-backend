/* eslint-disable no-restricted-globals */
/**
 * Service worker de Cuentas Claras.
 *
 * PLANTILLA: vite.config.ts inyecta la versión y la lista de archivos al construir.
 *
 * Reglas:
 *  - La API NUNCA se cachea. Son saldos y pagos: una cifra vieja mostrada como
 *    actual es peor que un error. Además son datos privados.
 *  - Las pantallas (navegación) van primero a la red y, sin conexión, caen al
 *    index.html guardado: la app abre aunque no haya señal.
 *  - Los archivos con hash del build salen del caché: nunca cambian.
 */
const VERSION = '__VERSION__'
const CACHE = `cuentas-claras-${VERSION}`
const PRECACHE = __PRECACHE__

self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)))
  // No se activa solo: la app pregunta antes de cambiar de versión, para no
  // recargarle la pantalla a alguien que está escribiendo un monto.
})

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('message', (evento) => {
  if (evento.data === 'ACTIVAR') self.skipWaiting()
})

self.addEventListener('fetch', (evento) => {
  const { request } = evento
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return

  if (request.mode === 'navigate') {
    evento.respondWith(
      (async () => {
        try {
          return await fetch(request)
        } catch {
          // Sin conexión: la última interfaz guardada.
          return (await caches.match('/')) ?? Response.error()
        }
      })(),
    )
    return
  }

  // Solo se atienden los archivos del build; lo demás va directo a la red,
  // sin que el service worker pueda romperlo.
  if (!url.pathname.startsWith('/assets/') && !PRECACHE.includes(url.pathname)) return

  evento.respondWith(
    (async () => {
      const guardado = await caches.match(request)
      if (guardado) return guardado
      const respuesta = await fetch(request)
      if (respuesta.ok && url.pathname.startsWith('/assets/')) {
        const copia = respuesta.clone()
        void caches.open(CACHE).then((c) => c.put(request, copia))
      }
      return respuesta
    })(),
  )
})

// ── Notificaciones push ─────────────────────────────────────────────────────

self.addEventListener('push', (evento) => {
  let datos = {}
  try {
    datos = evento.data?.json() ?? {}
  } catch {
    // Carga ilegible: igual hay que mostrar algo. Si un push no muestra nada,
    // el navegador termina quitando el permiso.
  }
  evento.waitUntil(
    self.registration.showNotification(datos.titulo || 'Cuentas Claras', {
      body: datos.cuerpo || 'Tienes una novedad. Toca para verla.',
      icon: '/iconos/icono-192.png',
      lang: 'es-CO',
      data: { ruta: datos.ruta || '/' },
    }),
  )
})

/** Le pregunta a una ventana si es la app instalada. Si no contesta pronto, no. */
function esLaAppInstalada(ventana) {
  return new Promise((resolver) => {
    const canal = new MessageChannel()
    canal.port1.onmessage = (e) => resolver(e.data === true)
    setTimeout(() => resolver(false), 400)
    ventana.postMessage('¿APP_INSTALADA?', [canal.port2])
  })
}

/**
 * Qué ventana abierta usar, o ninguna.
 *
 * En Android la app instalada y las pestañas de Chrome comparten este service
 * worker. Si solo hay una pestaña NO se usa: enfocarla abriría Chrome. Abrir la
 * dirección, en cambio, hace que Android lance la app instalada.
 */
async function ventanaParaAbrir() {
  const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  const instaladas = await Promise.all(ventanas.map(esLaAppInstalada))
  const app = ventanas.find((_, i) => instaladas[i])
  if (app) return app
  return /Android/i.test(self.navigator.userAgent) ? undefined : ventanas[0]
}

self.addEventListener('notificationclick', (evento) => {
  evento.notification.close()
  // Solo se navega dentro de la propia app.
  let destino = new URL(evento.notification.data?.ruta || '/', self.location.origin)
  if (destino.origin !== self.location.origin) destino = new URL('/', self.location.origin)

  evento.waitUntil(
    (async () => {
      const ventana = await ventanaParaAbrir()
      if (ventana) {
        try {
          const enfocada = await ventana.focus()
          // Navegar (y no solo enfocar) también trae los datos frescos.
          if (await enfocada.navigate(destino.href)) return
        } catch {
          // Ventana cerrada o no controlada por este service worker.
        }
      }
      await self.clients.openWindow(destino.href)
    })(),
  )
})
