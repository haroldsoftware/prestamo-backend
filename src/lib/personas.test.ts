import { describe, expect, it } from 'vitest'
import { buscarPersonas, personasConocidas } from './personas'

type Registro = Parameters<typeof personasConocidas>[0][number]

let dia = 0
/** Cada registro es más nuevo que el anterior. */
function reg(nombre: string, email?: string, extra: Partial<Registro> = {}): Registro {
  dia++
  return {
    rol: 'PRESTAMISTA', estado: 'ACTIVO', modo: 'COMPARTIDO', esDueno: true,
    contraparte: { nombre, email }, creadoEn: new Date(Date.UTC(2026, 0, dia)).toISOString(), ...extra,
  }
}

describe('personas conocidas', () => {
  it('junta los registros de la misma persona, de los dos lados, la más reciente primero', () => {
    const r = personasConocidas([
      reg('Laura Méndez', 'laura@ejemplo.com'),
      reg('Beto Ruiz', 'beto@ejemplo.com'),
      reg('Laura Méndez', 'Laura@ejemplo.com', { rol: 'DEUDOR', esDueno: false, estado: 'PAGADO' }),
    ])
    expect(r).toEqual([
      { nombre: 'Laura Méndez', email: 'laura@ejemplo.com', registros: 2 },
      { nombre: 'Beto Ruiz', email: 'beto@ejemplo.com', registros: 1 },
    ])
  })

  it('usa el nombre aunque el registro más nuevo solo tenga el correo', () => {
    const r = personasConocidas([
      reg('Laura Méndez', 'laura@ejemplo.com'),
      reg('laura@ejemplo.com', 'laura@ejemplo.com', { estado: 'PENDIENTE_ACEPTACION' }),
    ])
    expect(r[0]?.nombre).toBe('Laura Méndez')
  })

  it('no sugiere cancelados, rechazados, ajenos ni lo que me mandaron y no he aceptado', () => {
    expect(personasConocidas([
      reg('A', 'a@ejemplo.com', { estado: 'CANCELADO' }),
      reg('B', 'b@ejemplo.com', { estado: 'RECHAZADO' }),
      reg('C', 'c@ejemplo.com', { rol: 'OBSERVADOR', esDueno: false }),
      reg('D', 'd@ejemplo.com', { estado: 'PENDIENTE_ACEPTACION', esDueno: false }),
      reg('E', 'e@ejemplo.com', { modo: 'PERSONAL', esDueno: false }),
    ])).toEqual([])
  })

  it('un registro personal sin correo cuenta, salvo que esa persona ya esté con correo', () => {
    const r = personasConocidas([
      reg('Laura Méndez', 'laura@ejemplo.com'),
      reg('laura mendez', undefined, { modo: 'PERSONAL' }),
      reg('Tío Pepe', undefined, { modo: 'PERSONAL' }),
    ])
    expect(r.map((p) => p.nombre)).toEqual(['Tío Pepe', 'Laura Méndez'])
  })

  it('busca por nombre sin tildes o por correo', () => {
    const r = personasConocidas([reg('Laura Méndez', 'lau@ejemplo.com'), reg('Beto', 'beto@ejemplo.com')])
    expect(buscarPersonas(r, 'MENDEZ').map((p) => p.nombre)).toEqual(['Laura Méndez'])
    expect(buscarPersonas(r, 'beto@').map((p) => p.nombre)).toEqual(['Beto'])
    expect(buscarPersonas(r, ' ')).toHaveLength(2)
  })
})
