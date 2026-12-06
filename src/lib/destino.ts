/**
 * A dónde volver después de entrar o registrarse (parámetro `?destino=`).
 *
 * Solo se aceptan rutas internas. Un `destino=//otro-sitio.com` mandaría a la
 * persona fuera de la app justo después de iniciar sesión, que es exactamente
 * lo que buscaría un enlace de phishing.
 */
export function destinoSeguro(valor: string | null): string {
  if (!valor || !valor.startsWith('/') || valor.startsWith('//') || valor.startsWith('/\\')) return '/'
  return valor
}

/** Arma `/ruta?destino=…&email=…` omitiendo lo vacío. */
export function conDestino(ruta: string, destino?: string, email?: string): string {
  const p = new URLSearchParams()
  if (destino && destino !== '/') p.set('destino', destino)
  if (email) p.set('email', email)
  const q = p.toString()
  return q ? `${ruta}?${q}` : ruta
}
