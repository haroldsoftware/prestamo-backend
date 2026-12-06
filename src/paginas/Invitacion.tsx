/**
 * Vista pública de la invitación.
 *
 * Es la pantalla que decide si el producto funciona: sin el deudor registrado
 * no hay doble confirmación, y por tanto no hay producto. Por eso se puede ver
 * TODO —monto, tasa, plan de pagos— antes de crear una cuenta. Pedir el
 * registro antes de mostrar nada es la forma más rápida de perder a alguien.
 */
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useInvitacion } from '../api/hooks'
import { useSesion } from '../hooks/sesion'
import { conDestino } from '../lib/destino'
import { Aviso, Cargando, Fila } from '../componentes/base'
import { MarcoAuth } from '../componentes/MarcoAuth'
import { TablaDesglose } from '../componentes/TablaDesglose'
import { fechaLarga, pesos, porcentaje } from '../lib/formato'
import { esCdtRegistro, esVenta } from '../lib/vocabulario'

export function Invitacion() {
  const { codigo = '' } = useParams()
  const { data, isLoading, error } = useInvitacion(codigo)
  const { usuario, cargando, salir } = useSesion()
  const navegar = useNavigate()

  // Se espera también a la sesión: decidir antes mostraría "crea tu cuenta" a
  // quien ya tiene la sesión abierta.
  if (isLoading || cargando) return <Cargando />

  if (error || !data) {
    return (
      <MarcoAuth titulo="Esta invitación no está disponible" subtitulo="Puede que haya vencido o que ya la hayan usado.">
        <div className="tarjeta p-5">
          <Link className="btn-primario w-full" to="/entrar">Ir a entrar</Link>
        </div>
      </MarcoAuth>
    )
  }

  const destino = `/prestamos/${data.loanId}`
  const esElInvitado = usuario?.email.toLowerCase() === data.emailInvitado.toLowerCase()

  // Ya entró con el correo invitado (el backend lo vinculó al registrarse):
  // lo que le queda es revisar y aceptar, y eso se hace en el préstamo.
  if (esElInvitado) return <Navigate to={destino} replace />

  async function cambiarDeCuenta() {
    await salir()
    navegar(conDestino('/entrar', destino, data!.emailInvitado), { replace: true })
  }

  const c = data.condiciones
  const venta = esVenta(data)
  const cdt = esCdtRegistro(data)
  const personal = data.modo === 'PERSONAL'
  // Quien invita puede ser el que presta o el que recibe: los textos siguen al invitado.
  const invitadoDa = data.rolInvitado === 'PRESTAMISTA'
  const quien = data.prestamista
  const quePaso = venta
    ? (invitadoDa ? `Tú le vendiste a ${quien}.` : `${quien} te vendió.`)
    : cdt
      ? (invitadoDa ? `Tú le entregaste la plata a ${quien}.` : `${quien} te entregó la plata.`)
      : (invitadoDa ? `Tú le prestaste la plata a ${quien}.` : `${quien} te prestó la plata.`)

  return (
    <MarcoAuth
      titulo={personal
        ? `${data.prestamista} te invita a llevar juntos esta cuenta`
        : venta ? `${data.prestamista} registró una venta a cuotas contigo`
          : cdt ? `${data.prestamista} registró un CDT contigo` : `${data.prestamista} registró un préstamo contigo`}
      subtitulo={`${quePaso} Míralo con calma: no pasa nada hasta que tú lo aceptes.`}
    >
      <div className="space-y-4">
        <div className="tarjeta p-5">
          <p className="text-[13px] font-medium text-texto-2">{venta ? `Valor total${data.concepto ? ` · ${data.concepto}` : ''}` : invitadoDa ? (cdt ? 'Le entregaste' : 'Le prestaste') : cdt ? 'Te entregaría' : 'Te prestaría'}</p>
          <p className="cifra text-[38px] font-bold leading-tight">{pesos(c.montoPrincipal)}</p>
          {personal && data.saldoActual !== undefined && (
            <p className="mt-1 text-[15px] text-texto-2">
              Saldo hoy: <strong className="cifra text-texto">{pesos(data.saldoActual)}</strong>. Lo llevaba{' '}
              {data.prestamista} por su cuenta; si aceptas, desde ahora cada pago lo confirman los dos.
            </p>
          )}
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-superficie-2 p-3">
              <p className="text-[12px] text-texto-2">
                {cdt
                  ? (c.modoCalculo === 'CDT_INTERES_MENSUAL' ? 'Intereses cada mes' : invitadoDa ? 'Te devolvería al final' : 'Devolverías al final')
                  : invitadoDa ? 'Recibirías cada mes' : 'Pagarías cada mes'}
              </p>
              <p className="cifra text-[18px] font-bold">{c.cuota ? pesos(c.cuota) : 'Libre'}</p>
            </div>
            <div className="rounded-2xl bg-superficie-2 p-3">
              <p className="text-[12px] text-texto-2">Durante</p>
              <p className="text-[18px] font-bold">{c.plazo ? `${c.plazo} meses` : 'Sin plazo fijo'}</p>
            </div>
          </div>
        </div>

        <dl className="grupo">
          {cdt ? (
            <>
              <Fila
                k="Interés"
                v={`${porcentaje(c.tasaAnualPct ?? 0)} anual`}
                extra={`Simple · ${c.modoCalculo === 'CDT_INTERES_MENSUAL' ? 'se paga cada mes' : 'se paga al vencimiento'}`}
              />
              <Fila k={invitadoDa ? 'Si no te devuelve a tiempo' : 'Si no devuelves a tiempo'} v={c.modoMora === 'SIN_MORA' ? 'No se cobra mora' : `${c.tasaMoraMensualPct.toFixed(2)}% mensual`} />
              <Fila k="Entrega de la plata" v={fechaLarga(c.fechaDesembolso)} />
            </>
          ) : venta ? (
            <>
              <Fila k="Qué se vendió" v={data.concepto ?? '—'} />
              <Fila k="Interés" v="Sin interés" />
              <Fila k="Fecha de la venta" v={fechaLarga(c.fechaDesembolso)} />
            </>
          ) : (
            <>
              <Fila k="Interés" v={`${c.tasaCorrienteMensualPct.toFixed(2)}% mensual`} extra={`${porcentaje(c.tasaCorrienteEA * 100)} efectivo anual`} />
              <Fila k={invitadoDa ? 'Si se atrasa' : 'Si te atrasas'} v={c.modoMora === 'SIN_MORA' ? 'No se cobra mora' : `${c.tasaMoraMensualPct.toFixed(2)}% mensual`} />
              <Fila k="Entrega de la plata" v={fechaLarga(c.fechaDesembolso)} />
            </>
          )}
        </dl>

        {data.plan.totalIntereses > 0 && (
          <Aviso tipo="info">
            En total {invitadoDa ? 'recibirías' : 'pagarías'} <strong className="cifra">{pesos(c.montoPrincipal + data.plan.totalIntereses)}</strong>:{' '}
            {pesos(c.montoPrincipal)} de {cdt ? 'lo entregado' : 'lo prestado'} y <strong className="cifra">{pesos(data.plan.totalIntereses)}</strong> de intereses.
          </Aviso>
        )}

        {c.excedeUsura && (
          <Aviso tipo="atencion" titulo="Esta tasa supera el tope legal">
            La tasa pactada está por encima de la tasa de usura vigente en Colombia. Cobrar por
            encima de ese tope es delito (art. 305 del Código Penal). Piénsalo bien antes de
            aceptar, y consulta la tasa vigente en la Superintendencia Financiera.
          </Aviso>
        )}

        <section>
          <h2 className="titulo-seccion">{cdt ? 'Así quedaría mes a mes' : invitadoDa ? 'Así quedarían los primeros pagos' : 'Así quedarían tus primeros pagos'}</h2>
          <TablaDesglose filas={data.plan.filas} soloConMovimiento={cdt} />
        </section>

        {usuario ? (
          // Sesión abierta con OTRA cuenta (p. ej. quien creó el préstamo abriendo
          // su propio enlace, o un celular compartido).
          <div className="tarjeta space-y-3 p-5 text-center">
            <p className="text-[16px] font-semibold">Esta invitación es para otra cuenta</p>
            <p className="text-[14px] text-texto-2">
              Entraste como <strong className="text-texto">{usuario.email}</strong>, pero la invitación es
              para <strong className="text-texto">{data.emailInvitado}</strong>.
            </p>
            <button className="btn-primario w-full" onClick={cambiarDeCuenta}>
              Entrar con {data.emailInvitado}
            </button>
            <Link className="btn-secundario w-full" to="/">Seguir con mi cuenta</Link>
          </div>
        ) : (
          <div className="tarjeta space-y-3 p-5 text-center">
            <p className="text-[16px] font-semibold">Para aceptar o proponer {cdt ? 'cambios' : 'otra cuota'}, entra a tu cuenta</p>
            <p className="text-[14px] text-texto-2">
              Si no tienes, créala con el correo <strong className="text-texto">{data.emailInvitado}</strong>.
            </p>
            <Link className="btn-primario w-full" to={conDestino('/registro', destino, data.emailInvitado)}>Crear mi cuenta</Link>
            <Link className="btn-secundario w-full" to={conDestino('/entrar', destino, data.emailInvitado)}>Ya tengo cuenta</Link>
          </div>
        )}
      </div>
    </MarcoAuth>
  )
}
