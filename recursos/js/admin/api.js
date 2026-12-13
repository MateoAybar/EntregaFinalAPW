// conexión del panel con Supabase: inicio de sesión, API REST, funciones (RPC) y fotos.
// la sesión se guarda en sessionStorage: se cierra sola al cerrar la pestaña.
import { SUPABASE_URL, SUPABASE_KEY } from '../config.js'

const CLAVE_SESION = 'urbanPanelSesion'
const BUCKET_FOTOS = 'productos'

class ErrorSesion extends Error {
    constructor(mensaje = 'Tu sesión terminó. Volvé a ingresar.') {
        super(mensaje)
        this.name = 'ErrorSesion'
    }
}

let sesion = leerSesion()

function leerSesion() {
    try {
        return JSON.parse(sessionStorage.getItem(CLAVE_SESION))
    } catch {
        return null
    }
}

function guardarSesion(nueva) {
    sesion = nueva
    try {
        if (nueva) sessionStorage.setItem(CLAVE_SESION, JSON.stringify(nueva))
        else sessionStorage.removeItem(CLAVE_SESION)
    } catch {
        // sin almacenamiento la sesión dura lo que dure la página.
    }
}

function traducirError(datos, estado) {
    const codigo = datos?.error_code || datos?.code || datos?.error
    const mensaje = datos?.msg || datos?.message || datos?.error_description || ''
    if (codigo === 'invalid_credentials' || /invalid login/i.test(mensaje)) return 'El correo o la contraseña no son correctos.'
    if (codigo === 'email_not_confirmed') return 'Todavía no confirmaste tu correo.'
    if (codigo === 'signup_disabled') return 'El registro de usuarios nuevos está desactivado en Supabase.'
    if (codigo === 'user_already_exists' || /already registered/i.test(mensaje)) return 'Ya existe un usuario con ese correo.'
    if (codigo === 'weak_password' || /password should/i.test(mensaje)) return 'La contraseña es muy débil: usá al menos 8 caracteres.'
    if (codigo === '42501' || estado === 403) return 'No tenés permiso para hacer esto.'
    if (codigo === '23505') return 'Ya existe un registro igual (por ejemplo, la misma variante de talle y color).'
    if (codigo === '23503') return 'No se puede borrar: hay otros datos que dependen de este registro.'
    if (codigo === '23514') return 'Algún valor no es válido (por ejemplo, un número negativo).'
    if (codigo === 'PGRST116') return 'No se encontró el registro.'
    return mensaje || `Error ${estado || 'de conexión'}.`
}

async function pedirToken(tipo, cuerpo) {
    let respuesta
    try {
        respuesta = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=${tipo}`, {
            method: 'POST',
            headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
            body: JSON.stringify(cuerpo)
        })
    } catch {
        throw new Error('No hay conexión con el servidor. Revisá internet y probá de nuevo.')
    }
    const datos = await respuesta.json().catch(() => ({}))
    if (!respuesta.ok) {
        if (tipo === 'refresh_token') throw new ErrorSesion()
        throw new Error(traducirError(datos, respuesta.status))
    }
    guardarSesion({
        token: datos.access_token,
        refresco: datos.refresh_token,
        vence: Date.now() + (datos.expires_in || 3600) * 1000,
        usuario: { id: datos.user.id, email: datos.user.email }
    })
    return sesion
}

function iniciarSesion(email, clave) {
    return pedirToken('password', { email, password: clave })
}

async function cerrarSesion() {
    const actual = sesion
    guardarSesion(null)
    if (!actual) return
    try {
        await fetch(`${SUPABASE_URL}/auth/v1/logout`, {
            method: 'POST',
            headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${actual.token}` }
        })
    } catch {
        // si no hay red, la sesión igual queda cerrada en este navegador.
    }
}

function usuarioActual() {
    return sesion?.usuario || null
}

async function tokenVigente() {
    if (!sesion) throw new ErrorSesion('Ingresá para usar el panel.')
    if (Date.now() > sesion.vence - 60000) {
        try {
            await pedirToken('refresh_token', { refresh_token: sesion.refresco })
        } catch (error) {
            guardarSesion(null)
            throw error
        }
    }
    return sesion.token
}

// llamada a la API REST. ruta: 'productos?select=*'. Devuelve el JSON o null.
async function api(ruta, { metodo = 'GET', cuerpo, prefer, rango } = {}) {
    const token = await tokenVigente()
    const headers = {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
    }
    if (prefer) headers.Prefer = prefer
    if (rango) headers.Range = rango
    let respuesta
    try {
        respuesta = await fetch(`${SUPABASE_URL}/rest/v1/${ruta}`, {
            method: metodo,
            headers,
            body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
            signal: AbortSignal.timeout(20000)
        })
    } catch {
        throw new Error('No hay conexión con el servidor. Si la base estaba en pausa, esperá unos segundos y probá de nuevo.')
    }
    if (respuesta.status === 401) {
        guardarSesion(null)
        throw new ErrorSesion()
    }
    const texto = await respuesta.text()
    const datos = texto ? JSON.parse(texto) : null
    if (!respuesta.ok) throw new Error(traducirError(datos, respuesta.status))
    return datos
}

function rpc(nombre, argumentos = {}) {
    return api(`rpc/${nombre}`, { metodo: 'POST', cuerpo: argumentos })
}

// crea un usuario nuevo. Queda como "pendiente" hasta que un administrador le dé un rol.
async function registrarUsuario(email, clave, nombre) {
    const respuesta = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
        method: 'POST',
        headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: clave, data: { nombre } })
    })
    const datos = await respuesta.json().catch(() => ({}))
    if (!respuesta.ok) throw new Error(traducirError(datos, respuesta.status))
    return { confirmacionPendiente: !datos.access_token }
}

function nombreArchivoSeguro(nombre) {
    const extension = (nombre.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
    const base = nombre.replace(/\.[^.]+$/, '').normalize('NFD').replace(/[̀-ͯ]/g, '')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'foto'
    return `${base}-${Date.now()}.${extension}`
}

// sube una foto al almacenamiento público y devuelve su dirección.
async function subirFoto(archivo, carpeta) {
    const tiposValidos = ['image/jpeg', 'image/png', 'image/webp']
    if (!tiposValidos.includes(archivo.type)) throw new Error('La foto tiene que ser JPG, PNG o WebP.')
    if (archivo.size > 5 * 1024 * 1024) throw new Error('La foto pesa más de 5 MB.')
    const token = await tokenVigente()
    const ruta = `${carpeta}/${nombreArchivoSeguro(archivo.name)}`
    const respuesta = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET_FOTOS}/${ruta}`, {
        method: 'POST',
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, 'Content-Type': archivo.type, 'x-upsert': 'true' },
        body: archivo
    })
    if (!respuesta.ok) {
        const datos = await respuesta.json().catch(() => ({}))
        throw new Error(traducirError(datos, respuesta.status))
    }
    return `${SUPABASE_URL}/storage/v1/object/public/${BUCKET_FOTOS}/${ruta}`
}

export { ErrorSesion, iniciarSesion, cerrarSesion, usuarioActual, api, rpc, registrarUsuario, subirFoto, nombreArchivoSeguro, traducirError }
