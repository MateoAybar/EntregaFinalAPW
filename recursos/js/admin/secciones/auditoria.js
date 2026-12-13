import { api } from '../api.js'
import { h, vaciar, fechaHora, tabla, error, insignia } from '../ui.js'
import { diferencias } from '../calculos.js'

const estado = { tabla: '', operacion: '', pagina: 0 }
const POR_PAGINA = 30

const TABLAS = {
    productos: 'Productos',
    producto_costos: 'Costos',
    variantes: 'Variantes',
    ventas: 'Ventas',
    compras: 'Compras',
    gastos: 'Gastos',
    tarifas_envio: 'Tarifas de envío',
    promociones: 'Promociones',
    perfiles: 'Usuarios',
    deudas_planilla: 'Planilla de deudas'
}

const OPERACIONES = {
    INSERT: ['Alta', 'ok'],
    UPDATE: ['Cambio', 'info'],
    DELETE: ['Baja', 'peligro']
}

function mostrarValor(valor) {
    if (valor === null || valor === undefined || valor === '') return 'vacío'
    if (typeof valor === 'object') return JSON.stringify(valor)
    return String(valor)
}

function nombreRegistro(fila) {
    const datos = fila.despues || fila.antes || {}
    return datos.nombre || datos.cliente_nombre || datos.concepto || datos.proveedor || datos.detalle
        || (datos.talle ? `${datos.talle} · ${datos.color}` : null)
        || `#${fila.registro_id}`
}

function detalle(fila) {
    if (fila.operacion !== 'UPDATE') return nombreRegistro(fila)
    const cambios = diferencias(fila.antes, fila.despues)
    if (!cambios.length) return `${nombreRegistro(fila)}: sin cambios visibles`
    return h('div', {},
        h('strong', {}, nombreRegistro(fila)),
        h('ul', { class: 'cambios-panel' }, cambios.slice(0, 6).map((cambio) => h('li', {},
            h('span', { class: 'cambios-panel__campo' }, cambio.campo), ': ',
            h('del', {}, mostrarValor(cambio.antes)), ' → ',
            h('ins', {}, mostrarValor(cambio.despues))))))
}

export default {
    id: 'auditoria',
    titulo: 'Auditoría',
    icono: '◎',
    soloAdmin: true,
    async render(contenedor) {
        const zonaTabla = h('div', {})

        async function cargar() {
            const filtros = [
                estado.tabla ? `&tabla=eq.${estado.tabla}` : '',
                estado.operacion ? `&operacion=eq.${estado.operacion}` : ''
            ].join('')
            const filas = await api(`auditoria?select=*&order=created_at.desc,id.desc&limit=${POR_PAGINA + 1}&offset=${estado.pagina * POR_PAGINA}${filtros}`)
            const hayMas = filas.length > POR_PAGINA
            vaciar(zonaTabla,
                tabla({
                    titulo: 'Registro de cambios',
                    vacio: 'Todavía no hay cambios registrados con esos filtros. Desde ahora queda anotado cada alta, cambio y baja.',
                    filas: filas.slice(0, POR_PAGINA),
                    columnas: [
                        { titulo: 'Fecha', valor: (fila) => fechaHora(fila.created_at) },
                        { titulo: 'Quién', valor: (fila) => fila.usuario_email || 'Sistema' },
                        { titulo: 'Dónde', valor: (fila) => TABLAS[fila.tabla] || fila.tabla },
                        { titulo: 'Qué', valor: (fila) => insignia(...(OPERACIONES[fila.operacion] || [fila.operacion, 'neutra'])) },
                        { titulo: 'Detalle', valor: detalle }
                    ]
                }),
                h('div', { class: 'paginacion-panel' },
                    h('button', { type: 'button', class: 'boton boton--secundario', disabled: estado.pagina === 0, onclick: () => { estado.pagina -= 1; cargar().catch(error) } }, 'Más nuevos'),
                    h('span', {}, `Página ${estado.pagina + 1}`),
                    h('button', { type: 'button', class: 'boton boton--secundario', disabled: !hayMas, onclick: () => { estado.pagina += 1; cargar().catch(error) } }, 'Más viejos')))
        }

        const selectTabla = h('select', { id: 'filtro-auditoria-tabla' },
            h('option', { value: '' }, 'Todo'),
            Object.entries(TABLAS).map(([valor, texto]) => h('option', { value: valor, selected: estado.tabla === valor }, texto)))
        selectTabla.addEventListener('change', () => { estado.tabla = selectTabla.value; estado.pagina = 0; cargar().catch(error) })
        const selectOperacion = h('select', { id: 'filtro-auditoria-operacion' },
            h('option', { value: '' }, 'Todas'),
            Object.entries(OPERACIONES).map(([valor, [texto]]) => h('option', { value: valor, selected: estado.operacion === valor }, texto)))
        selectOperacion.addEventListener('change', () => { estado.operacion = selectOperacion.value; estado.pagina = 0; cargar().catch(error) })

        vaciar(contenedor,
            h('div', { class: 'seccion-panel__cabecera' },
                h('h1', { id: 'titulo-auditoria', class: 'seccion-panel__titulo' }, 'Auditoría'),
                h('p', { class: 'seccion-panel__bajada' }, 'Quién cambió qué y cuándo. Los movimientos de stock tienen su propio historial en la sección Stock.')),
            h('div', { class: 'filtros-panel' },
                h('div', { class: 'campo-panel' }, h('label', { for: 'filtro-auditoria-tabla' }, 'Sección'), selectTabla),
                h('div', { class: 'campo-panel' }, h('label', { for: 'filtro-auditoria-operacion' }, 'Tipo de cambio'), selectOperacion)),
            zonaTabla)
        await cargar()
    }
}
