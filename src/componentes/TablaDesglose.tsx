/**
 * La tabla de desglose.
 *
 * Es el corazón visual del producto: la misma tabla sirve para el plan inicial
 * y para el simulador. En modo simulación la columna "Pagado" es editable y
 * todo lo de abajo se recalcula al instante, en el navegador, con el mismo
 * motor que usa el servidor.
 *
 * En móvil colapsa a tarjetas: una tabla de 8 columnas en un teléfono no la
 * lee nadie.
 */
import type { FilaDesglose } from '@core'
import { useState } from 'react'
import type { FilaPlan, SituacionFila } from '../api/tipos'
import { aNumero, fechaCorta, numero, pesos } from '../lib/formato'

type Fila = FilaDesglose & Partial<Pick<FilaPlan, 'situacion' | 'pagadoReal' | 'porPagar'>>

/** Cómo va cada cuota. Solo el plan real lo sabe; en una simulación no aparece. */
const SITUACION: Record<Exclude<SituacionFila, 'FUTURA'>, [texto: string, clase: string]> = {
  PAGADA: ['Pagada', 'bg-marca-suave text-marca'],
  PARCIAL: ['Pago parcial', 'bg-atencion-suave text-atencion'],
  ABONO: ['Abono · falta la cuota', 'bg-atencion-suave text-atencion'],
  SIN_PAGAR: ['Sin pagar', 'bg-atencion-suave text-atencion'],
}

function Situacion({ f }: { f: Fila }) {
  if (!f.situacion || f.situacion === 'FUTURA') return null
  const [texto, clase] = SITUACION[f.situacion]
  return <span className={`insignia whitespace-nowrap ${clase}`}>{texto}</span>
}

interface Props {
  filas: Fila[]
  editable?: boolean
  onCambiarPago?(periodo: number, monto: number): void
  pagosEditados?: Record<number, number>
  /**
   * Oculta los períodos en que no pasa nada (sin cuota, sin pago, sin mora).
   * En un CDT que paga todo al final, mostrar 11 meses en $0 no dice nada.
   */
  soloConMovimiento?: boolean
}

/** Porcentaje de la cuota que representa una parte (para la barra). */
function share(parte: number, f: FilaDesglose): number {
  const total = f.interesDelPeriodo + f.moraDelPeriodo + f.abonoACapital
  return total > 0 ? (parte / total) * 100 : 0
}

export function TablaDesglose({ filas: todas, editable = false, onCambiarPago, pagosEditados = {}, soloConMovimiento = false }: Props) {
  const filas = soloConMovimiento
    ? todas.filter((f) => f.cuotaExigible > 0 || f.pagado > 0 || f.moraDelPeriodo > 0 || f.vencido > 0)
    : todas
  const ocultas = todas.length - filas.length
  const real = filas.some((f) => f.situacion !== undefined)
  if (filas.length === 0) {
    return <p className="py-8 text-center text-texto-2">No hay períodos que mostrar.</p>
  }

  return (
    <>
      {/* Escritorio: tabla completa, con scroll horizontal propio si hace falta */}
      <div className="tarjeta hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <caption className="sr-only">
            Desglose período a período: interés, mora, cuota y abono a capital
          </caption>
          <thead>
            <tr className="border-b border-separador text-left text-xs uppercase tracking-wide text-texto-2">
              <th scope="col" className="py-2 pr-3">#</th>
              <th scope="col" className="py-2 pr-3">Corte</th>
              <th scope="col" className="py-2 pr-3 text-right">Deuda</th>
              <th scope="col" className="py-2 pr-3 text-right">Interés</th>
              <th scope="col" className="py-2 pr-3 text-right">Mora</th>
              <th scope="col" className="py-2 pr-3 text-right">Cuota</th>
              <th scope="col" className="py-2 pr-3 text-right">{editable ? 'Pagas' : 'Pagado'}</th>
              {real && <th scope="col" className="py-2 pr-3 text-right">Por pagar</th>}
              <th scope="col" className="py-2 pr-3 text-right">Abono a deuda</th>
              <th scope="col" className="py-2 text-right">{real ? 'Quedará debiendo' : 'Queda debiendo'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-separador">
            {filas.map((f) => (
              <tr key={f.numero} className={f.moraDelPeriodo > 0 ? 'bg-atencion-suave/60' : undefined}>
                <td className="py-2 pr-3 text-texto-2">{f.numero}</td>
                <td className="py-2 pr-3 whitespace-nowrap">{fechaCorta(f.corte)}<div><Situacion f={f} /></div></td>
                <td className="py-2 pr-3 text-right tabular-nums">{pesos(f.capitalInicial)}</td>
                <td className="py-2 pr-3 text-right tabular-nums text-texto-2">{pesos(f.interesDelPeriodo)}</td>
                <td className={`py-2 pr-3 text-right tabular-nums ${f.moraDelPeriodo > 0 ? 'font-semibold text-atencion' : 'text-texto-3'}`}>
                  {f.moraDelPeriodo > 0 ? pesos(f.moraDelPeriodo) : '—'}
                </td>
                <td className="py-2 pr-3 text-right tabular-nums text-texto-2">{pesos(f.cuotaExigible)}</td>
                <td className="py-2 pr-3 text-right">
                  {editable ? (
                    <CeldaEditable
                      valor={pagosEditados[f.numero] ?? f.pagado}
                      onCambiar={(v) => onCambiarPago?.(f.numero, v)}
                      periodo={f.numero}
                    />
                  ) : (
                    <span className={`tabular-nums ${f.pagadoReal ? 'font-semibold' : ''}`}>
                      {real && !f.pagadoReal ? '—' : pesos(f.pagadoReal ?? f.pagado)}
                    </span>
                  )}
                </td>
                {real && (
                  <td className="py-2 pr-3 text-right tabular-nums text-texto-2">{f.porPagar ? pesos(f.porPagar) : '—'}</td>
                )}
                <td className="py-2 pr-3 text-right font-medium tabular-nums text-marca">
                  {pesos(f.abonoACapital)}
                </td>
                <td className="py-2 text-right font-semibold tabular-nums">{pesos(f.capitalFinal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Móvil: una tarjeta por período */}
      <div className="space-y-2.5 md:hidden">
        {filas.map((f) => {
          const pagadoPct = f.capitalInicial > 0 ? Math.min(1, f.abonoACapital / f.capitalInicial) : 0
          return (
            <div key={f.numero} className={`tarjeta ${f.moraDelPeriodo > 0 ? 'ring-1 ring-atencion/50' : ''}`}>
              <div className="flex items-center gap-3">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[14px] font-bold ${
                  f.moraDelPeriodo > 0 ? 'bg-atencion-suave text-atencion' : 'bg-marca-suave text-marca'
                }`}>
                  {f.numero}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] text-texto-2">Corte {fechaCorta(f.corte)}</p>
                  {/* Si ya entró plata, manda lo que pagaron y no la cuota pactada */}
                  <p className="cifra text-[17px] font-bold">{pesos(f.pagadoReal || (real ? f.porPagar || f.cuotaExigible : f.cuotaExigible))}</p>
                  <Situacion f={f} />
                </div>
                <div className="text-right">
                  <p className="text-[12px] text-texto-2">{f.porPagar ? 'Quedará debiendo' : 'Queda debiendo'}</p>
                  <p className="cifra text-[15px] font-semibold">{pesos(f.capitalFinal)}</p>
                </div>
              </div>
              {/* Cuánto de la cuota es interés y cuánto baja la deuda, de un vistazo */}
              <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-superficie-2">
                <div className="bg-atencion/70" style={{ width: `${share(f.interesDelPeriodo + f.moraDelPeriodo, f)}%` }} />
                <div className="bg-marca" style={{ width: `${share(f.abonoACapital, f)}%` }} />
              </div>
              <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1 text-[13px]">
                <dt className="flex items-center gap-1.5 text-texto-2"><span className="h-2 w-2 rounded-full bg-atencion/70" />Interés{f.moraDelPeriodo > 0 ? ' + mora' : ''}</dt>
                <dd className="cifra text-right">{pesos(f.interesDelPeriodo + f.moraDelPeriodo)}</dd>
                <dt className="flex items-center gap-1.5 text-texto-2"><span className="h-2 w-2 rounded-full bg-marca" />Baja la deuda</dt>
                <dd className="cifra text-right font-semibold text-marca">{pesos(f.abonoACapital)}</dd>
                {real && (
                  <>
                    <dt className="text-texto-2">Cuota</dt>
                    <dd className="cifra text-right">{pesos(f.cuotaExigible)}</dd>
                    {f.porPagar! > 0 && (
                      <>
                        <dt className="text-texto-2">Por pagar</dt>
                        <dd className="cifra text-right font-semibold">{pesos(f.porPagar!)}</dd>
                      </>
                    )}
                  </>
                )}
                <dt className="text-texto-2">{editable ? 'Pagas' : 'Pagado'}</dt>
                <dd className="text-right">
                  {editable ? (
                    <CeldaEditable
                      valor={pagosEditados[f.numero] ?? f.pagado}
                      onCambiar={(v) => onCambiarPago?.(f.numero, v)}
                      periodo={f.numero}
                    />
                  ) : (
                    <span className="cifra">{pesos(f.pagadoReal ?? f.pagado)}</span>
                  )}
                </dd>
              </dl>
              <span className="sr-only">Abono equivalente al {Math.round(pagadoPct * 100)}% de la deuda del período</span>
            </div>
          )
        })}
      </div>
      {ocultas > 0 && (
        <p className="mt-2 text-[13px] text-texto-2">
          No se muestran {ocultas === 1 ? 'el mes' : `los ${ocultas} meses`} en que no hay nada que pagar: los intereses
          se van sumando y se pagan cuando toca.
        </p>
      )}
    </>
  )
}

function CeldaEditable({
  valor,
  onCambiar,
  periodo,
}: {
  valor: number
  onCambiar(v: number): void
  periodo: number
}) {
  const [texto, setTexto] = useState(numero(valor))
  const [editando, setEditando] = useState(false)

  // Mientras no se esté editando, la celda sigue al valor calculado.
  if (!editando && texto !== numero(valor)) setTexto(numero(valor))

  return (
    <input
      className="cifra w-28 rounded-lg border border-transparent bg-superficie-2 px-2 py-1.5 text-right text-[16px]
                 outline-none focus:border-marca focus:bg-superficie"
      value={texto}
      inputMode="numeric"
      aria-label={`Cuánto pagas en el período ${periodo}`}
      onFocus={() => setEditando(true)}
      onChange={(e) => {
        const n = aNumero(e.target.value)
        setTexto(numero(n))
        onCambiar(n)
      }}
      onBlur={() => setEditando(false)}
    />
  )
}
