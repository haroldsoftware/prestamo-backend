/** El service worker corre fuera de la app: aquí se carga su fuente con un `self` falso. */
import { describe, expect, it, vi } from 'vitest'
import fuente from './sw.js?raw'

const ORIGEN = 'https://prestamos.haroldsoftware.com'
const RUTA = '/prestamos/ABC?pestana=pagos'

interface Ventana {
  focus: ReturnType<typeof vi.fn>
  navigate: ReturnType<typeof vi.fn>
  postMessage(m: unknown, puertos: MessagePort[]): void
}

/** `instalada: null` = ventana congelada o versión vieja que no contesta. */
function ventana(instalada: boolean | null): Ventana {
  const v: Ventana = {
    focus: vi.fn(async () => v),
    navigate: vi.fn(async () => v),
    postMessage: (_m, [puerto]) => { if (instalada !== null) puerto!.postMessage(instalada) },
  }
  return v
}

function levantar(ventanas: Ventana[] = [], userAgent = 'Android') {
  const oyentes: Record<string, (e: unknown) => void> = {}
  const mostrar = vi.fn(async () => {})
  const openWindow = vi.fn(async () => null)
  const self = {
    addEventListener: (tipo: string, fn: (e: unknown) => void) => { oyentes[tipo] = fn },
    location: { origin: ORIGEN },
    navigator: { userAgent },
    registration: { showNotification: mostrar },
    clients: { matchAll: async () => ventanas, openWindow },
  }
  new Function('self', 'caches', fuente.replace('__PRECACHE__', '[]'))(self, {})
  const disparar = async (tipo: string, evento: object) => {
    let tarea: Promise<unknown> | undefined
    oyentes[tipo]!({ ...evento, waitUntil: (p: Promise<unknown>) => { tarea = p } })
    await tarea
  }
  const tocar = async (ruta: string | undefined = RUTA) => {
    const close = vi.fn()
    await disparar('notificationclick', { notification: { close, data: { ruta } } })
    expect(close).toHaveBeenCalled()
  }
  return { mostrar, openWindow, disparar, tocar }
}

describe('push', () => {
  it('muestra el aviso y guarda a dónde lleva', async () => {
    const sw = levantar()
    await sw.disparar('push', { data: { json: () => ({ titulo: 'Hay un pago', cuerpo: 'Confírmalo', ruta: RUTA }) } })
    expect(sw.mostrar).toHaveBeenCalledWith('Hay un pago', expect.objectContaining({ body: 'Confírmalo', data: { ruta: RUTA } }))
  })
  it('con una carga ilegible muestra algo igual', async () => {
    const sw = levantar()
    await sw.disparar('push', { data: { json: () => { throw new Error('x') } } })
    await sw.disparar('push', { data: null })
    expect(sw.mostrar).toHaveBeenCalledTimes(2)
    expect(sw.mostrar).toHaveBeenCalledWith('Cuentas Claras', expect.objectContaining({ data: { ruta: '/' } }))
  })
})

describe('tocar la notificación', () => {
  it('con la app cerrada, la abre en la pantalla del pago', async () => {
    const sw = levantar()
    await sw.tocar()
    expect(sw.openWindow).toHaveBeenCalledWith(ORIGEN + RUTA)
  })
  it('con la app abierta, la enfoca y navega', async () => {
    const pestana = ventana(false)
    const app = ventana(true)
    const sw = levantar([pestana, app])
    await sw.tocar()
    expect(app.focus).toHaveBeenCalled()
    expect(app.navigate).toHaveBeenCalledWith(ORIGEN + RUTA)
    expect(pestana.focus).not.toHaveBeenCalled()
    expect(sw.openWindow).not.toHaveBeenCalled()
  })
  it('en Android, una pestaña de Chrome no se usa: se abre la app', async () => {
    const pestana = ventana(false)
    const sw = levantar([pestana])
    await sw.tocar()
    expect(pestana.focus).not.toHaveBeenCalled()
    expect(sw.openWindow).toHaveBeenCalledWith(ORIGEN + RUTA)
  })
  it('en iPhone, una ventana que no contesta es la app: se usa', async () => {
    const dormida = ventana(null)
    const sw = levantar([dormida], 'iPhone')
    await sw.tocar()
    expect(dormida.navigate).toHaveBeenCalledWith(ORIGEN + RUTA)
  })
  it('si no se puede navegar la ventana, abre otra', async () => {
    const app = ventana(true)
    app.navigate.mockRejectedValue(new TypeError('no controlada'))
    const sw = levantar([app])
    await sw.tocar()
    expect(sw.openWindow).toHaveBeenCalledWith(ORIGEN + RUTA)
  })
  it('nunca sale de la app', async () => {
    const sw = levantar()
    await sw.tocar('https://malo.com/x')
    expect(sw.openWindow).toHaveBeenCalledWith(`${ORIGEN}/`)
  })
})
