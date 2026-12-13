import { api, rpc } from '../api.js'
import { h, vaciar, precio, fecha, tabla, aviso, error, abrirDialogo, campo, leerFormulario, mostrarErrores, erroresNativos } from '../ui.js'
import { cargarCatalogo, invalidarCatalogo, nombreProducto, textoVariante, selectorVariante, resumenLineas } from '../datos.js'
import { costoDe, rangoMes, mesActual } from '../calculos.js'

const estado = { mes: mesActual() }

function hoy() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Cordoba' }).format(new Date())
}

async function abrirNuevaCompra(proveedores, alTerminar) {
    const productos = await cargarCatalogo(true)
    let items = []
    const { cuerpo, cerrar } = abrirDialogo({ titulo: 'Nueva compra a proveedor', ancho: 'ancho' })
    const campos = [
        { nombre: 'proveedor', etiqueta: 'Proveedor', requerido: true, lista: 'lista-proveedores' },
        { nombre: 'fecha', etiqueta: 'Fecha', tipo: 'date', requerido: true, valor: hoy() },
        { nombre: 'medio_pago', etiqueta: 'Medio de pago', tipo: 'select', opciones: [['efectivo', 'Efectivo'], ['transferencia', 'Transferencia'], ['tarjeta', 'Tarjeta'], ['cuenta corriente', 'Cuenta corriente']] },
        { nombre: 'notas', etiqueta: 'Notas', tipo: 'textarea', ancho: 'completo' },
        { nombre: 'actualizar_costos', etiqueta: 'Actualizar el costo de cada producto con el de esta compra', tipo: 'checkbox', valor: true, ancho: 'completo' }
    ]
    const zonaLineas = h('div', {})
    const total = h('p', { class: 'totales-panel__total' })
    const errorItems = h('p', { class: 'campo-panel__error', role: 'alert' })
    const estadoForm = h('p', { class: 'form-panel__estado', role: 'status' })
    const botonGuardar = h('button', { type: 'submit', class: 'boton boton--primario' }, 'Registrar compra')

    function dibujar() {
        const lineas = items.map((item) => ({ ...item, nombre: nombreProducto(item.producto), varianteTexto: textoVariante(item.variante), precio: item.costo }))
        vaciar(zonaLineas, resumenLineas(lineas, {
            columnaValor: 'Costo',
            alQuitar: (indice) => {
                items = items.filter((_, posicion) => posicion !== indice)
                dibujar()
            }
        }))
        total.textContent = `Total de la compra: ${precio(lineas.reduce((suma, linea) => suma + linea.precio * linea.cantidad, 0))}`
    }

    const formulario = h('form', { class: 'form-panel', novalidate: true },
        h('datalist', { id: 'lista-proveedores' }, proveedores.map((proveedor) => h('option', { value: proveedor }))),
        h('div', { class: 'form-panel__grilla form-panel__grilla--tres' }, campos.map(campo)),
        selectorVariante({
            productos,
            campoValor: { etiqueta: 'Costo unitario', valorInicial: (producto) => costoDe(producto) },
            alAgregar: ({ producto, variante, cantidad, valor }) => {
                items = [...items, { variante_id: variante.id, producto, variante, cantidad, costo: valor }]
                errorItems.textContent = ''
                dibujar()
            }
        }),
        h('p', { class: 'bloque-panel__nota' }, '¿Llegó un talle o color nuevo? Crealo primero en Productos → Talles y colores, con stock 0.'),
        errorItems,
        zonaLineas,
        total,
        estadoForm,
        h('div', { class: 'acciones-form' },
            h('button', { type: 'button', class: 'boton boton--secundario', onclick: cerrar }, 'Cancelar'),
            botonGuardar))

    formulario.addEventListener('submit', async (evento) => {
        evento.preventDefault()
        const valores = leerFormulario(formulario, campos)
        const errores = erroresNativos(formulario)
        errorItems.textContent = items.length ? '' : 'Agregá al menos un producto.'
        if (!mostrarErrores(formulario, errores) || !items.length) return
        botonGuardar.disabled = true
        estadoForm.textContent = 'Registrando la compra…'
        try {
            const id = await rpc('registrar_compra', {
                p: {
                    ...valores,
                    items: items.map((item) => ({ variante_id: item.variante_id, cantidad: item.cantidad, costo_unitario: item.costo }))
                }
            })
            aviso(`Compra #${id} registrada. El stock ya se sumó.`)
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
}

async function abrirDetalle(compra) {
    const items = await api(`compra_items?compra_id=eq.${compra.id}&select=*`)
    const { cuerpo } = abrirDialogo({ titulo: `Compra #${compra.id} a ${compra.proveedor}`, ancho: 'ancho' })
    vaciar(cuerpo,
        h('p', {}, `${fecha(compra.fecha)} · ${compra.medio_pago || 'sin medio de pago'}${compra.notas ? ` · ${compra.notas}` : ''}`),
        tabla({
            titulo: 'Productos de la compra',
            filas: items,
            columnas: [
                { titulo: 'Producto', valor: (item) => nombreProducto({ nombre: item.producto_nombre }) },
                { titulo: 'Variante', valor: (item) => textoVariante(item) },
                { titulo: 'Cant.', clase: 'numero', valor: (item) => String(item.cantidad) },
                { titulo: 'Costo', clase: 'numero', valor: (item) => precio(item.costo_unitario) },
                { titulo: 'Subtotal', clase: 'numero', valor: (item) => precio(item.costo_unitario * item.cantidad) }
            ]
        }),
        h('p', { class: 'totales-panel__total' }, `Total: ${precio(compra.total)}`))
}

export default {
    id: 'compras',
    titulo: 'Compras',
    icono: '⬇',
    soloAdmin: true,
    async render(contenedor) {
        const zonaTabla = h('div', {})
        const contador = h('p', { class: 'seccion-panel__contador', role: 'status' })
        let proveedores = []

        async function cargar() {
            const rango = rangoMes(estado.mes) || rangoMes(mesActual())
            const [compras, todosProveedores] = await Promise.all([
                api(`compras?select=*,compra_items(cantidad)&fecha=gte.${rango.desdeFecha}&fecha=lt.${rango.hastaFecha}&order=fecha.desc,id.desc`),
                api('compras?select=proveedor&order=proveedor.asc')
            ])
            proveedores = [...new Set(todosProveedores.map((fila) => fila.proveedor))]
            const total = compras.reduce((suma, compra) => suma + Number(compra.total), 0)
            contador.textContent = `${compras.length} compras · ${precio(total)}`
            vaciar(zonaTabla, tabla({
                titulo: 'Compras',
                vacio: 'No hay compras en este mes. Registrá la mercadería que llega con "Nueva compra": suma el stock y guarda el costo.',
                filas: compras,
                columnas: [
                    { titulo: 'N.º', valor: (compra) => `#${compra.id}` },
                    { titulo: 'Fecha', valor: (compra) => fecha(compra.fecha) },
                    { titulo: 'Proveedor', valor: (compra) => compra.proveedor },
                    { titulo: 'Prendas', clase: 'numero', valor: (compra) => String(compra.compra_items.reduce((suma, item) => suma + item.cantidad, 0)) },
                    { titulo: 'Pago', valor: (compra) => compra.medio_pago || '—' },
                    { titulo: 'Total', clase: 'numero', valor: (compra) => precio(compra.total) },
                    { titulo: 'Acciones', valor: (compra) => h('button', { type: 'button', class: 'boton-texto', onclick: () => abrirDetalle(compra).catch(error) }, 'Ver') }
                ]
            }))
        }

        const inputMes = h('input', { type: 'month', id: 'filtro-compras-mes', value: estado.mes })
        inputMes.addEventListener('change', () => { estado.mes = inputMes.value || mesActual(); cargar().catch(error) })

        vaciar(contenedor,
            h('div', { class: 'seccion-panel__cabecera' },
                h('h1', { id: 'titulo-compras', class: 'seccion-panel__titulo' }, 'Compras'),
                h('button', { type: 'button', class: 'boton boton--primario', onclick: () => abrirNuevaCompra(proveedores, cargar).catch(error) }, 'Nueva compra')),
            h('p', { class: 'seccion-panel__bajada' }, 'Cada compra suma las prendas al stock y puede actualizar el costo de los productos.'),
            h('div', { class: 'filtros-panel' },
                h('div', { class: 'campo-panel' }, h('label', { for: 'filtro-compras-mes' }, 'Mes'), inputMes)),
            contador,
            zonaTabla)
        await cargar()
    }
}
