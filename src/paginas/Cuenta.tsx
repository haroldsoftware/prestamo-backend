import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useYo } from '../api/hooks'
import { Avatar, useToast } from '../componentes/base'
import { HojaInstalar, useInstalacion } from '../componentes/Instalar'
import {
  IconoAgregarInicio, IconoCampana, IconoChevron, IconoCorreo, IconoEscudo, IconoSalir,
} from '../componentes/Iconos'
import { Pantalla } from '../componentes/Pantalla'
import { alternarMontos, useMontosOcultos } from '../hooks/privacidad'
import { useSesion } from '../hooks/sesion'
import { activarPush, desactivarPush, estadoPush, type EstadoPush } from '../pwa/push'

export function Cuenta() {
  const { usuario, salir } = useSesion()
  const { data: yo } = useYo()
  const navegar = useNavigate()
  const instalacion = useInstalacion()
  const [instalar, setInstalar] = useState(false)
  const oculto = useMontosOcultos()
  const nombre = yo?.nombreCompleto ?? usuario?.nombreCompleto ?? ''

  return (
    <Pantalla titulo="Cuenta">
      <div className="space-y-6">
        <div className="tarjeta flex items-center gap-4">
          <Avatar nombre={nombre || '?'} tam={60} />
          <div className="min-w-0">
            <p className="truncate text-[19px] font-semibold">{nombre}</p>
            <p className="truncate text-[15px] text-texto-2">{yo?.email ?? usuario?.email}</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {yo?.emailVerificado
                ? <span className="insignia bg-exito-suave text-exito">Correo confirmado</span>
                : <span className="insignia bg-atencion-suave text-atencion">Correo sin confirmar</span>}
              {yo?.esPrestamista && <span className="insignia bg-superficie-2 text-texto-2">Prestas</span>}
              {yo?.esDeudor && <span className="insignia bg-superficie-2 text-texto-2">Debes</span>}
            </div>
          </div>
        </div>

        <section>
          <h2 className="titulo-seccion">Preferencias</h2>
          <div className="grupo">
            <label className="flex min-h-[52px] items-center gap-3.5 px-4">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#5e5ce6] text-white">
                <IconoEscudo tam={18} />
              </span>
              <span className="flex-1 text-[16px]">Ocultar montos</span>
              <Interruptor activo={oculto} onCambio={alternarMontos} etiqueta="Ocultar montos" />
            </label>
            <FilaNotificaciones alInstalar={() => setInstalar(true)} />
            {!instalacion.instalada && (
              <button className="flex min-h-[52px] w-full items-center gap-3.5 px-4 text-left active:bg-superficie-2" onClick={() => setInstalar(true)}>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-marca-solido text-white">
                  <IconoAgregarInicio tam={18} />
                </span>
                <span className="flex-1 text-[16px]">Agregar a la pantalla de inicio</span>
                <IconoChevron tam={16} className="text-texto-3" />
              </button>
            )}
            {yo && !yo.emailVerificado && (
              <div className="flex min-h-[52px] items-center gap-3.5 px-4 py-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#ff9f0a] text-white">
                  <IconoCorreo tam={18} />
                </span>
                <span className="flex-1 text-[15px] text-texto-2">
                  Busca en tu correo el enlace de confirmación. Sin él no puedes aceptar préstamos ni
                  confirmar pagos.
                </span>
              </div>
            )}
          </div>
          <p className="mx-4 mt-2 text-[13px] text-texto-2">
            Con los montos ocultos puedes abrir la app frente a otras personas sin mostrar cifras.
          </p>
        </section>

        <section>
          <div className="grupo">
            <button
              className="flex min-h-[52px] w-full items-center justify-center gap-2 px-4 text-[16px] font-semibold text-peligro active:bg-superficie-2"
              onClick={() => void salir().then(() => navegar('/entrar'))}
            >
              <IconoSalir tam={20} /> Cerrar sesión
            </button>
          </div>
        </section>

        <footer className="space-y-2 px-4 text-center text-[12px] leading-relaxed text-texto-3">
          <p className="font-semibold text-texto-2">Cuentas claras, amistades largas.</p>
          <p>
            Esta herramienta lleva el registro de préstamos entre personas. No mueve dinero, no es
            una entidad vigilada por la Superintendencia Financiera y no intermedia en los acuerdos.
          </p>
        </footer>
      </div>
      <HojaInstalar abierta={instalar} alCerrar={() => setInstalar(false)} />
    </Pantalla>
  )
}

const AYUDA_PUSH: Record<EstadoPush, string> = {
  ENCENDIDO: 'Te avisamos en este teléfono, aunque la app esté cerrada.',
  APAGADO: 'Entérate al instante cuando un pago espere tu confirmación.',
  BLOQUEADO: 'Están bloqueadas. Permítelas para Cuentas Claras en los ajustes de tu teléfono.',
  FALTA_INSTALAR: 'En el iPhone solo funcionan con la app en la pantalla de inicio. Toca para ver cómo agregarla.',
  FALTA_ACTUALIZAR: 'Necesitas iOS 16.4 o más reciente. Actualiza tu iPhone para recibirlas.',
  NO_DISPONIBLE: 'Este navegador no permite notificaciones.',
}

function FilaNotificaciones({ alInstalar }: { alInstalar(): void }) {
  const [estado, setEstado] = useState<EstadoPush | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const toast = useToast()

  useEffect(() => {
    const revisar = () => void estadoPush().then(setEstado)
    revisar()
    // Al volver de los ajustes del teléfono el permiso pudo cambiar.
    document.addEventListener('visibilitychange', revisar)
    return () => document.removeEventListener('visibilitychange', revisar)
  }, [])

  const alternar = async () => {
    if (ocupado) return
    setOcupado(true)
    try {
      if (estado === 'ENCENDIDO') {
        await desactivarPush()
        setEstado(await estadoPush())
      } else {
        setEstado(await activarPush())
      }
    } catch (e) {
      // Los errores del navegador (DOMException) vienen en inglés técnico.
      const propio = e instanceof Error && !(e instanceof DOMException)
      toast({ texto: propio ? e.message : 'No pudimos activar las notificaciones. Intenta de nuevo.', tipo: 'error' })
      setEstado(await estadoPush())
    } finally {
      setOcupado(false)
    }
  }

  if (!estado) return null
  const alternable = estado === 'ENCENDIDO' || estado === 'APAGADO'
  const contenido = (
    <>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#ff3b30] text-white">
        <IconoCampana tam={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px]">Notificaciones</span>
        <span className="block text-[13px] leading-snug text-texto-2">{AYUDA_PUSH[estado]}</span>
      </span>
    </>
  )
  const clase = 'flex min-h-[52px] w-full items-center gap-3.5 px-4 py-2.5 text-left'

  if (estado === 'FALTA_INSTALAR') {
    return (
      <button className={`${clase} active:bg-superficie-2`} onClick={alInstalar}>
        {contenido}
        <IconoChevron tam={16} className="text-texto-3" />
      </button>
    )
  }
  return (
    <div className={clase} aria-busy={ocupado}>
      {contenido}
      {alternable && (
        <Interruptor activo={estado === 'ENCENDIDO'} onCambio={() => void alternar()} etiqueta="Notificaciones" />
      )}
    </div>
  )
}

function Interruptor({ activo, onCambio, etiqueta }: { activo: boolean; onCambio(): void; etiqueta: string }) {
  return (
    <button
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      onClick={(e) => { e.preventDefault(); onCambio() }}
      className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-200 ${activo ? 'bg-[#34c759]' : 'bg-superficie-2 ring-1 ring-separador'}`}
    >
      <span
        className={`absolute left-0 top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow transition-transform duration-200 ${activo ? 'translate-x-[22px]' : 'translate-x-[2px]'}`}
      />
    </button>
  )
}
