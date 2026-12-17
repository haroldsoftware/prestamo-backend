import type { Estado, FilaDesglose, OpcionesProyeccion, Proyeccion } from '@core'

export type { Estado, FilaDesglose, Proyeccion }

/** CDT: plata entregada a término que se devuelve con un interés simple anual. */
export type TipoRegistro = 'PRESTAMO' | 'VENTA_CUOTAS' | 'CDT'
/** PERSONAL: lo lleva una sola persona, sin notificar a nadie. */
export type ModoRegistro = 'COMPARTIDO' | 'PERSONAL'
export type RolPrestamo = 'PRESTAMISTA' | 'DEUDOR' | 'CODEUDOR' | 'OBSERVADOR'
export type EstadoPrestamo =
  | 'BORRADOR' | 'EN_NEGOCIACION' | 'PENDIENTE_ACEPTACION'
  | 'ACTIVO' | 'PAGADO' | 'RECHAZADO' | 'CANCELADO'
export type EstadoPago = 'PENDIENTE' | 'CONFIRMADO' | 'RECHAZADO' | 'ANULADO' | 'SIN_RESPUESTA'

export interface Yo {
  id: string
  email: string
  nombreCompleto: string
  emailVerificado: boolean
  telefono?: string
  esPrestamista: boolean
  esDeudor: boolean
  esParticipante: boolean
}

export interface UsuraVigente {
  /** Interés bancario corriente certificado, efectivo anual (decimal: 0,19 = 19%). */
  interesBancarioCorrienteEA: number
  /** Tope de usura = 1,5 × el anterior, efectivo anual (decimal). */
  usuraEA: number
  fechaCertificacion: string
  fuente: string
}

export interface Condiciones {
  montoPrincipal: number
  fechaDesembolso: string
  tasaCorrienteMensualPct: number
  /** Solo CDT: tasa anual de interés simple, en porcentaje. */
  tasaAnualPct?: number
  tasaCorrienteEA: number
  tasaMoraMensualPct: number
  tasaMoraEA: number
  modoMora: 'SIN_MORA' | 'PERSONALIZADA' | 'MAXIMO_LEGAL'
  modoCalculo: 'CUOTA_FIJA' | 'PLAZO_FIJO' | 'LIBRE' | 'CDT_AL_VENCIMIENTO' | 'CDT_INTERES_MENSUAL'
  periodicidad: 'MENSUAL' | 'QUINCENAL' | 'SEMANAL' | 'PERSONALIZADA'
  diaCorte?: number
  ventana: { diasAntes: number; diasDespues: number }
  diasGracia: number
  correrADiaHabil: boolean
  cuota: number
  plazo: number | null
  excedeUsura: boolean
  usuraVigenteAlPactar?: { valorEA: number; fechaCertificacion: string; fuente: string }
  autoConfirmarPagosDelPrestamista: boolean
}

export interface ResumenPrestamo {
  id: string
  tipo: TipoRegistro
  /** En una venta: qué se vendió. */
  concepto?: string
  modo: ModoRegistro
  /** ¿Lo creé yo? */
  esDueno: boolean
  invitacionPendiente: { email: string } | null
  compartidoDesde?: string
  rol: RolPrestamo | null
  estado: EstadoPrestamo
  descripcion?: string
  contraparte: { nombre: string; email?: string }
  montoPrincipal: number
  cuota: number
  plazo: number | null
  saldo: Estado
  enMora: boolean
  creadoEn: string
}

export interface Negociacion {
  version: number
  propuestoPor: string
  fecha: string
  cuotaPropuesta?: number
  plazoCalculado?: number
  tasaPropuesta?: number
  mensaje?: string
  respuesta: string
}

export interface Participante {
  email: string
  rol: 'CODEUDOR' | 'OBSERVADOR'
  nivel: 'COMPLETO' | 'RESUMIDO'
  estado: 'PENDIENTE_AUTORIZACION' | 'ACTIVO' | 'REVOCADO'
  solidario: boolean
  autorizaciones: number
}

export interface DetallePrestamo extends ResumenPrestamo {
  condiciones: Condiciones
  versionesCondiciones: number
  aceptaciones: Array<{ userId: string; fecha: string }>
  negociacion: Negociacion[]
  participantes: Participante[]
  pagare: { subidoEn: string } | null
  invitacion: { email: string; codigo: string } | null
  /** CDT: acuerdo para devolverlo antes del vencimiento. */
  devolucionAnticipada?: DevolucionAnticipada | null
}

export interface DevolucionAnticipada {
  estado: 'PROPUESTA' | 'ACEPTADA' | 'RECHAZADA'
  propuestaPor: string
  propuestaEn: string
  respondidaEn?: string
  fecha: string
  capital: number
  intereses: number
  mora: number
  total: number
  /** Lo que se acepta, palabra por palabra (queda como constancia). */
  texto: string
}

export interface CalculoDevolucion {
  fecha: string
  capital: number
  intereses: number
  mora: number
  total: number
  diasDelMes: number
  totalAlVencimiento: number
  vencimiento: string
}

export type SituacionFila = 'PAGADA' | 'PARCIAL' | 'ABONO' | 'SIN_PAGAR' | 'FUTURA'

/** Fila del plan real: lo que pasó y lo que falta. */
export interface FilaPlan extends FilaDesglose {
  situacion: SituacionFila
  pagadoReal: number
  porPagar: number
}

export interface PlanReal extends Omit<Proyeccion, 'filas' | 'asientos'> {
  filas: FilaPlan[]
  /** Desde dónde sigue el préstamo hoy. null si aún no está activo o ya se pagó. */
  partida: Required<Pick<OpcionesProyeccion, 'desde' | 'primerPeriodo' | 'enCurso'>> | null
}

export interface Distribucion {
  mora: number
  interes: number
  capital: number
}

export interface OpcionDePago extends Distribucion {
  tipo: 'CUOTA' | 'CUOTA_Y_ABONO' | 'PARCIAL' | 'ABONO'
  sobrante: number
  capitalDespues: number
  salda: boolean
  proximoPago: { fecha: string; monto: number } | null
}

/** A qué pertenece un pago según su monto y fecha. Lo decide el servidor. */
export interface AnalisisPago {
  periodoNumero: number
  corte: string
  ventanaInicio: string
  cuotaPendiente: number
  hayEleccion: boolean
  sugerida: 'CUOTA' | 'ABONO_CAPITAL'
  cuota: OpcionDePago
  abono: OpcionDePago | null
}

export interface Pago {
  id: string
  loanId: string
  periodoNumero: number
  monto: number
  fechaPago: string
  metodo: 'TRANSFERENCIA' | 'EFECTIVO' | 'OTRO'
  intencion: 'CUOTA' | 'PARCIAL' | 'ABONO_CAPITAL'
  /** Va completo a capital: la cuota del período sigue pendiente. */
  abonoDirecto?: boolean | null
  distribucion?: Distribucion
  estado: EstadoPago
  autoConfirmado: boolean
  /** Registrado cuando era un registro personal: nadie más lo confirmó. */
  registroPersonal?: boolean
  nota?: string
  registradoPor: string
  registradoEn: string
  comprobante: { codigoTransaccion?: string; archivo?: { archivoKey: string } }
  confirmacion?: { userId: string; fecha: string }
  rechazo?: { userId: string; fecha: string; motivo: string }
}

export interface PagoPendiente {
  id: string
  loanId: string
  monto: number
  fechaPago: string
  metodo: string
  intencion: string
  nota?: string
  codigoTransaccion?: string
  tieneComprobante: boolean
  registradoPor: string
  registradoEn: string
}

export interface Dashboard {
  esPrestamista: boolean
  esDeudor: boolean
  pagosPorConfirmar: number
  pendientesDeAceptar: number
  presté: {
    cantidad: number
    capitalColocado: number
    interesesPorCobrar: number
    moraPorCobrar: number
    enMora: number
  }
  debo: {
    cantidad: number
    capital: number
    intereses: number
    mora: number
    vencido: number
    proximaCuota: {
      loanId: string
      monto: number
      corte: string
      ventanaInicio: string
      ventanaFin: string
      diasParaLaVentana: number
    } | null
  }
  posicionNeta: number
}

export interface Invitacion {
  loanId: string
  tipo?: TipoRegistro
  concepto?: string
  modo?: ModoRegistro
  saldoActual?: number
  rolInvitado?: 'PRESTAMISTA' | 'DEUDOR'
  estado: EstadoPrestamo
  descripcion?: string
  prestamista: string
  emailInvitado: string
  condiciones: Condiciones
  plan: Proyeccion
}

export interface EntradaAuditoria {
  _id: string
  accion: string
  descripcion: string
  fecha: string
  userId?: string
}
