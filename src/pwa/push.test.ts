import { describe, expect, it } from 'vitest'
import { aBytes, mismaClave, resolverEstado, type EntornoPush } from './push'

const android: EntornoPush = { soportado: true, ios: false, instalada: true, permiso: 'default', suscrito: false }
const iphone: EntornoPush = { ...android, ios: true }

describe('estado de las notificaciones', () => {
  it('encendido exige permiso Y suscripción', () => {
    expect(resolverEstado({ ...android, permiso: 'granted', suscrito: true })).toBe('ENCENDIDO')
    expect(resolverEstado({ ...android, permiso: 'granted' })).toBe('APAGADO')
    expect(resolverEstado(android)).toBe('APAGADO')
  })
  it('permiso negado', () => {
    expect(resolverEstado({ ...android, permiso: 'denied', suscrito: true })).toBe('BLOQUEADO')
  })
  it('iPhone: primero instalar, luego actualizar', () => {
    expect(resolverEstado({ ...iphone, soportado: false, instalada: false })).toBe('FALTA_INSTALAR')
    expect(resolverEstado({ ...iphone, soportado: false })).toBe('FALTA_ACTUALIZAR')
    expect(resolverEstado(iphone)).toBe('APAGADO')
  })
  it('navegador sin push', () => {
    expect(resolverEstado({ ...android, soportado: false })).toBe('NO_DISPONIBLE')
  })
})

describe('clave VAPID', () => {
  it('decodifica base64url sin relleno', () => {
    expect([...aBytes('-_8')]).toEqual([0xfb, 0xff])
  })
  it('detecta que el servidor cambió de clave', () => {
    expect(mismaClave(aBytes('AQID').buffer, aBytes('AQID'))).toBe(true)
    expect(mismaClave(aBytes('AQID').buffer, aBytes('AQIE'))).toBe(false)
    expect(mismaClave(null, aBytes('AQID'))).toBe(false)
  })
})
