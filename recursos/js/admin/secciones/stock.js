import { api, rpc } from '../api.js'
import { h, vaciar, tabla, aviso, error, formularioDialogo, fechaHora, insignia, capitalizar } from '../ui.js'
import { cargarCatalogo, categoriasDe, nombreProducto, textoVariante } from '../datos.js'
import { formatearNombre } from '../../productos.js'

const estado = { texto: '', categoria: '', filtro: 'todas', tipoMovimiento: '', pagina: 0 }
const POR_PAGINA = 40

const TIPOS = {
    entrada: 'Entrada',
    compra: 'Compra',
    venta: 'Venta',
    ajuste: 'Ajuste',
    devolucion: 'Devolución',
    cancelacion: 'Cancelación'
}

// ajuste manual de stock de una variante (solo administradores).
function abrirAjuste(variante, producto, alTerminar) {
    formularioDialogo({
        titulo: `Ajustar stock: ${nombreProducto(producto)} (${textoVariante(variante)})`,
        textoGuardar: 'Guardar movimiento',
        campos: [
            {
                nombre: 'tipo',
                etiqueta: 'Motivo del movimiento',
                tipo: 'select',
                valor: 'entrada',
                opciones: [['entrada', 'Entrada de mercadería'], ['devolucion', 'Devolución de un cliente'], ['ajuste', 'Ajuste por conteo o falla']]
            },
            { nombre: 'sentido', etiqueta: 'Operación', tipo: 'select', valor: 'sumar', opciones: [['sumar', 'Sumar unidades'], ['restar', 'Restar unidades']] },
            { nombre: 'cantidad', etiqueta: 'Cantidad', tipo: 'number', min: 1, paso: 1, requerido: true, ayuda: `Stock actual: ${variante.stock}.` },
            { nombre: 'motivo', etiqueta: 'Detalle', ancho: 'completo', ayuda: 'Opcional. Por ejemplo: "conteo del sábado" o "prenda fallada".' }
        ],
        validar: (valores) => {
            const errores = {}
            if (valores.sentido === 'restar' && valores.tipo !== 'ajuste') errores.sentido = 'Las entradas y devoluciones suman. Para restar elegí "Ajuste".'
            if (valores.sentido === 'restar' && valores.cantidad > variante.stock) errores.cantidad = `No podés restar más de ${variante.stock}.`
            return errores
        },
        guardar: async (valores) => {
            const cantidad = valores.sentido === 'restar' ? -valores.cantidad : valores.cantidad
            const nuevo = await rpc('registrar_movimiento', { p_variante: variante.id, p_tipo: valores.tipo, p_cantidad: cantidad, p_motivo: valores.motivo || null })
            aviso(`Stock actualizado: quedan ${nuevo}.`)
            await alTerminar()
        }
    })
}

function filtrarVariantes(productos) {
    const texto = estado.texto.toLowerCase()
    return productos
        .filter((producto) => !estado.categoria || producto.categoria === estado.categoria)
        .filter((producto) => !texto || producto.nombre.toLowerCase().includes(texto))
        .flatMap((producto) => producto.variantes.map((variante) => ({ variante, producto })))
        .filter(({ variante }) => {
            if (estado.filtro === 'sin') return variante.stock === 0
            if (estado.filtro === 'bajo') return variante.stock > 0 && variante.stock <= 2
            if (estado.filtro === 'con') return variante.stock > 0
            return true
        })
}

export default {
    id: 'stock',
    titulo: 'Stock',
    icono: '▦',
    async render(contenedor, contexto) {
        let productos = await cargarCatalogo(true)
        const zonaVariantes = h('div', {})
        const zonaMovimientos = h('div', {})
        const contador = h('p', { class: 'seccion-panel__contador', role: 'status' })

        const recargar = async () => {
            productos = await cargarCatalogo(true)
            dibujarVariantes()
            estado.pagina = 0
            await dibujarMovimientos()
        }

        function dibujarVariantes() {
            const filas = filtrarVariantes(productos)
            const unidades = filas.reduce((total, fila) => total + fila.variante.stock, 0)
            contador.textContent = `${filas.length} variantes · ${unidades} unidades`
            const columnas = [
                { titulo: 'Producto', valor: ({ producto }) => h('div', {}, nombreProducto(producto), producto.activo ? null : h('span', { class: 'texto-suave' }, ' (oculto)')) },
                { titulo: 'Categoría', valor: ({ producto }) => producto.categoria },
                { titulo: 'Talle', valor: ({ variante }) => variante.talle },
                { titulo: 'Color', valor: ({ variante }) => formatearNombre(variante.color) },
                {
                    titulo: 'Stock',
                    clase: 'numero',
                    valor: ({ variante }) => (variante.stock === 0
                        ? insignia('0 · sin stock', 'peligro')
                        : variante.stock <= 2 ? insignia(`${variante.stock} · bajo`, 'alerta') : String(variante.stock))
                }
            ]
            if (contexto.esAdmin) {
                columnas.push({ titulo: 'Acciones', valor: ({ variante, producto }) => h('button', { type: 'button', class: 'boton-texto', onclick: () => abrirAjuste(variante, producto, recargar) }, 'Ajustar') })
            }
            vaciar(zonaVariantes, tabla({ titulo: 'Stock por variante', filas: filas.slice(0, 400), columnas, vacio: 'Ninguna variante coincide con los filtros.' }))
        }

        async function dibujarMovimientos() {
            const filtroTipo = estado.tipoMovimiento ? `&tipo=eq.${estado.tipoMovimiento}` : ''
            const movimientos = await api(`movimientos_stock?select=id,tipo,cantidad,stock_resultante,motivo,created_at,variantes(talle,color,productos(nombre))&order=created_at.desc,id.desc&limit=${POR_PAGINA + 1}&offset=${estado.pagina * POR_PAGINA}${filtroTipo}`)
            const hayMas = movimientos.length > POR_PAGINA
            vaciar(zonaMovimientos,
                tabla({
                    titulo: 'Movimientos de stock',
                    vacio: 'No hay movimientos con ese filtro.',
                    filas: movimientos.slice(0, POR_PAGINA),
                    columnas: [
                        { titulo: 'Fecha', valor: (mov) => fechaHora(mov.created_at) },
                        { titulo: 'Producto', valor: (mov) => (mov.variantes ? `${nombreProducto(mov.variantes.productos || { nombre: '' })} (${textoVariante(mov.variantes)})` : 'Variante borrada') },
                        { titulo: 'Tipo', valor: (mov) => insignia(TIPOS[mov.tipo] || capitalizar(mov.tipo), mov.cantidad > 0 ? 'ok' : 'neutra') },
                        { titulo: 'Cantidad', clase: 'numero', valor: (mov) => (mov.cantidad > 0 ? `+${mov.cantidad}` : String(mov.cantidad)) },
                        { titulo: 'Quedó', clase: 'numero', valor: (mov) => String(mov.stock_resultante) },
                        { titulo: 'Detalle', valor: (mov) => mov.motivo || '—' }
                    ]
                }),
                h('div', { class: 'paginacion-panel' },
                    h('button', { type: 'button', class: 'boton boton--secundario', disabled: estado.pagina === 0, onclick: () => { estado.pagina -= 1; dibujarMovimientos().catch(error) } }, 'Más nuevos'),
                    h('span', {}, `Página ${estado.pagina + 1}`),
                    h('button', { type: 'button', class: 'boton boton--secundario', disabled: !hayMas, onclick: () => { estado.pagina += 1; dibujarMovimientos().catch(error) } }, 'Más viejos')))
        }

        const buscador = h('input', { type: 'search', id: 'filtro-stock-texto', value: estado.texto, placeholder: 'Nombre del producto' })
        buscador.addEventListener('input', () => { estado.texto = buscador.value.trim(); dibujarVariantes() })
        const selectorCategoria = h('select', { id: 'filtro-stock-categoria' },
            h('option', { value: '' }, 'Todas'),
            categoriasDe(productos).map((categoria) => h('option', { value: categoria, selected: estado.categoria === categoria }, categoria)))
        selectorCategoria.addEventListener('change', () => { estado.categoria = selectorCategoria.value; dibujarVariantes() })
        const selectorFiltro = h('select', { id: 'filtro-stock-nivel' },
            [['todas', 'Todas'], ['con', 'Con stock'], ['bajo', 'Stock bajo (1 o 2)'], ['sin', 'Sin stock']].map(([valor, texto]) => h('option', { value: valor, selected: estado.filtro === valor }, texto)))
        selectorFiltro.addEventListener('change', () => { estado.filtro = selectorFiltro.value; dibujarVariantes() })
        const selectorTipo = h('select', { id: 'filtro-movimientos-tipo' },
            h('option', { value: '' }, 'Todos'),
            Object.entries(TIPOS).map(([valor, texto]) => h('option', { value: valor, selected: estado.tipoMovimiento === valor }, texto)))
        selectorTipo.addEventListener('change', () => { estado.tipoMovimiento = selectorTipo.value; estado.pagina = 0; dibujarMovimientos().catch(error) })

        vaciar(contenedor,
            h('div', { class: 'seccion-panel__cabecera' },
                h('h1', { id: 'titulo-stock', class: 'seccion-panel__titulo' }, 'Stock'),
                h('p', { class: 'seccion-panel__bajada' }, contexto.esAdmin
                    ? 'Las ventas y compras mueven el stock solas. Usá "Ajustar" para entradas sueltas, devoluciones o correcciones de conteo.'
                    : 'Consulta del stock por talle y color.')),
            h('div', { class: 'filtros-panel', role: 'search' },
                h('div', { class: 'campo-panel' }, h('label', { for: 'filtro-stock-texto' }, 'Buscar'), buscador),
                h('div', { class: 'campo-panel' }, h('label', { for: 'filtro-stock-categoria' }, 'Categoría'), selectorCategoria),
                h('div', { class: 'campo-panel' }, h('label', { for: 'filtro-stock-nivel' }, 'Nivel de stock'), selectorFiltro)),
            contador,
            zonaVariantes,
            h('section', { class: 'bloque-panel', 'aria-labelledby': 'titulo-movimientos' },
                h('div', { class: 'bloque-panel__cabecera' },
                    h('h2', { id: 'titulo-movimientos' }, 'Historial de movimientos'),
                    h('div', { class: 'campo-panel campo-panel--en-linea' }, h('label', { for: 'filtro-movimientos-tipo' }, 'Tipo'), selectorTipo)),
                zonaMovimientos))
        dibujarVariantes()
        await dibujarMovimientos()
    }
}

export { abrirAjuste }
