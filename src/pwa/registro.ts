/**
 * Registro del service worker y utilidades de instalación.
 *
 * Solo en producción: en desarrollo un service worker cachea cosas que no
 * deberían cachearse y hace perder horas.
 */

type Oyente = (hayActualizacion: boolean) => void
let esperando: ServiceWorker | null = null
const oyentes = new Set<Oyente>()

function avisar() {
  for (const o of oyentes) o(esperando !== null)
}

/** Suscribirse al aviso de "hay una versión nueva". Devuelve la baja. */
export function alHaberActualizacion(fn: Oyente): () => void {
  oyentes.add(fn)
  fn(esperando !== null)
  return () => oyentes.delete(fn)
}

/** Activa la versión nueva y recarga cuando tome el control. */
export function actualizarAhora(): void {
  if (!esperando) return
  navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true })
  esperando.postMessage('ACTIVAR')
}

/**
 * Activa la versión en espera SIN recargar la página, y espera a que tome el
 * control. La usa el push, que necesita el service worker nuevo ya.
 */
export async function activarVersionEnEspera(): Promise<void> {
  const registro = await navigator.serviceWorker.getRegistration()
  const nuevo = registro?.waiting
  if (!nuevo) return
  await new Promise<void>((listo) => {
    navigator.serviceWorker.addEventListener('controllerchange', () => listo(), { once: true })
    window.setTimeout(listo, 3000)
    nuevo.postMessage('ACTIVAR')
  })
  // Ya no está en espera: sin esto el aviso "hay una versión nueva" quedaría
  // en pantalla con un botón que no hace nada.
  esperando = null
  avisar()
}

export function registrarServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

  // El service worker pregunta cuál ventana es la app instalada, para que una
  // notificación no termine abriendo una pestaña del navegador.
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data === '¿APP_INSTALADA?') e.ports[0]?.postMessage(esAppInstalada())
  })

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        const vigilar = (sw: ServiceWorker | null) => {
          if (!sw) return
          sw.addEventListener('statechange', () => {
            // "installed" con un controlador previo = versión nueva lista.
            if (sw.state === 'installed' && navigator.serviceWorker.controller) {
              esperando = sw
              avisar()
            }
          })
        }
        if (reg.waiting && navigator.serviceWorker.controller) {
          esperando = reg.waiting
          avisar()
        }
        reg.addEventListener('updatefound', () => vigilar(reg.installing))

        // Una app instalada puede quedar abierta días: revisar al volver a ella.
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') void reg.update().catch(() => {})
        })
      })
      .catch(() => {
        // Sin service worker la app funciona igual, solo sin modo sin conexión.
      })
  })
}

/** ¿Está abierta como app instalada (desde el ícono)? */
export function esAppInstalada(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
  return iosStandalone || window.matchMedia('(display-mode: standalone)').matches
}

export function esIOS(): boolean {
  const ua = navigator.userAgent
  // iPadOS 13+ se presenta como Mac: se distingue por la pantalla táctil.
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1)
}

/** En iPhone solo Safari puede agregar a la pantalla de inicio de forma fiable. */
export function esSafariIOS(): boolean {
  const ua = navigator.userAgent
  return esIOS() && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA/.test(ua)
}

// Android / Chrome de escritorio: el navegador ofrece su propio botón.
interface EventoInstalacion extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
let eventoInstalar: EventoInstalacion | null = null
const oyentesInstalar = new Set<(puede: boolean) => void>()

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    eventoInstalar = e as EventoInstalacion
    for (const o of oyentesInstalar) o(true)
  })
  window.addEventListener('appinstalled', () => {
    eventoInstalar = null
    for (const o of oyentesInstalar) o(false)
  })
}

export function alPoderInstalar(fn: (puede: boolean) => void): () => void {
  oyentesInstalar.add(fn)
  fn(eventoInstalar !== null)
  return () => oyentesInstalar.delete(fn)
}

export async function instalarNativo(): Promise<boolean> {
  if (!eventoInstalar) return false
  await eventoInstalar.prompt()
  const { outcome } = await eventoInstalar.userChoice
  eventoInstalar = null
  return outcome === 'accepted'
}

/** localStorage puede fallar (modo privado): nunca debe romper la app. */
export const almacen = {
  leer(clave: string): string | null {
    try { return localStorage.getItem(clave) } catch { return null }
  },
  guardar(clave: string, valor: string): void {
    try { localStorage.setItem(clave, valor) } catch { /* sin almacenamiento */ }
  },
}
