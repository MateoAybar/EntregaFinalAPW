// arranque del panel: ingreso, rol del usuario, menú y navegación por secciones (#/ventas, #/stock...).
import { iniciarSesion, cerrarSesion, usuarioActual, api } from './api.js'
import { h, vaciar, cargando, error, mostrarErrores, erroresNativos } from './ui.js'
import resumen from './secciones/resumen.js'
import productos from './secciones/productos.js'
import stock from './secciones/stock.js'
import ventas from './secciones/ventas.js'
import envios from './secciones/envios.js'
import compras from './secciones/compras.js'
import finanzas from './secciones/finanzas.js'
import promos from './secciones/promos.js'
import usuarios from './secciones/usuarios.js'
import auditoria from './secciones/auditoria.js'

const SECCIONES = [resumen, productos, stock, ventas, envios, compras, finanzas, promos, usuarios, auditoria]

const elementos = {
    barra: document.getElementById('barra-panel'),
    menu: document.getElementById('menu-panel'),
    lista: document.getElementById('lista-secciones'),
    botonMenu: document.getElementById('boton-menu'),
    ingreso: document.getElementById('ingreso'),
    formIngreso: document.getElementById('form-ingreso'),
    estadoIngreso: document.getElementById('estado-ingreso'),
    vista: document.getElementById('vista'),
    usuario: document.getElementById('usuario-actual'),
    salir: document.getElementById('boton-salir'),
    principal: document.getElementById('contenido-panel')
}

const contexto = { rol: null, nombre: '', email: '', esAdmin: false }

function seccionesPermitidas() {
    return SECCIONES.filter((seccion) => !seccion.soloAdmin || contexto.esAdmin)
}

function mostrarIngreso(mensaje = '') {
    elementos.barra.hidden = true
    elementos.menu.hidden = true
    elementos.vista.hidden = true
    elementos.ingreso.hidden = false
    elementos.estadoIngreso.textContent = mensaje
    document.title = 'Ingresar | Panel de gestión | CBA.URBAN'
    document.getElementById('ingreso-email').focus()
}

function mostrarSinAcceso() {
    elementos.ingreso.hidden = true
    elementos.menu.hidden = true
    elementos.barra.hidden = false
    elementos.vista.hidden = false
    vaciar(elementos.vista,
        h('section', { class: 'seccion-panel', 'aria-labelledby': 'titulo-sin-acceso' },
            h('h1', { id: 'titulo-sin-acceso', class: 'seccion-panel__titulo' }, 'Cuenta pendiente'),
            h('p', {}, `Tu cuenta (${contexto.email}) todavía no tiene permisos. Pedile a un administrador que te asigne el rol de vendedor o de administrador en la sección Usuarios.`)))
}

function armarMenu() {
    vaciar(elementos.lista, seccionesPermitidas().map((seccion) => h('li', {},
        h('a', { class: 'menu-panel__enlace', href: `#/${seccion.id}`, dataset: { seccion: seccion.id } },
            h('span', { class: 'menu-panel__icono', 'aria-hidden': 'true' }, seccion.icono),
            seccion.titulo))))
}

async function cargarPerfil() {
    const usuario = usuarioActual()
    const filas = await api(`perfiles?id=eq.${usuario.id}&select=rol,nombre`)
    const perfil = filas?.[0] || { rol: 'pendiente', nombre: '' }
    contexto.rol = perfil.rol
    contexto.nombre = perfil.nombre || usuario.email
    contexto.email = usuario.email
    contexto.esAdmin = perfil.rol === 'admin'
    const nombreRol = { admin: 'Administrador', vendedor: 'Vendedor', pendiente: 'Sin acceso' }[perfil.rol] || perfil.rol
    elementos.usuario.textContent = `${contexto.nombre} · ${nombreRol}`
}

async function entrarAlPanel() {
    elementos.ingreso.hidden = true
    elementos.barra.hidden = false
    elementos.vista.hidden = false
    cargando(elementos.vista, 'Cargando tu cuenta…')
    try {
        await cargarPerfil()
    } catch (e) {
        error(e)
        if (e.name === 'ErrorSesion') return mostrarIngreso(e.message)
        vaciar(elementos.vista, h('p', { class: 'vacio-panel' }, 'No se pudo cargar tu cuenta. Recargá la página para intentar de nuevo.'))
        return
    }
    if (contexto.rol === 'pendiente') return mostrarSinAcceso()
    elementos.menu.hidden = false
    armarMenu()
    mostrarSeccionActual()
}

let renderEnCurso = 0

async function mostrarSeccionActual() {
    if (!usuarioActual() || !contexto.rol || contexto.rol === 'pendiente') return
    const permitidas = seccionesPermitidas()
    const id = (location.hash.match(/^#\/([a-z-]+)/) || [])[1]
    const seccion = permitidas.find((item) => item.id === id) || permitidas[0]
    if (seccion.id !== id) {
        history.replaceState(null, '', `#/${seccion.id}`)
    }
    elementos.lista.querySelectorAll('a').forEach((enlace) => {
        if (enlace.dataset.seccion === seccion.id) enlace.setAttribute('aria-current', 'page')
        else enlace.removeAttribute('aria-current')
    })
    cerrarMenuMovil()
    document.title = `${seccion.titulo} | Panel de gestión | CBA.URBAN`
    const numero = ++renderEnCurso
    const contenedor = h('section', { class: 'seccion-panel', 'aria-labelledby': `titulo-${seccion.id}` })
    vaciar(elementos.vista, contenedor)
    cargando(contenedor)
    try {
        await seccion.render(contenedor, contexto)
    } catch (e) {
        if (numero !== renderEnCurso) return
        error(e)
        if (e.name === 'ErrorSesion') return
        vaciar(contenedor,
            h('h1', { id: `titulo-${seccion.id}`, class: 'seccion-panel__titulo' }, seccion.titulo),
            h('p', { class: 'vacio-panel' }, `No se pudo cargar la sección: ${e.message}`),
            h('button', { type: 'button', class: 'boton boton--secundario', onclick: mostrarSeccionActual }, 'Reintentar'))
    }
    if (numero === renderEnCurso) {
        window.scrollTo(0, 0)
        elementos.principal.focus({ preventScroll: true })
    }
}

function cerrarMenuMovil() {
    elementos.menu.classList.remove('menu-panel--abierto')
    elementos.botonMenu.setAttribute('aria-expanded', 'false')
}

elementos.botonMenu.addEventListener('click', () => {
    const abierto = elementos.menu.classList.toggle('menu-panel--abierto')
    elementos.botonMenu.setAttribute('aria-expanded', String(abierto))
})

document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape' && elementos.menu.classList.contains('menu-panel--abierto')) {
        cerrarMenuMovil()
        elementos.botonMenu.focus()
    }
})

elementos.formIngreso.addEventListener('submit', async (evento) => {
    evento.preventDefault()
    const formulario = evento.currentTarget
    const errores = erroresNativos(formulario)
    if (errores.email && formulario.email.validity.typeMismatch) errores.email = 'Escribí un correo válido.'
    if (errores.clave && formulario.clave.validity.tooShort) errores.clave = 'La contraseña tiene al menos 6 caracteres.'
    if (!mostrarErrores(formulario, errores)) return
    const boton = document.getElementById('boton-ingresar')
    boton.disabled = true
    elementos.estadoIngreso.textContent = 'Ingresando…'
    try {
        await iniciarSesion(formulario.email.value.trim(), formulario.clave.value)
        formulario.reset()
        elementos.estadoIngreso.textContent = ''
        await entrarAlPanel()
    } catch (e) {
        elementos.estadoIngreso.textContent = e.message
    } finally {
        boton.disabled = false
    }
})

elementos.salir.addEventListener('click', async () => {
    await cerrarSesion()
    contexto.rol = null
    history.replaceState(null, '', location.pathname)
    mostrarIngreso('Cerraste la sesión.')
})

window.addEventListener('hashchange', mostrarSeccionActual)
window.addEventListener('panel:sesion-vencida', () => {
    contexto.rol = null
    mostrarIngreso('Tu sesión terminó. Volvé a ingresar.')
})
window.addEventListener('panel:recargar', mostrarSeccionActual)

if (usuarioActual()) entrarAlPanel()
else mostrarIngreso()
