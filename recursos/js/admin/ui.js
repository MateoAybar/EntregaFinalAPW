// piezas de interfaz del panel. Todo el texto se inserta con textContent: nada de lo que viene
// de la base se interpreta como HTML.
import { formatearPrecio } from '../funciones.js'

// crea un elemento: h('button', { class: 'boton', onclick: fn }, 'Guardar')
function h(etiqueta, atributos = {}, ...hijos) {
    const elemento = document.createElement(etiqueta)
    Object.entries(atributos || {}).forEach(([clave, valor]) => {
        if (valor === null || valor === undefined || valor === false) return
        if (clave.startsWith('on') && typeof valor === 'function') elemento.addEventListener(clave.slice(2), valor)
        else if (clave === 'dataset') Object.assign(elemento.dataset, valor)
        else if (valor === true) elemento.setAttribute(clave, '')
        else elemento.setAttribute(clave, valor)
    })
    agregar(elemento, hijos)
    return elemento
}

function agregar(elemento, hijos) {
    hijos.flat(Infinity).forEach((hijo) => {
        if (hijo === null || hijo === undefined || hijo === false) return
        elemento.append(hijo instanceof Node ? hijo : document.createTextNode(String(hijo)))
    })
}

function vaciar(elemento, ...hijos) {
    elemento.replaceChildren()
    agregar(elemento, hijos)
    return elemento
}

const precio = (valor) => (valor === null || valor === undefined || valor === '' ? '—' : formatearPrecio(valor))

const formatoFecha = new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Argentina/Cordoba' })
const formatoFechaHora = new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Argentina/Cordoba' })

function fecha(valor) {
    if (!valor) return '—'
    const texto = /^\d{4}-\d{2}-\d{2}$/.test(valor) ? `${valor}T12:00:00-03:00` : valor
    return formatoFecha.format(new Date(texto))
}

function fechaHora(valor) {
    return valor ? formatoFechaHora.format(new Date(valor)) : '—'
}

function capitalizar(texto) {
    const valor = String(texto || '')
    return valor.charAt(0).toUpperCase() + valor.slice(1)
}

// avisos breves abajo a la derecha, anunciados por lectores de pantalla.
function aviso(mensaje, tipo = 'ok') {
    const zona = document.getElementById('avisos')
    if (!zona) return
    const elemento = h('p', { class: `aviso-panel aviso-panel--${tipo}`, role: tipo === 'error' ? 'alert' : 'status' }, mensaje)
    zona.append(elemento)
    setTimeout(() => elemento.remove(), tipo === 'error' ? 7000 : 4000)
}

function error(e) {
    console.error(e)
    aviso(e?.message || 'Algo salió mal.', 'error')
    if (e?.name === 'ErrorSesion') window.dispatchEvent(new CustomEvent('panel:sesion-vencida'))
}

// ventana modal con <dialog>. Devuelve { dialogo, cuerpo, cerrar }.
function abrirDialogo({ titulo, ancho = 'normal', alCerrar } = {}) {
    const idTitulo = `dialogo-titulo-${Date.now()}`
    const cuerpo = h('div', { class: 'dialogo-panel__cuerpo' })
    const botonCerrar = h('button', { type: 'button', class: 'boton-icono', 'aria-label': 'Cerrar' }, '✕')
    const dialogo = h('dialog', { class: `dialogo-panel dialogo-panel--${ancho}`, 'aria-labelledby': idTitulo },
        h('div', { class: 'dialogo-panel__cabecera' }, h('h2', { id: idTitulo }, titulo), botonCerrar),
        cuerpo)
    const cerrar = () => {
        if (dialogo.open) dialogo.close()
    }
    botonCerrar.addEventListener('click', cerrar)
    dialogo.addEventListener('close', () => {
        dialogo.remove()
        if (alCerrar) alCerrar()
    })
    document.body.append(dialogo)
    dialogo.showModal()
    return { dialogo, cuerpo, cerrar }
}

function confirmar(mensaje, { textoAceptar = 'Confirmar', peligro = false } = {}) {
    return new Promise((resolver) => {
        let respuesta = false
        const { cuerpo, cerrar } = abrirDialogo({ titulo: 'Confirmar', ancho: 'chico', alCerrar: () => resolver(respuesta) })
        vaciar(cuerpo,
            h('p', {}, mensaje),
            h('div', { class: 'acciones-form' },
                h('button', { type: 'button', class: 'boton boton--secundario', onclick: cerrar }, 'Cancelar'),
                h('button', {
                    type: 'button',
                    class: `boton ${peligro ? 'boton--peligro' : 'boton--primario'}`,
                    onclick: () => { respuesta = true; cerrar() }
                }, textoAceptar)))
    })
}

let contadorCampos = 0

// campo de formulario con etiqueta, ayuda y lugar para el error.
// def: { nombre, etiqueta, tipo, opciones, requerido, min, max, paso, ayuda, valor, lista, ancho }
function campo(def) {
    contadorCampos += 1
    const id = `campo-${def.nombre}-${contadorCampos}`
    const idError = `${id}-error`
    const idAyuda = def.ayuda ? `${id}-ayuda` : null
    const comunes = {
        id,
        name: def.nombre,
        required: def.requerido,
        'aria-describedby': [idAyuda, idError].filter(Boolean).join(' '),
        autocomplete: def.autocompletar || 'off'
    }
    let control
    if (def.tipo === 'select') {
        control = h('select', comunes, (def.opciones || []).map((opcion) => {
            const [valor, texto] = Array.isArray(opcion) ? opcion : [opcion, capitalizar(opcion)]
            return h('option', { value: valor, selected: String(def.valor ?? '') === String(valor) }, texto)
        }))
    } else if (def.tipo === 'textarea') {
        control = h('textarea', { ...comunes, rows: def.filas || 3, maxlength: def.max || 1000 })
        control.value = def.valor ?? ''
    } else if (def.tipo === 'checkbox') {
        control = h('input', { ...comunes, type: 'checkbox', checked: Boolean(def.valor) })
        return h('div', { class: `campo-panel campo-panel--check ${def.ancho === 'completo' ? 'campo-panel--completo' : ''}` },
            h('label', { for: id }, control, ' ', def.etiqueta),
            def.ayuda && h('p', { class: 'campo-panel__ayuda', id: idAyuda }, def.ayuda),
            h('p', { class: 'campo-panel__error', id: idError }))
    } else {
        control = h('input', {
            ...comunes,
            type: def.tipo || 'text',
            min: def.min,
            max: def.max,
            step: def.paso,
            list: def.lista,
            inputmode: def.tipo === 'number' ? 'decimal' : undefined,
            accept: def.aceptar
        })
        if (def.tipo !== 'file') control.value = def.valor ?? ''
    }
    return h('div', { class: `campo-panel ${def.ancho === 'completo' ? 'campo-panel--completo' : ''}` },
        h('label', { for: id }, def.etiqueta, def.requerido ? h('span', { class: 'campo-panel__requerido', 'aria-hidden': 'true' }, ' *') : null),
        control,
        def.ayuda && h('p', { class: 'campo-panel__ayuda', id: idAyuda }, def.ayuda),
        h('p', { class: 'campo-panel__error', id: idError }))
}

// lee los valores de un formulario según las definiciones de sus campos.
function leerFormulario(formulario, campos) {
    const valores = {}
    campos.forEach((def) => {
        const control = formulario.elements.namedItem(def.nombre)
        if (!control) return
        if (def.tipo === 'checkbox') valores[def.nombre] = control.checked
        else if (def.tipo === 'number') valores[def.nombre] = control.value === '' ? null : Number(control.value)
        else if (def.tipo === 'file') valores[def.nombre] = control.files?.[0] || null
        else valores[def.nombre] = control.value.trim()
    })
    return valores
}

function mostrarErrores(formulario, errores) {
    formulario.querySelectorAll('[aria-invalid]').forEach((control) => control.removeAttribute('aria-invalid'))
    formulario.querySelectorAll('.campo-panel__error').forEach((p) => { p.textContent = '' })
    let primero = null
    Object.entries(errores).forEach(([nombre, mensaje]) => {
        const control = formulario.elements.namedItem(nombre)
        if (!control || !control.id) return
        control.setAttribute('aria-invalid', 'true')
        const p = document.getElementById(`${control.id}-error`)
        if (p) p.textContent = mensaje
        if (!primero) primero = control
    })
    if (primero) primero.focus()
    return Object.keys(errores).length === 0
}

// validación nativa (required, min, type=email...) convertida en mensajes junto a cada campo.
function erroresNativos(formulario) {
    const errores = {}
    Array.from(formulario.elements).forEach((control) => {
        if (!control.name || !control.willValidate || control.checkValidity()) return
        const v = control.validity
        if (v.valueMissing) errores[control.name] = 'Este dato es obligatorio.'
        else if (v.rangeUnderflow) errores[control.name] = `El mínimo es ${control.min}.`
        else if (v.rangeOverflow) errores[control.name] = `El máximo es ${control.max}.`
        else if (v.typeMismatch) errores[control.name] = 'El formato no es válido.'
        else if (v.stepMismatch) errores[control.name] = 'Usá un número entero.'
        else errores[control.name] = 'Revisá este dato.'
    })
    return errores
}

// formulario completo dentro de un diálogo. validar(valores) devuelve errores; guardar(valores) es async.
function formularioDialogo({ titulo, campos, textoGuardar = 'Guardar', validar, guardar, extra, ancho = 'normal' }) {
    const { cuerpo, cerrar } = abrirDialogo({ titulo, ancho })
    const estado = h('p', { class: 'form-panel__estado', role: 'status' })
    const botonGuardar = h('button', { type: 'submit', class: 'boton boton--primario' }, textoGuardar)
    const formulario = h('form', { class: 'form-panel', novalidate: true },
        h('div', { class: 'form-panel__grilla' }, campos.map(campo)),
        extra || null,
        estado,
        h('div', { class: 'acciones-form' },
            h('button', { type: 'button', class: 'boton boton--secundario', onclick: cerrar }, 'Cancelar'),
            botonGuardar))
    formulario.addEventListener('submit', async (evento) => {
        evento.preventDefault()
        const valores = leerFormulario(formulario, campos)
        const errores = { ...erroresNativos(formulario), ...(validar ? validar(valores) : {}) }
        if (!mostrarErrores(formulario, errores)) return
        botonGuardar.disabled = true
        estado.textContent = 'Guardando…'
        try {
            await guardar(valores, formulario)
            cerrar()
        } catch (e) {
            if (e?.name === 'ErrorSesion') cerrar()
            error(e)
            estado.textContent = e.message
        } finally {
            botonGuardar.disabled = false
        }
    })
    vaciar(cuerpo, formulario)
    formulario.querySelector('input, select, textarea')?.focus()
    return { formulario, cerrar }
}

// tabla con encabezado. columnas: [{ titulo, valor: (fila) => nodo o texto, clase }]
function tabla({ columnas, filas, vacio = 'No hay datos para mostrar.', titulo }) {
    if (!filas.length) return h('p', { class: 'vacio-panel' }, vacio)
    return h('div', { class: 'tabla-panel', tabindex: '0', role: 'region', 'aria-label': `Tabla: ${titulo || 'datos'}` },
        h('table', {},
            titulo ? h('caption', { class: 'visualmente-oculto' }, titulo) : null,
            h('thead', {}, h('tr', {}, columnas.map((columna) => h('th', { scope: 'col', class: columna.clase }, columna.titulo)))),
            h('tbody', {}, filas.map((fila) => h('tr', {}, columnas.map((columna) => h('td', { class: columna.clase }, columna.valor(fila))))))))
}

function cargando(contenedor, texto = 'Cargando…') {
    vaciar(contenedor, h('p', { class: 'cargando-panel', role: 'status' }, texto))
}

function tarjetaDato(etiqueta, valor, detalle) {
    return h('div', { class: 'dato-panel' },
        h('p', { class: 'dato-panel__etiqueta' }, etiqueta),
        h('p', { class: 'dato-panel__valor' }, valor),
        detalle ? h('p', { class: 'dato-panel__detalle' }, detalle) : null)
}

function insignia(texto, tipo = 'neutra') {
    return h('span', { class: `insignia-panel insignia-panel--${tipo}` }, texto)
}

function descargar(nombre, contenido, tipo = 'text/csv;charset=utf-8') {
    const blob = new Blob(['﻿', contenido], { type: tipo })
    const enlace = h('a', { href: URL.createObjectURL(blob), download: nombre })
    document.body.append(enlace)
    enlace.click()
    setTimeout(() => {
        URL.revokeObjectURL(enlace.href)
        enlace.remove()
    }, 1000)
}

export {
    h, vaciar, precio, fecha, fechaHora, capitalizar, aviso, error, abrirDialogo, confirmar,
    campo, leerFormulario, mostrarErrores, erroresNativos, formularioDialogo, tabla, cargando,
    tarjetaDato, insignia, descargar
}
