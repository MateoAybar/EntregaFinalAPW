import { api, rpc } from '../api.js'
import { h, vaciar, precio, fechaHora, tabla, aviso, error, confirmar, formularioDialogo, insignia, capitalizar } from '../ui.js'
import { insigniaEstado } from './resumen.js'
import { NOMBRES_METODO } from './ventas.js'

function camposTarifa(tarifa) {
    return [
        { nombre: 'nombre', etiqueta: 'Nombre', requerido: true, valor: tarifa?.nombre || '' },
        { nombre: 'costo', etiqueta: 'Costo', tipo: 'number', min: 0, paso: 1, requerido: true, valor: tarifa?.costo ?? 0 },
        { nombre: 'dias', etiqueta: 'Demora', valor: tarifa?.dias || '', ayuda: 'Por ejemplo: 24 a 48 h.' },
        { nombre: 'orden', etiqueta: 'Orden en la lista', tipo: 'number', min: 0, paso: 1, valor: tarifa?.orden ?? 0 },
        { nombre: 'descripcion', etiqueta: 'Descripción', tipo: 'textarea', ancho: 'completo', valor: tarifa?.descripcion || '' },
        { nombre: 'activa', etiqueta: 'Disponible', tipo: 'checkbox', valor: tarifa ? tarifa.activa : true, ancho: 'completo' }
    ]
}

function editarTarifa(tarifa, alTerminar) {
    formularioDialogo({
        titulo: tarifa ? `Editar tarifa: ${tarifa.nombre}` : 'Nueva tarifa de envío',
        campos: camposTarifa(tarifa),
        guardar: async (valores) => {
            const cuerpo = { ...valores, descripcion: valores.descripcion || null, dias: valores.dias || null, orden: valores.orden ?? 0 }
            if (tarifa) await api(`tarifas_envio?id=eq.${tarifa.id}`, { metodo: 'PATCH', cuerpo, prefer: 'return=minimal' })
            else await api('tarifas_envio', { metodo: 'POST', cuerpo, prefer: 'return=minimal' })
            aviso('Tarifa guardada.')
            await alTerminar()
        }
    })
}

export default {
    id: 'envios',
    titulo: 'Envíos',
    icono: '➜',
    async render(contenedor, contexto) {
        const zonaPedidos = h('div', {})
        const zonaTarifas = h('div', {})

        async function cargarPedidos() {
            const pedidos = await api('ventas?select=id,fecha,cliente_nombre,cliente_telefono,direccion,localidad,codigo_postal,envio_metodo,envio_tracking,estado,total&estado=in.(pendiente,confirmada,pagada,enviada)&order=fecha.asc')
            const despachar = pedidos.filter((pedido) => pedido.envio_metodo !== 'retiro')
            const retirar = pedidos.filter((pedido) => pedido.envio_metodo === 'retiro')

            const columnasComunes = [
                { titulo: 'N.º', valor: (pedido) => `#${pedido.id}` },
                { titulo: 'Fecha', valor: (pedido) => fechaHora(pedido.fecha) },
                { titulo: 'Cliente', valor: (pedido) => h('div', {}, pedido.cliente_nombre, pedido.cliente_telefono ? h('span', { class: 'texto-suave' }, ` · ${pedido.cliente_telefono}`) : null) },
                { titulo: 'Estado', valor: (pedido) => insigniaEstado(pedido.estado) }
            ]

            const accion = (pedido, nuevo, texto) => h('button', {
                type: 'button',
                class: 'boton-texto',
                onclick: async () => {
                    try {
                        const campoTracking = document.getElementById(`tracking-${pedido.id}`)
                        await rpc('cambiar_estado_venta', { p_id: pedido.id, p_estado: nuevo, p_tracking: campoTracking?.value.trim() || null })
                        aviso(`Venta #${pedido.id}: ${capitalizar(nuevo)}.`)
                        await cargarPedidos()
                    } catch (e) {
                        error(e)
                    }
                }
            }, texto)

            vaciar(zonaPedidos,
                h('h2', { id: 'titulo-despachar' }, `Para despachar (${despachar.length})`),
                tabla({
                    titulo: 'Pedidos para despachar',
                    vacio: 'No hay envíos pendientes.',
                    filas: despachar,
                    columnas: [
                        ...columnasComunes,
                        { titulo: 'Destino', valor: (pedido) => [pedido.direccion, pedido.localidad, pedido.codigo_postal].filter(Boolean).join(', ') || 'Sin dirección cargada' },
                        { titulo: 'Forma', valor: (pedido) => NOMBRES_METODO[pedido.envio_metodo] },
                        {
                            titulo: 'Seguimiento',
                            valor: (pedido) => h('div', {},
                                h('label', { for: `tracking-${pedido.id}`, class: 'visualmente-oculto' }, `Código de seguimiento de la venta #${pedido.id}`),
                                h('input', { id: `tracking-${pedido.id}`, type: 'text', class: 'entrada-chica', value: pedido.envio_tracking || '', placeholder: 'Código' }))
                        },
                        {
                            titulo: 'Acciones',
                            valor: (pedido) => h('div', { class: 'acciones-fila' },
                                pedido.estado !== 'enviada' ? accion(pedido, 'enviada', 'Marcar enviada') : accion(pedido, 'enviada', 'Guardar código'),
                                accion(pedido, 'entregada', 'Marcar entregada'))
                        }
                    ]
                }),
                h('h2', { id: 'titulo-retirar' }, `Para retirar en el local (${retirar.length})`),
                tabla({
                    titulo: 'Pedidos para retirar',
                    vacio: 'No hay pedidos esperando retiro.',
                    filas: retirar,
                    columnas: [
                        ...columnasComunes,
                        { titulo: 'Total', clase: 'numero', valor: (pedido) => precio(pedido.total) },
                        { titulo: 'Acciones', valor: (pedido) => accion(pedido, 'entregada', 'Marcar retirado') }
                    ]
                }))
        }

        async function cargarTarifas() {
            const tarifas = await api('tarifas_envio?select=*&order=orden.asc,id.asc')
            const columnas = [
                { titulo: 'Tarifa', valor: (tarifa) => h('div', {}, h('strong', {}, tarifa.nombre), tarifa.descripcion ? h('span', { class: 'texto-suave' }, ` · ${tarifa.descripcion}`) : null) },
                { titulo: 'Costo', clase: 'numero', valor: (tarifa) => precio(tarifa.costo) },
                { titulo: 'Demora', valor: (tarifa) => tarifa.dias || '—' },
                { titulo: 'Estado', valor: (tarifa) => insignia(tarifa.activa ? 'Disponible' : 'Pausada', tarifa.activa ? 'ok' : 'neutra') }
            ]
            if (contexto.esAdmin) {
                columnas.push({
                    titulo: 'Acciones',
                    valor: (tarifa) => h('div', { class: 'acciones-fila' },
                        h('button', { type: 'button', class: 'boton-texto', onclick: () => editarTarifa(tarifa, cargarTarifas) }, 'Editar'),
                        h('button', {
                            type: 'button',
                            class: 'boton-texto boton-texto--peligro',
                            onclick: async () => {
                                if (!await confirmar(`¿Borrar la tarifa "${tarifa.nombre}"?`, { textoAceptar: 'Borrar', peligro: true })) return
                                try {
                                    await api(`tarifas_envio?id=eq.${tarifa.id}`, { metodo: 'DELETE', prefer: 'return=minimal' })
                                    aviso('Tarifa borrada.')
                                    await cargarTarifas()
                                } catch (e) {
                                    error(e)
                                }
                            }
                        }, 'Borrar'))
                })
            }
            vaciar(zonaTarifas, tabla({ titulo: 'Tarifas de envío', filas: tarifas, columnas, vacio: 'No hay tarifas cargadas.' }))
        }

        vaciar(contenedor,
            h('div', { class: 'seccion-panel__cabecera' },
                h('h1', { id: 'titulo-envios', class: 'seccion-panel__titulo' }, 'Envíos'),
                h('p', { class: 'seccion-panel__bajada' }, 'Pedidos confirmados que faltan entregar y las tarifas que se usan al cargar una venta.')),
            h('section', { class: 'bloque-panel', 'aria-labelledby': 'titulo-despachar' }, zonaPedidos),
            h('section', { class: 'bloque-panel', 'aria-labelledby': 'titulo-tarifas' },
                h('div', { class: 'bloque-panel__cabecera' },
                    h('h2', { id: 'titulo-tarifas' }, 'Tarifas de envío'),
                    contexto.esAdmin ? h('button', { type: 'button', class: 'boton boton--secundario', onclick: () => editarTarifa(null, cargarTarifas) }, 'Nueva tarifa') : null),
                h('p', { class: 'bloque-panel__nota' }, 'La tienda web todavía muestra un costo de envío fijo de referencia ($ 3.500); estas tarifas se usan al registrar ventas en el panel.'),
                zonaTarifas))
        await Promise.all([cargarPedidos(), cargarTarifas()])
    }
}
