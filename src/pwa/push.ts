/**
 * Notificaciones push en este dispositivo.
 *
 * El permiso se pide SOLO cuando la persona toca el interruptor. Pedirlo al
 * abrir la app hace que la mayoría lo niegue, y un "no" es casi definitivo: el
 * navegador no deja volver a preguntar.
 */
import { api } from '../api/cliente'
import { activarVersionEnEspera, esAppInstalada, esIOS } from './registro'

export type EstadoPush =
  | 'ENCENDIDO' | 'APAGADO'
  /** Negó el permiso: solo se puede cambiar en los ajustes del teléfono. */
  | 'BLOQUEADO'
  /** iPhone sin agregar a inicio: Apple solo permite avisos en la app instalada. */
  | 'FALTA_INSTALAR'
  /** iPhone instalado pero con iOS anterior a 16.4. */
  | 'FALTA_ACTUALIZAR'
  | 'NO_DISPONIBLE'

export interface EntornoPush {
  soportado: boolean
  ios: boolean
  instalada: boolean
  permiso: NotificationPermission
  suscrito: boolean
}

export function resolverEstado(e: EntornoPush): EstadoPush {
  if (e.ios && !e.instalada) return 'FALTA_INSTALAR'
  if (!e.soportado) return e.ios ? 'FALTA_ACTUALIZAR' : 'NO_DISPONIBLE'
  if (e.permiso === 'denied') return 'BLOQUEADO'
  return e.permiso === 'granted' && e.suscrito ? 'ENCENDIDO' : 'APAGADO'
}

function soportado(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

async function suscripcionActual(): Promise<PushSubscription | null> {
  if (!soportado()) return null
  const registro = await navigator.serviceWorker.getRegistration()
  return (await registro?.pushManager.getSubscription()) ?? null
}

export async function estadoPush(): Promise<EstadoPush> {
  return resolverEstado({
    soportado: soportado(),
    ios: esIOS(),
    instalada: esAppInstalada(),
    permiso: 'Notification' in window ? Notification.permission : 'default',
    suscrito: (await suscripcionActual()) !== null,
  })
}

/** La clave VAPID viaja en base64url; algunos navegadores solo aceptan bytes. */
export function aBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/')
  const crudo = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='))
  const bytes = new Uint8Array(crudo.length)
  for (let i = 0; i < crudo.length; i++) bytes[i] = crudo.charCodeAt(i)
  return bytes
}

export function mismaClave(actual: ArrayBuffer | null | undefined, esperada: Uint8Array): boolean {
  if (!actual) return false
  const a = new Uint8Array(actual)
  return a.length === esperada.length && a.every((b, i) => b === esperada[i])
}

async function registroListo(): Promise<ServiceWorkerRegistration> {
  // `ready` nunca se resuelve si no hay service worker (p. ej. en desarrollo).
  const limite = new Promise<never>((_, rechazar) => {
    window.setTimeout(() => rechazar(new Error('La app todavía se está preparando. Ciérrala, ábrela e intenta de nuevo.')), 8000)
  })
  return Promise.race([navigator.serviceWorker.ready, limite])
}

async function suscribir(): Promise<void> {
  const { clave } = await api<{ clave: string | null }>('/push/clave')
  if (!clave) throw new Error('Las notificaciones no están disponibles por ahora.')
  const bytes = aBytes(clave)
  const registro = await registroListo()

  let suscripcion = await registro.pushManager.getSubscription()
  if (suscripcion && !mismaClave(suscripcion.options.applicationServerKey, bytes)) {
    // El servidor cambió de clave: la suscripción vieja ya no recibe nada.
    await suscripcion.unsubscribe()
    suscripcion = null
  }
  suscripcion ??= await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes })
  await api('/push/suscripciones', { metodo: 'POST', cuerpo: suscripcion.toJSON() })
}

/**
 * Enciende los avisos. Debe llamarse directamente desde el toque: el iPhone
 * rechaza la petición de permiso si hay cualquier espera antes.
 */
export async function activarPush(): Promise<EstadoPush> {
  const permiso = await Notification.requestPermission()
  if (permiso !== 'granted') return estadoPush()
  // Si el service worker en uso es de una versión sin push, los avisos
  // llegarían a un código que no sabe mostrarlos.
  await activarVersionEnEspera()
  try {
    await suscribir()
  } catch (e) {
    // Que el interruptor no diga "encendido" si el servidor no se enteró.
    await (await suscripcionActual())?.unsubscribe().catch(() => false)
    throw e
  }
  return estadoPush()
}

/**
 * Apaga los avisos en este dispositivo.
 *
 * Basta con que una de las dos mitades funcione: sin la del navegador, el
 * servidor recibe un 410 en el siguiente envío y borra la suya.
 */
export async function desactivarPush(): Promise<void> {
  const suscripcion = await suscripcionActual()
  if (!suscripcion) return
  await Promise.allSettled([
    api('/push/suscripciones', { metodo: 'DELETE', cuerpo: { endpoint: suscripcion.endpoint }, sinReintento: true }),
    suscripcion.unsubscribe(),
  ])
}

/**
 * Al abrir la app con sesión: si los avisos estaban encendidos, confirma al
 * servidor la dirección actual. Los navegadores la renuevan de vez en cuando, y
 * además deja el dispositivo a nombre de quien tiene la sesión abierta.
 */
export async function sincronizarPush(): Promise<void> {
  try {
    if ((await estadoPush()) === 'ENCENDIDO') await suscribir()
  } catch {
    // Sin conexión o servidor caído: se reintenta la próxima vez que abra.
  }
}
