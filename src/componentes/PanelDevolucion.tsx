/**
 * Devolver un CDT antes del vencimiento.
 *
 * Se paga la plata más los intereses del tiempo que realmente se tuvo. Como
 * cambia lo pactado, una parte propone la fecha y la otra acepta; después se
 * registra el pago como cualquier otro.
 */
import { useState } from 'react'
import { ErrorApi } from '../api/cliente'
import {
  useCalculoDevolucion, useProponerDevolucion, useResponderDevolucion, useRetirarDevolucion,
} from '../api/hooks'
import type { DetallePrestamo } from '../api/tipos'
import { fechaLarga, hoyISO, pesos } from '../lib/formato'
import { Aviso, Hoja, useToast } from './base'

const mensaje = (e: unknown, porDefecto: string) => (e instanceof ErrorApi ? e.message : porDefecto)

export function PanelDevolucion({
  prestamo: p, miId, personal, alRegistrarPago,
}: {
  prestamo: DetallePrestamo
  miId: string
  personal: boolean
  /** Abre el registro de pago con el monto y la fecha acordados. */
  alRegistrarPago?(monto: number, fecha: string): void
}) {
  const [abierta, setAbierta] = useState(false)
  const [fecha, setFecha] = useState(hoyISO())
  const [error, setError] = useState('')
  const calculo = useCalculoDevolucion(p.id, fecha, abierta)
  const proponer = useProponerDevolucion(p.id)
  const responder = useResponderDevolucion(p.id)
  const retirar = useRetirarDevolucion(p.id)
  const toast = useToast()
  const d = p.devolucionAnticipada
  const yoRecibi = p.rol === 'DEUDOR'

  const hoja = (
    <Hoja abierta={abierta} alCerrar={() => setAbierta(false)} titulo="Devolver el CDT antes">
      <div className="space-y-4">
        <p className="text-[14px] text-texto-2">
          Se entrega la plata más los intereses solo por el tiempo transcurrido, no por todo el plazo.
          {personal ? '' : ' La otra parte tiene que estar de acuerdo.'}
        </p>
        <div>
          <label className="etiqueta" htmlFor="fechaDevolucion">¿Qué día se devolvería?</label>
          <input
            id="fechaDevolucion" type="date" className="campo" value={fecha} min={hoyISO()}
            max={calculo.data?.vencimiento} onChange={(e) => setFecha(e.target.value)}
          />
        </div>

        {calculo.isError && <Aviso tipo="error">{mensaje(calculo.error, 'No pudimos calcularlo')}</Aviso>}
        {calculo.data && (
          <div className="rounded-3xl bg-superficie-2 p-4">
            <dl className="space-y-1.5 text-[15px]">
              <div className="flex justify-between"><dt className="text-texto-2">Plata entregada</dt><dd className="cifra">{pesos(calculo.data.capital)}</dd></div>
              <div className="flex justify-between"><dt className="text-texto-2">Intereses a esa fecha</dt><dd className="cifra">{pesos(calculo.data.intereses)}</dd></div>
              {calculo.data.mora > 0 && (
                <div className="flex justify-between"><dt className="text-texto-2">Mora</dt><dd className="cifra">{pesos(calculo.data.mora)}</dd></div>
              )}
              <div className="flex justify-between border-t border-separador pt-2 text-[17px] font-bold">
                <dt>Total</dt><dd className="cifra">{pesos(calculo.data.total)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-[13px] text-texto-2">
              Si esperaran al {fechaLarga(calculo.data.vencimiento)} serían {pesos(calculo.data.totalAlVencimiento)}:{' '}
              {yoRecibi ? 'te ahorras' : 'dejas de recibir'}{' '}
              <strong className="cifra">{pesos(calculo.data.totalAlVencimiento - calculo.data.total)}</strong> de intereses.
            </p>
          </div>
        )}

        {error && <Aviso tipo="error">{error}</Aviso>}
        <button
          className="btn-primario w-full"
          disabled={!calculo.data || proponer.isPending}
          onClick={() =>
            void proponer.mutateAsync(fecha)
              .then(() => {
                setAbierta(false)
                toast({ tipo: 'exito', texto: personal ? 'Quedó acordada la devolución' : 'Le enviamos la propuesta' })
              })
              .catch((e) => setError(mensaje(e, 'No pudimos enviarla')))
          }
        >
          {proponer.isPending ? 'Enviando…' : personal ? 'Acordar la devolución' : 'Proponerlo a la otra parte'}
        </button>
      </div>
    </Hoja>
  )

  // Hay una propuesta que me toca responder.
  if (d?.estado === 'PROPUESTA' && d.propuestaPor !== miId) {
    return (
      <div className="tarjeta ring-2 ring-marca/40">
        <h2 className="text-[17px] font-bold">Te proponen devolver el CDT antes</h2>
        <p className="mt-2 text-[15px]">
          El {fechaLarga(d.fecha)}, <strong className="cifra">{pesos(d.total)}</strong> en total:{' '}
          {pesos(d.capital)} de la plata y {pesos(d.intereses)} de intereses por el tiempo transcurrido.
        </p>
        <p className="mt-3 rounded-2xl bg-superficie-2 p-3 text-[13px] text-texto-2">{d.texto}</p>
        {error && <div className="mt-3"><Aviso tipo="error">{error}</Aviso></div>}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            className="btn-primario" disabled={responder.isPending}
            onClick={() =>
              void responder.mutateAsync(true)
                .then(() => toast({ tipo: 'exito', texto: 'Quedó acordado' }))
                .catch((e) => setError(mensaje(e, 'No pudimos registrar tu respuesta')))
            }
          >
            Acepto
          </button>
          <button
            className="btn-peligro" disabled={responder.isPending}
            onClick={() => void responder.mutateAsync(false).catch((e) => setError(mensaje(e, 'No pudimos registrar tu respuesta')))}
          >
            No acepto
          </button>
        </div>
      </div>
    )
  }

  // La propuse yo y espera respuesta.
  if (d?.estado === 'PROPUESTA') {
    return (
      <div className="tarjeta">
        <h2 className="text-[16px] font-bold">Propusiste devolverlo antes</h2>
        <p className="mt-1 text-[14px] text-texto-2">
          El {fechaLarga(d.fecha)} por {pesos(d.total)}. Falta que la otra parte responda.
        </p>
        {error && <div className="mt-3"><Aviso tipo="error">{error}</Aviso></div>}
        <button
          className="btn-tonal mt-3 w-full" disabled={retirar.isPending}
          onClick={() => void retirar.mutateAsync().catch((e) => setError(mensaje(e, 'No pudimos retirarla')))}
        >
          Retirar la propuesta
        </button>
      </div>
    )
  }

  // Acordada: falta que se entregue la plata.
  if (d?.estado === 'ACEPTADA') {
    return (
      <div className="tarjeta ring-1 ring-marca/30">
        <h2 className="text-[16px] font-bold">Devolución acordada</h2>
        <p className="mt-1 text-[14px] text-texto-2">
          El {fechaLarga(d.fecha)} se entregan <strong className="cifra text-texto">{pesos(d.total)}</strong> y el CDT
          queda saldado. Cuando se entregue, regístrenlo como un pago.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {alRegistrarPago && (
            <button className="btn-primario" onClick={() => alRegistrarPago(d.total, d.fecha < hoyISO() ? hoyISO() : d.fecha)}>
              Registrar el pago
            </button>
          )}
          <button className="btn-tonal" onClick={() => setAbierta(true)}>Otra fecha</button>
        </div>
        {hoja}
      </div>
    )
  }

  return (
    <>
      <button className="tarjeta presionable w-full text-left" onClick={() => setAbierta(true)}>
        <p className="text-[15px] font-semibold">¿Devolverlo antes de tiempo?</p>
        <p className="text-[13px] text-texto-2">
          {d?.estado === 'RECHAZADA'
            ? 'La última propuesta no se aceptó. Puedes proponer otra fecha.'
            : 'Mira cuánto sería hoy, con los intereses solo por el tiempo transcurrido.'}
        </p>
      </button>
      {hoja}
    </>
  )
}
