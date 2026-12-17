/** Proyectar desde la mitad de un préstamo, con lo que ya se pagó. */
import { describe, expect, it } from 'vitest'
import { configPeriodos, estadoInicial, procesarPeriodo, proyectar } from './engine.js'
import { generarPeriodos } from './dates.js'
import { tasaDesdePorcentaje } from './money.js'
import type { Condiciones } from './types.js'

const C: Condiciones = {
  montoPrincipal: 3_000_000, fechaDesembolso: '2026-01-01',
  tasaCorriente: tasaDesdePorcentaje(2), tasaMora: tasaDesdePorcentaje(3), modoMora: 'PERSONALIZADA',
  modoCalculo: 'CUOTA_FIJA', periodicidad: 'MENSUAL', diaCorte: 31,
  ventana: { diasAntes: 5, diasDespues: 0 }, diasGracia: 0, correrADiaHabil: false, cuotaPactada: 350_000,
}
const [mes1] = generarPeriodos(C.fechaDesembolso, configPeriodos(C), 1)

describe('proyectar con ponerseAlDia', () => {
  it('sin atrasos es igual a la proyección normal', () => {
    expect(proyectar(C, { ponerseAlDia: true })).toEqual(proyectar(C))
  })

  it('un mes sin pagar se cobra completo, con su mora, en el siguiente', () => {
    const p = proyectar(C, { ponerseAlDia: true, pagosPorPeriodo: { 1: 0 } })
    expect(p.filas[1]!.moraDelPeriodo).toBeGreaterThan(0)
    expect(p.filas[1]!.pagado).toBe(700_000 + p.filas[1]!.moraDelPeriodo)
    expect(p.filas[1]!.vencido).toBeLessThanOrEqual(p.filas[1]!.moraDelPeriodo)
    expect(p.filas[2]!.moraDelPeriodo).toBe(0)
    expect(p.estadoFinal.capital).toBe(0)
  })

  it('período con un pago parcial: falta solo el resto y no se vuelve a causar', () => {
    const parcial = procesarPeriodo(estadoInicial(C), mes1!, C, [{ fecha: '2026-01-31', monto: 100_000 }])
    const p = proyectar(C, {
      ponerseAlDia: true, desde: parcial.estado, primerPeriodo: 1,
      enCurso: { causadoPreviamente: { interes: 60_000 }, abonosPrevios: [] },
    })
    expect(p.filas[0]).toMatchObject({ numero: 1, interesDelPeriodo: 0, cuotaExigible: 250_000, pagado: 250_000 })
    expect(p.filas[1]!.pagado).toBe(350_000)
  })

  it('período con un abono directo: la cuota sigue completa y el interés cuenta los días', () => {
    const p = proyectar(C, {
      ponerseAlDia: true, desde: { ...estadoInicial(C), capital: 2_500_000 }, primerPeriodo: 1,
      enCurso: { abonosPrevios: [{ fecha: '2026-01-16', monto: 500_000 }] },
    })
    expect(p.filas[0]!.pagado).toBe(350_000)
    expect(p.filas[0]!.interesDelPeriodo).toBeGreaterThan(50_000)
    expect(p.filas[0]!.interesDelPeriodo).toBeLessThan(60_000)
  })
})
