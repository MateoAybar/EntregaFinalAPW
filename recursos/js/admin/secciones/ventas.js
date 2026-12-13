import { api, rpc } from '../api.js'
import { h, vaciar, precio, fechaHora, tabla, aviso, error, confirmar, abrirDialogo, campo, leerFormulario, mostrarErrores, erroresNativos, capitalizar, descargar } from '../ui.js'
import { cargarCatalogo, invalidarCatalogo, nombreProducto, textoVariante, selectorVariante, resumenLineas } from '../datos.js'
import { ESTADOS_VENTA, MEDIOS_PAGO, CANALES, METODOS_ENVIO, precioPorMedio, totalesVenta, validarVenta, agregarItem, rangoMes, mesActual, aCSV, telefonoParaWhatsapp } from '../calculos.js'
import { insigniaEstado } from './resumen.js'

const estado = { mes: mesActual(), estado: '', texto: '' }

const NOMBRES_CANAL = { whatsapp: 'WhatsApp', instagram: 'Instagram', local: 'En el local', web: 'Web', otro: 'Otro' }
const NOMBRES_METODO = { retiro: 'Retiro en el local', moto: 'Moto', correo: 'Correo', otro: 'Otro' }

function metodoDesdeTarifa(nombre) {
    const texto = (nombre || '').toLowerCase()
    if (texto.includes('retiro')) return 'retiro'
    if (texto.includes('moto')) return 'moto'
    if (texto.includes('correo')) return 'correo'
    return 'otro'
}

async function abrirNuevaVenta(alTerminar) {
    const [productos, tarifas, promos] = await Promise.all([
        cargarCatalogo(true),
        api('tarifas_envio?select=id,nombre,costo&activa=eq.true&order=orden.asc'),
        api('promociones?select=tipo,activa,desde,hasta&tipo=eq.carteras&activa=eq.true&limit=1')
    ])
    const promoCarteras = promos[0] ? { activa: true, hasta: promos[0].hasta } : null
    let items = []
    const { cuerpo, cerrar } = abrirDialogo({ titulo: 'Nueva venta', ancho: 'ancho' })

    const camposCliente = [
        { nombre: 'cliente_nombre', etiqueta: 'Cliente', requerido: true, autocompletar: 'off' },
        { nombre: 'cliente_telefono', etiqueta: 'Teléfono', tipo: 'tel' },
        { nombre: 'cliente_email', etiqueta: 'Correo', tipo: 'email' },
        { nombre: 'direccion', etiqueta: 'Dirección' },
        { nombre: 'localidad', etiqueta: 'Localidad' },
        { nombre: 'codigo_postal', etiqueta: 'Código postal' }
    ]
    const camposPago = [
        { nombre: 'canal', etiqueta: 'Canal', tipo: 'select', valor: 'whatsapp', opciones: CANALES.map((canal) => [canal, NOMBRES_CANAL[canal]]) },
        { nombre: 'medio_pago', etiqueta: 'Medio de pago', tipo: 'select', valor: 'efectivo', opciones: MEDIOS_PAGO.map((medio) => [medio, capitalizar(medio)]), ayuda: 'Con tarjeta se cobra el precio de lista.' },
        { nombre: 'estado', etiqueta: 'Estado', tipo: 'select', valor: 'confirmada', opciones: ESTADOS_VENTA.filter((item) => item !== 'cancelada').map((item) => [item, capitalizar(item)]) },
        { nombre: 'tarifa', etiqueta: 'Envío', tipo: 'select', opciones: [['', 'Elegí una tarifa'], ...tarifas.map((tarifa) => [String(tarifa.id), `${tarifa.nombre} (${precio(tarifa.costo)})`])] },
        { nombre: 'envio_metodo', etiqueta: 'Forma de entrega', tipo: 'select', valor: 'retiro', opciones: METODOS_ENVIO.map((metodo) => [metodo, NOMBRES_METODO[metodo]]) },
        { nombre: 'costo_envio', etiqueta: 'Costo de envío', tipo: 'number', min: 0, paso: 1, valor: 0 },
        { nombre: 'descuento_extra', etiqueta: 'Descuento extra', tipo: 'number', min: 0, paso: 1, valor: 0, ayuda: 'Además de las promos automáticas.' },
        { nombre: 'notas', etiqueta: 'Notas', tipo: 'textarea', ancho: 'completo' }
    ]
    const todos = [...camposCliente, ...camposPago]

    const zonaLineas = h('div', {})
    const zonaTotales = h('dl', { class: 'totales-panel' })
    const estadoForm = h('p', { class: 'form-panel__estado', role: 'status' })
    const errorItems = h('p', { class: 'campo-panel__error', role: 'alert' })
    const botonGuardar = h('button', { type: 'submit', class: 'boton boton--primario' }, 'Registrar venta')

    const formulario = h('form', { class: 'form-panel', novalidate: true },
        h('fieldset', {}, h('legend', {}, 'Cliente'), h('div', { class: 'form-panel__grilla form-panel__grilla--tres' }, camposCliente.map(campo))),
        selectorVariante({
            productos: productos.filter((producto) => producto.activo || producto.variantes.some((variante) => variante.stock > 0)),
            soloConStock: true,
            alAgregar: ({ producto, variante, cantidad }) => {
                items = agregarItem(items, { variante_id: variante.id, producto, variante, cantidad, stock: variante.stock })
                errorItems.textContent = ''
                dibujar()
            }
        }),
        errorItems,
        zonaLineas,
        h('fieldset', {}, h('legend', {}, 'Pago y entrega'), h('div', { class: 'form-panel__grilla form-panel__grilla--tres' }, camposPago.map(campo))),
        zonaTotales,
        estadoForm,
        h('div', { class: 'acciones-form' },
            h('button', { type: 'button', class: 'boton boton--secundario', onclick: cerrar }, 'Cancelar'),
            botonGuardar))

    const control = (nombre) => formulario.elements.namedItem(nombre)

    function lineasActuales() {
        const medio = control('medio_pago').value
        return items.map((item) => ({
            ...item,
            nombre: nombreProducto(item.producto),
            varianteTexto: textoVariante(item.variante),
            categoria: item.producto.categoria,
            precio: precioPorMedio(item.producto, medio)
        }))
    }

    function calcular() {
        const lineas = lineasActuales()
        return {
            lineas,
            totales: totalesVenta(lineas, {
                costoEnvio: control('costo_envio').value,
                descuentoExtra: control('descuento_extra').value,
                promoCarteras
            })
        }
    }

    function dibujar() {
        const { lineas, totales } = calcular()
        vaciar(zonaLineas, resumenLineas(lineas, {
            alQuitar: (indice) => {
                items = items.filter((_, posicion) => posicion !== indice)
                dibujar()
            }
        }))
        const filas = [
            ['Subtotal', precio(totales.subtotal)],
            totales.descuentoPromo ? ['Promo carteras', `− ${precio(totales.descuentoPromo)}`] : null,
            totales.descuento - totales.descuentoPromo > 0 ? ['Descuento extra', `− ${precio(totales.descuento - totales.descuentoPromo)}`] : null,
            ['Envío', precio(totales.envio)],
            ['Total', precio(totales.total)]
        ].filter(Boolean)
        vaciar(zonaTotales, filas.map(([termino, valor]) => h('div', { class: termino === 'Total' ? 'totales-panel__total' : '' }, h('dt', {}, termino), h('dd', {}, valor))))
    }

    control('tarifa').addEventListener('change', () => {
        const tarifa = tarifas.find((item) => String(item.id) === control('tarifa').value)
        if (!tarifa) return
        control('costo_envio').value = tarifa.costo
        control('envio_metodo').value = metodoDesdeTarifa(tarifa.nombre)
        dibujar()
    })
    ;['medio_pago', 'costo_envio', 'descuento_extra'].forEach((nombre) => {
        control(nombre).addEventListener('input', dibujar)
        control(nombre).addEventListener('change', dibujar)
    })

    formulario.addEventListener('submit', async (evento) => {
        evento.preventDefault()
        const valores = leerFormulario(formulario, todos)
        const { lineas, totales } = calcular()
        const venta = { ...valores, items: lineas }
        const errores = { ...erroresNativos(formulario), ...validarVenta(venta) }
        errorItems.textContent = errores.items || ''
        delete errores.items
        if (!mostrarErrores(formulario, errores) || errorItems.textContent) return
        botonGuardar.disabled = true
        estadoForm.textContent = 'Registrando la venta…'
        try {
            const id = await rpc('registrar_venta', {
                p: {
                    cliente_nombre: valores.cliente_nombre,
                    cliente_telefono: valores.cliente_telefono,
                    cliente_email: valores.cliente_email,
                    direccion: valores.direccion,
                    localidad: valores.localidad,
                    codigo_postal: valores.codigo_postal,
                    canal: valores.canal,
                    medio_pago: valores.medio_pago,
                    estado: valores.estado,
                    envio_metodo: valores.envio_metodo,
                    costo_envio: totales.envio,
                    descuento: totales.descuento,
                    notas: valores.notas,
                    items: lineas.map((linea) => ({ variante_id: linea.variante_id, cantidad: linea.cantidad, precio_unitario: linea.precio }))
                }
            })
            aviso(`Venta #${id} registrada. El stock ya se descontó.`)
            invalidarCatalogo()
            cerrar()
            await alTerminar()
        } catch (e) {
            estadoForm.textContent = e.message
            error(e)
        } finally {
            botonGuardar.disabled = false
        }
    })

    vaciar(cuerpo, formulario)
    dibujar()
    control('cliente_nombre').focus()
}

async function abrirDetalle(venta) {
    const [completa] = await api(`ventas?id=eq.${venta.id}&select=*,venta_items(*)`)
    const { cuerpo } = abrirDialogo({ titulo: `Venta #${completa.id}`, ancho: 'ancho' })
    const datos = [
        ['Fecha', fechaHora(completa.fecha)],
        ['Cliente', completa.cliente_nombre],
        ['Teléfono', completa.cliente_telefono],
        ['Correo', completa.cliente_email],
        ['Dirección', [completa.direccion, completa.localidad, completa.codigo_postal].filter(Boolean).join(', ')],
        ['Canal', NOMBRES_CANAL[completa.canal]],
        ['Medio de pago', capitalizar(completa.medio_pago)],
        ['Entrega', NOMBRES_METODO[completa.envio_metodo]],
        ['Seguimiento', completa.envio_tracking],
        ['Notas', completa.notas]
    ].filter(([, valor]) => valor)
    vaciar(cuerpo,
        h('p', {}, insigniaEstado(completa.estado)),
        h('dl', { class: 'detalle-panel' }, datos.map(([termino, valor]) => h('div', {}, h('dt', {}, termino), h('dd', {}, valor)))),
        tabla({
            titulo: 'Productos de la venta',
            filas: completa.venta_items,
            columnas: [
                { titulo: 'Producto', valor: (item) => nombreProducto({ nombre: item.producto_nombre }) },
                { titulo: 'Variante', valor: (item) => textoVariante(item) },
                { titulo: 'Cant.', clase: 'numero', valor: (item) => String(item.cantidad) },
                { titulo: 'Precio', clase: 'numero', valor: (item) => precio(item.precio_unitario) },
                { titulo: 'Subtotal', clase: 'numero', valor: (item) => precio(item.precio_unitario * item.cantidad) }
            ]
        }),
        h('dl', { class: 'totales-panel' },
            h('div', {}, h('dt', {}, 'Subtotal'), h('dd', {}, precio(completa.subtotal))),
            completa.descuento > 0 ? h('div', {}, h('dt', {}, 'Descuentos'), h('dd', {}, `− ${precio(completa.descuento)}`)) : null,
            h('div', {}, h('dt', {}, 'Envío'), h('dd', {}, precio(completa.costo_envio))),
            h('div', { class: 'totales-panel__total' }, h('dt', {}, 'Total'), h('dd', {}, precio(completa.total)))))
}

async function cambiarEstado(venta, nuevo, alTerminar) {
    if (nuevo === venta.estado) return
    if (nuevo === 'cancelada') {
        const ok = await confirmar(`¿Cancelar la venta #${venta.id}? Las prendas vuelven al stock y la venta no se puede reabrir.`, { textoAceptar: 'Cancelar venta', peligro: true })
        if (!ok) return alTerminar()
    }
    try {
        await rpc('cambiar_estado_venta', { p_id: venta.id, p_estado: nuevo })
        aviso(`Venta #${venta.id}: ${capitalizar(nuevo)}.`)
        if (nuevo === 'cancelada') invalidarCatalogo()
    } catch (e) {
        error(e)
    }
    await alTerminar()
}

async function borrarVenta(venta, alTerminar) {
    const ok = await confirmar(`¿Borrar la venta #${venta.id} del registro? Ya está cancelada, así que el stock no cambia.`, { textoAceptar: 'Borrar', peligro: true })
    if (!ok) return
    try {
        await api(`ventas?id=eq.${venta.id}`, { metodo: 'DELETE', prefer: 'return=minimal' })
        aviso('Venta borrada.')
        await alTerminar()
    } catch (e) {
        error(e)
    }
}

export default {
    id: 'ventas',
    titulo: 'Ventas',
    icono: '◉',
    async render(contenedor, contexto) {
        const zonaTabla = h('div', {})
        const contador = h('p', { class: 'seccion-panel__contador', role: 'status' })
        let ventas = []

        async function cargar() {
            const rango = rangoMes(estado.mes) || rangoMes(mesActual())
            const filtroEstado = estado.estado ? `&estado=eq.${estado.estado}` : ''
            ventas = await api(`ventas?select=id,fecha,cliente_nombre,cliente_telefono,canal,medio_pago,total,estado,envio_metodo&fecha=gte.${encodeURIComponent(rango.desde)}&fecha=lt.${encodeURIComponent(rango.hasta)}${filtroEstado}&order=fecha.desc`)
            dibujar()
        }

        function filtradas() {
            const texto = estado.texto.toLowerCase()
            return ventas.filter((venta) => !texto || `${venta.cliente_nombre} ${venta.cliente_telefono || ''} #${venta.id}`.toLowerCase().includes(texto))
        }

        function selectorEstado(venta) {
            const id = `estado-venta-${venta.id}`
            const select = h('select', { id, disabled: venta.estado === 'cancelada' },
                ESTADOS_VENTA.map((item) => h('option', { value: item, selected: item === venta.estado }, capitalizar(item))))
            select.addEventListener('change', () => cambiarEstado(venta, select.value, cargar))
            return h('div', { class: 'estado-venta' }, h('label', { for: id, class: 'visualmente-oculto' }, `Estado de la venta #${venta.id}`), select)
        }

        function dibujar() {
            const filas = filtradas()
            const total = filas.filter((venta) => venta.estado !== 'cancelada').reduce((suma, venta) => suma + Number(venta.total), 0)
            contador.textContent = `${filas.length} ventas · ${precio(total)} sin contar canceladas`
            vaciar(zonaTabla, tabla({
                titulo: 'Ventas',
                vacio: 'No hay ventas en este período. Registrá una con "Nueva venta".',
                filas,
                columnas: [
                    { titulo: 'N.º', valor: (venta) => `#${venta.id}` },
                    { titulo: 'Fecha', valor: (venta) => fechaHora(venta.fecha) },
                    { titulo: 'Cliente', valor: (venta) => venta.cliente_nombre },
                    { titulo: 'Canal', valor: (venta) => NOMBRES_CANAL[venta.canal] },
                    { titulo: 'Pago', valor: (venta) => capitalizar(venta.medio_pago) },
                    { titulo: 'Total', clase: 'numero', valor: (venta) => precio(venta.total) },
                    { titulo: 'Estado', valor: selectorEstado },
                    {
                        titulo: 'Acciones',
                        valor: (venta) => {
                            const telefono = telefonoParaWhatsapp(venta.cliente_telefono)
                            return h('div', { class: 'acciones-fila' },
                                h('button', { type: 'button', class: 'boton-texto', onclick: () => abrirDetalle(venta).catch(error) }, 'Ver'),
                                telefono ? h('a', { class: 'boton-texto', href: `https://wa.me/${telefono}`, target: '_blank', rel: 'noopener' }, 'WhatsApp') : null,
                                contexto.esAdmin && venta.estado === 'cancelada'
                                    ? h('button', { type: 'button', class: 'boton-texto boton-texto--peligro', onclick: () => borrarVenta(venta, cargar) }, 'Borrar')
                                    : null)
                        }
                    }
                ]
            }))
        }

        function exportar() {
            const filas = filtradas()
            const csv = aCSV(filas, [
                { titulo: 'Número', valor: (venta) => venta.id },
                { titulo: 'Fecha', valor: (venta) => fechaHora(venta.fecha) },
                { titulo: 'Cliente', valor: (venta) => venta.cliente_nombre },
                { titulo: 'Teléfono', valor: (venta) => venta.cliente_telefono },
                { titulo: 'Canal', valor: (venta) => NOMBRES_CANAL[venta.canal] },
                { titulo: 'Medio de pago', valor: (venta) => venta.medio_pago },
                { titulo: 'Entrega', valor: (venta) => NOMBRES_METODO[venta.envio_metodo] },
                { titulo: 'Estado', valor: (venta) => venta.estado },
                { titulo: 'Total', valor: (venta) => venta.total }
            ])
            descargar(`ventas-${estado.mes}.csv`, csv)
        }

        const inputMes = h('input', { type: 'month', id: 'filtro-ventas-mes', value: estado.mes })
        inputMes.addEventListener('change', () => { estado.mes = inputMes.value || mesActual(); cargar().catch(error) })
        const selectEstado = h('select', { id: 'filtro-ventas-estado' },
            h('option', { value: '' }, 'Todos'),
            ESTADOS_VENTA.map((item) => h('option', { value: item, selected: estado.estado === item }, capitalizar(item))))
        selectEstado.addEventListener('change', () => { estado.estado = selectEstado.value; cargar().catch(error) })
        const buscador = h('input', { type: 'search', id: 'filtro-ventas-texto', value: estado.texto, placeholder: 'Cliente, teléfono o número' })
        buscador.addEventListener('input', () => { estado.texto = buscador.value.trim(); dibujar() })

        vaciar(contenedor,
            h('div', { class: 'seccion-panel__cabecera' },
                h('h1', { id: 'titulo-ventas', class: 'seccion-panel__titulo' }, 'Ventas'),
                h('div', { class: 'acciones-fila' },
                    h('button', { type: 'button', class: 'boton boton--secundario', onclick: exportar }, 'Descargar CSV'),
                    h('button', { type: 'button', class: 'boton boton--primario', onclick: () => abrirNuevaVenta(cargar).catch(error) }, 'Nueva venta'))),
            h('p', { class: 'seccion-panel__bajada' }, 'Registrá acá los pedidos que llegan por WhatsApp, Instagram o en el local: el stock se descuenta solo y, si cancelás una venta, vuelve.'),
            h('div', { class: 'filtros-panel', role: 'search' },
                h('div', { class: 'campo-panel' }, h('label', { for: 'filtro-ventas-mes' }, 'Mes'), inputMes),
                h('div', { class: 'campo-panel' }, h('label', { for: 'filtro-ventas-estado' }, 'Estado'), selectEstado),
                h('div', { class: 'campo-panel' }, h('label', { for: 'filtro-ventas-texto' }, 'Buscar'), buscador)),
            contador,
            zonaTabla)
        await cargar()
    }
}

export { NOMBRES_METODO, NOMBRES_CANAL }
