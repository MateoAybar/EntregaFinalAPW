import { rpc, registrarUsuario, usuarioActual } from '../api.js'
import { h, vaciar, fechaHora, tabla, aviso, error, confirmar, formularioDialogo, insignia } from '../ui.js'

const ROLES = {
    admin: 'Administrador',
    vendedor: 'Vendedor',
    pendiente: 'Sin acceso'
}

const PERMISOS = [
    ['Administrador', 'Todo: productos, precios, costos, stock, ventas, compras, finanzas, promociones, usuarios y auditoría.'],
    ['Vendedor', 'Registrar y seguir ventas y envíos, y consultar productos y stock. No ve costos ni finanzas.'],
    ['Sin acceso', 'Puede ingresar pero no ve nada. Es el estado de toda cuenta nueva.']
]

function crearUsuario(alTerminar) {
    formularioDialogo({
        titulo: 'Crear un usuario',
        textoGuardar: 'Crear usuario',
        campos: [
            { nombre: 'nombre', etiqueta: 'Nombre', requerido: true },
            { nombre: 'email', etiqueta: 'Correo', tipo: 'email', requerido: true },
            { nombre: 'clave', etiqueta: 'Contraseña inicial', tipo: 'password', requerido: true, ayuda: 'Al menos 8 caracteres. Pasásela a la persona por un medio seguro.' }
        ],
        validar: (valores) => (valores.clave.length < 8 ? { clave: 'Usá al menos 8 caracteres.' } : {}),
        guardar: async (valores) => {
            const resultado = await registrarUsuario(valores.email, valores.clave, valores.nombre)
            aviso(resultado.confirmacionPendiente
                ? 'Usuario creado. Tiene que confirmar el correo; después asignale un rol acá.'
                : 'Usuario creado sin acceso. Asignale un rol en la lista.')
            await alTerminar()
        }
    })
}

export default {
    id: 'usuarios',
    titulo: 'Usuarios',
    icono: '☺',
    soloAdmin: true,
    async render(contenedor) {
        const zonaTabla = h('div', {})
        const yo = usuarioActual()

        async function cargar() {
            const usuarios = await rpc('listar_usuarios')
            vaciar(zonaTabla, tabla({
                titulo: 'Usuarios del panel',
                filas: usuarios,
                columnas: [
                    { titulo: 'Usuario', valor: (usuario) => h('div', {}, h('strong', {}, usuario.nombre || '—'), h('span', { class: 'texto-suave' }, ` · ${usuario.email}`), usuario.id === yo.id ? insignia('Vos', 'info') : null) },
                    {
                        titulo: 'Rol',
                        valor: (usuario) => {
                            const id = `rol-${usuario.id}`
                            const select = h('select', { id, disabled: usuario.id === yo.id },
                                Object.entries(ROLES).map(([valor, texto]) => h('option', { value: valor, selected: usuario.rol === valor }, texto)))
                            select.addEventListener('change', async () => {
                                const nuevo = select.value
                                if (nuevo === 'admin' && !await confirmar(`¿Darle acceso de administrador a ${usuario.email}? Va a poder ver costos, finanzas y cambiar roles.`, { textoAceptar: 'Dar acceso' })) {
                                    select.value = usuario.rol
                                    return
                                }
                                try {
                                    await rpc('cambiar_rol', { p_id: usuario.id, p_rol: nuevo })
                                    aviso(`${usuario.email} ahora es ${ROLES[nuevo].toLowerCase()}.`)
                                    await cargar()
                                } catch (e) {
                                    select.value = usuario.rol
                                    error(e)
                                }
                            })
                            return h('div', {}, h('label', { for: id, class: 'visualmente-oculto' }, `Rol de ${usuario.email}`), select)
                        }
                    },
                    { titulo: 'Alta', valor: (usuario) => fechaHora(usuario.creado) },
                    { titulo: 'Último ingreso', valor: (usuario) => fechaHora(usuario.ultimo_ingreso) }
                ]
            }))
        }

        vaciar(contenedor,
            h('div', { class: 'seccion-panel__cabecera' },
                h('h1', { id: 'titulo-usuarios', class: 'seccion-panel__titulo' }, 'Usuarios'),
                h('button', { type: 'button', class: 'boton boton--primario', onclick: () => crearUsuario(cargar) }, 'Crear usuario')),
            h('p', { class: 'seccion-panel__bajada' }, 'Toda cuenta nueva empieza sin acceso. No podés cambiar tu propio rol, para no quedarte afuera del panel.'),
            zonaTabla,
            h('section', { class: 'bloque-panel', 'aria-labelledby': 'titulo-permisos' },
                h('h2', { id: 'titulo-permisos' }, 'Qué puede hacer cada rol'),
                h('dl', { class: 'detalle-panel' }, PERMISOS.map(([rol, texto]) => h('div', {}, h('dt', {}, rol), h('dd', {}, texto))))))
        await cargar()
    }
}
