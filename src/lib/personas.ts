/**
 * Personas con las que ya hay registros, para no volver a escribir su correo.
 *
 * Salen de los mismos registros que ya se ven en la lista —préstamos, ventas a
 * cuotas y CDT, de cualquiera de los dos lados— así que no exponen nada nuevo.
 */
import type { ResumenPrestamo } from '../api/tipos'

export interface Persona {
  nombre: string
  /** Falta cuando solo se llevó un registro personal con ella. */
  email?: string
  /** Cuántos registros hay con esta persona. */
  registros: number
}

type Registro = Pick<ResumenPrestamo, 'rol' | 'estado' | 'modo' | 'esDueno' | 'contraparte' | 'creadoEn'>

/** Para comparar y buscar sin que importen tildes ni mayúsculas. */
const plano = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase()

function cuenta(r: Registro): boolean {
  // Un codeudor u observador no es parte: la "contraparte" no es su conocida.
  if (r.rol !== 'PRESTAMISTA' && r.rol !== 'DEUDOR') return false
  // Lo cancelado o rechazado suele ser un correo equivocado o alguien desconocido.
  if (r.estado === 'CANCELADO' || r.estado === 'RECHAZADO') return false
  // Lo que me mandaron y aún no acepto no convierte a esa persona en conocida.
  return r.esDueno || (r.modo === 'COMPARTIDO' && (r.estado === 'ACTIVO' || r.estado === 'PAGADO'))
}

/** Una entrada por persona, primero con quien hubo un registro más reciente. */
export function personasConocidas(registros: readonly Registro[]): Persona[] {
  const recientes = registros.filter(cuenta).sort((a, b) => b.creadoEn.localeCompare(a.creadoEn))
  const porClave = new Map<string, Persona>()
  for (const { contraparte } of recientes) {
    const email = contraparte.email?.trim().toLowerCase()
    const nombre = contraparte.nombre.trim()
    const clave = email ?? `nombre:${plano(nombre)}`
    const ya = porClave.get(clave)
    if (!ya) porClave.set(clave, { nombre, email, registros: 1 })
    else {
      ya.registros++
      // Una invitación sin aceptar solo trae el correo; otro registro puede traer el nombre.
      if (ya.nombre.toLowerCase() === email) ya.nombre = nombre
    }
  }
  const personas = [...porClave.values()]
  // Si hay un registro personal a nombre de alguien que ya está con correo, sobra.
  const conCorreo = new Set(personas.filter((p) => p.email).map((p) => plano(p.nombre)))
  return personas.filter((p) => p.email || !conCorreo.has(plano(p.nombre)))
}

export function buscarPersonas(personas: readonly Persona[], texto: string): Persona[] {
  const t = plano(texto)
  return t ? personas.filter((p) => plano(p.nombre).includes(t) || p.email?.includes(t)) : [...personas]
}
