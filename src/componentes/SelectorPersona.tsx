import { useState } from 'react'
import { buscarPersonas, type Persona } from '../lib/personas'
import { Avatar } from './base'

const A_LA_VISTA = 4

function Datos({ p }: { p: Persona }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-[15px] font-semibold">{p.nombre}</span>
      {p.email && p.email !== p.nombre && (
        <span className="block truncate text-[13px] text-texto-2">{p.email}</span>
      )}
    </span>
  )
}

/** Personas con las que ya hay registros: se tocan en vez de escribir el correo. */
export function ListaPersonas({ personas, alElegir }: { personas: Persona[]; alElegir: (p: Persona) => void }) {
  const [todas, setTodas] = useState(false)
  const [texto, setTexto] = useState('')
  if (personas.length === 0) return null
  const hayMas = personas.length > A_LA_VISTA
  const visibles = todas ? buscarPersonas(personas, texto) : personas.slice(0, A_LA_VISTA)
  return (
    <div className="mb-3 space-y-2">
      <p className="text-[13px] text-texto-2">Personas con las que ya tienes registros</p>
      {todas && hayMas && (
        <input
          type="search" className="campo" aria-label="Buscar entre tus personas" placeholder="Buscar por nombre o correo"
          value={texto} onChange={(e) => setTexto(e.target.value)} autoComplete="off"
        />
      )}
      <ul className={`space-y-2 ${todas ? 'max-h-72 overflow-y-auto' : ''}`}>
        {visibles.map((p) => (
          <li key={p.email ?? p.nombre}>
            <button
              type="button" onClick={() => alElegir(p)}
              className="flex w-full items-center gap-3 rounded-2xl bg-superficie-2 p-3 text-left transition active:scale-[0.98]"
            >
              <Avatar nombre={p.nombre} tam={38} />
              <Datos p={p} />
            </button>
          </li>
        ))}
      </ul>
      {todas && visibles.length === 0 && <p className="text-[14px] text-texto-2">Nadie coincide con esa búsqueda.</p>}
      {hayMas && !todas && (
        <button type="button" className="enlace text-[14px]" onClick={() => setTodas(true)}>
          Ver las {personas.length} personas
        </button>
      )}
    </div>
  )
}

export function PersonaElegida({ persona, alCambiar }: { persona: Persona; alCambiar: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-marca-suave p-3">
      <Avatar nombre={persona.nombre} tam={38} />
      <Datos p={persona} />
      <button type="button" className="enlace shrink-0 text-[14px]" onClick={alCambiar}>Cambiar</button>
    </div>
  )
}
