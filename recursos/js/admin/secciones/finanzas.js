import { api } from '../api.js'
import { h, vaciar, precio, fecha, tabla, aviso, error, confirmar, formularioDialogo, tarjetaDato, capitalizar, descargar } from '../ui.js'
import { cargarCatalogo } from '../datos.js'
import { resumenFinanzas, valorStock, rangoMes, mesActual, CATEGORIAS_GASTO, aCSV } from '../calculos.js'

const estado = { mes: mesActual() }

function hoy() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Cordoba' }).format(new Date())
}

function editarGasto(gasto, alTerminar) {
    formularioDialogo({
        titulo: gasto ? 'Editar gasto' : 'Nuevo gasto',
        campos: [
            { nombre: 'fecha', etiqueta: 'Fecha', tipo: 'date', requerido: true, valor: gasto?.fecha || hoy() },
            { nombre: 'concepto', etiqueta: 'Concepto', requerido: true, valor: gasto?.concepto || '', ayuda: 'Por ejemplo: alquiler de diciembre.' },
            { nombre: 'categoria', etiqueta: 'Categoría', tipo: 'select', valor: gasto?.categoria || 'otros', opciones: CATEGORIAS_GASTO.map((categoria) => [categoria, capitalizar(categoria)]) },
            { nombre: 'monto', etiqueta: 'Monto', tipo: 'number', min: 1, paso: 1, requerido: true, valor: gasto?.monto ?? '' },
            { nombre: 'medio_pago', etiqueta: 'Medio de pago', valor: gasto?.medio_pago || '' },
            { nombre: 'notas', etiqueta: 'Notas', tipo: 'textarea', ancho: 'completo', valor: gasto?.notas || '' }
        ],
        guardar: async (valores) => {
            const cuerpo = { ...valores, medio_pago: valores.medio_pago || null, notas: valores.notas || null }
            if (gasto) await api(`gastos?id=eq.${gasto.id}`, { metodo: 'PATCH', cuerpo, prefer: 'return=minimal' })
            else await api('gastos', { metodo: 'POST', cuerpo, prefer: 'return=minimal' })
            aviso('Gasto guardado.')
            await alTerminar()
        }
    })
}

const CAMPOS_DEUDA = [
    ['detalle', 'Detalle', 'text'],
    ['monto', 'Monto', 'number'],
    ['total_deuda', 'Total de la deuda', 'number'],
    ['deuda_urban', 'Deuda URBAN', 'number'],
    ['transferencia', 'Pagado por transferencia', 'number'],
    ['efectivo', 'Pagado en efectivo', 'number'],
    ['persona_nota', 'Persona o nota', 'text']
]

function editarDeuda(deuda, siguienteFila, alTerminar) {
    formularioDialogo({
        titulo: deuda ? 'Editar fila de la planilla' : 'Nueva fila de la planilla',
        campos: CAMPOS_DEUDA.map(([nombre, etiqueta, tipo]) => ({
            nombre,
            etiqueta,
            tipo,
            paso: tipo === 'number' ? 'any' : undefined,
            requerido: nombre === 'detalle',
            ancho: nombre === 'persona_nota' ? 'completo' : undefined,
            valor: deuda?.[nombre] ?? ''
        })),
        guardar: async (valores) => {
            const cuerpo = { ...valores, persona_nota: valores.persona_nota || null }
            if (deuda) await api(`deudas_planilla?id=eq.${deuda.id}`, { metodo: 'PATCH', cuerpo, prefer: 'return=minimal' })
            else await api('deudas_planilla', { metodo: 'POST', cuerpo: { ...cuerpo, fila_origen: siguienteFila }, prefer: 'return=minimal' })
            aviso('Planilla actualizada.')
            await alTerminar()
        }
    })
}

async function borrar(tablaNombre, id, mensaje, alTerminar) {
    if (!await confirmar(mensaje, { textoAceptar: 'Borrar', peligro: true })) return
    try {
        await api(`${tablaNombre}?id=eq.${id}`, { metodo: 'DELETE', prefer: 'return=minimal' })
        aviso('Borrado.')
        await alTerminar()
    } catch (e) {
        error(e)
    }
}

function tablaReparto(titulo, objeto, etiquetaClave) {
    const filas = Object.entries(objeto).sort((a, b) => b[1] - a[1])
    return tabla({
        titulo,
        filas,
        vacio: 'Sin ventas en el período.',
        columnas: [
            { titulo: etiquetaClave, valor: ([clave]) => capitalizar(clave) },
            { titulo: 'Importe', clase: 'numero', valor: ([, valor]) => precio(valor) }
        ]
    })
}

export default {
    id: 'finanzas',
    titulo: 'Finanzas',
    icono: '$',
    soloAdmin: true,
    async render(contenedor) {
        const zonaResumen = h('div', {})
        const zonaGastos = h('div', {})
        const zonaDeudas = h('div', {})
        let gastos = []

        async function cargarResumen() {
            const rango = rangoMes(estado.mes) || rangoMes(mesActual())
            const [ventas, gastosMes, compras, productos] = await Promise.all([
                api(`ventas?select=id,total,subtotal,descuento,costo_envio,estado,medio_pago,venta_items(cantidad,precio_unitario,costo_unitario,categoria)&fecha=gte.${encodeURIComponent(rango.desde)}&fecha=lt.${encodeURIComponent(rango.hasta)}`),
                api(`gastos?select=*&fecha=gte.${rango.desdeFecha}&fecha=lt.${rango.hastaFecha}&order=fecha.desc,id.desc`),
                api(`compras?select=total&fecha=gte.${rango.desdeFecha}&fecha=lt.${rango.hastaFecha}`),
                cargarCatalogo()
            ])
            gastos = gastosMes
            const r = resumenFinanzas(ventas, gastosMes, compras)
            const stock = valorStock(productos)
            vaciar(zonaResumen,
                h('div', { class: 'datos-panel' },
                    tarjetaDato('Ventas cobradas', precio(r.ingresos), `${r.cantidadVentas} ventas${r.canceladas ? ` · ${r.canceladas} canceladas` : ''}`),
                    tarjetaDato('Descuentos', precio(r.descuentos)),
                    tarjetaDato('Envíos cobrados', precio(r.envios)),
                    tarjetaDato('Costo de la mercadería vendida', precio(r.costoMercaderia)),
                    tarjetaDato('Ganancia bruta', precio(r.gananciaBruta), r.margenBruto === null ? null : `Margen ${r.margenBruto} %`),
                    tarjetaDato('Gastos', precio(r.gastos)),
                    tarjetaDato('Resultado del mes', precio(r.resultado), 'Ganancia bruta menos gastos'),
                    tarjetaDato('Compras a proveedores', precio(r.compras), 'Salida de caja por mercadería'),
                    tarjetaDato('Stock valorizado', precio(stock.aCosto), stock.productosSinCosto ? `A costo. ${stock.productosSinCosto} productos sin costo` : 'A costo')),
                h('p', { class: 'bloque-panel__nota' }, 'El costo de cada venta se toma del costo cargado en el producto al momento de venderlo. Las ventas canceladas no cuentan.'),
                h('div', { class: 'columnas-panel' },
                    h('div', {}, h('h2', { class: 'subtitulo-panel' }, 'Por medio de pago'), tablaReparto('Ventas por medio de pago', r.porMedio, 'Medio')),
                    h('div', {}, h('h2', { class: 'subtitulo-panel' }, 'Por categoría'), tablaReparto('Ventas por categoría', r.porCategoria, 'Categoría'))))
            vaciar(zonaGastos, tabla({
                titulo: 'Gastos del mes',
                vacio: 'No hay gastos cargados en este mes.',
                filas: gastos,
                columnas: [
                    { titulo: 'Fecha', valor: (gasto) => fecha(gasto.fecha) },
                    { titulo: 'Concepto', valor: (gasto) => gasto.concepto },
                    { titulo: 'Categoría', valor: (gasto) => capitalizar(gasto.categoria) },
                    { titulo: 'Pago', valor: (gasto) => gasto.medio_pago || '—' },
                    { titulo: 'Monto', clase: 'numero', valor: (gasto) => precio(gasto.monto) },
                    {
                        titulo: 'Acciones',
                        valor: (gasto) => h('div', { class: 'acciones-fila' },
                            h('button', { type: 'button', class: 'boton-texto', onclick: () => editarGasto(gasto, cargarResumen) }, 'Editar'),
                            h('button', { type: 'button', class: 'boton-texto boton-texto--peligro', onclick: () => borrar('gastos', gasto.id, `¿Borrar el gasto "${gasto.concepto}"?`, cargarResumen) }, 'Borrar'))
                    }
                ]
            }))
        }

        async function cargarDeudas() {
            const deudas = await api('deudas_planilla?select=*&order=fila_origen.asc')
            const siguiente = deudas.reduce((maximo, deuda) => Math.max(maximo, deuda.fila_origen), 1) + 1
            vaciar(zonaDeudas,
                h('div', { class: 'bloque-panel__cabecera' },
                    h('h2', { id: 'titulo-deudas' }, 'Planilla de deudas'),
                    h('button', { type: 'button', class: 'boton boton--secundario', onclick: () => editarDeuda(null, siguiente, cargarDeudas) }, 'Agregar fila')),
                h('p', { class: 'bloque-panel__nota' }, 'Los datos importados de tu planilla. Son privados: solo los ven los administradores.'),
                tabla({
                    titulo: 'Planilla de deudas',
                    filas: deudas,
                    columnas: [
                        ...CAMPOS_DEUDA.map(([nombre, etiqueta, tipo]) => ({
                            titulo: etiqueta,
                            clase: tipo === 'number' ? 'numero' : undefined,
                            valor: (deuda) => (tipo === 'number' ? precio(deuda[nombre]) : deuda[nombre] || '—')
                        })),
                        {
                            titulo: 'Acciones',
                            valor: (deuda) => h('div', { class: 'acciones-fila' },
                                h('button', { type: 'button', class: 'boton-texto', onclick: () => editarDeuda(deuda, siguiente, cargarDeudas) }, 'Editar'),
                                h('button', { type: 'button', class: 'boton-texto boton-texto--peligro', onclick: () => borrar('deudas_planilla', deuda.id, `¿Borrar la fila "${deuda.detalle}"?`, cargarDeudas) }, 'Borrar'))
                        }
                    ]
                }))
        }

        function exportarGastos() {
            descargar(`gastos-${estado.mes}.csv`, aCSV(gastos, [
                { titulo: 'Fecha', valor: (gasto) => gasto.fecha },
                { titulo: 'Concepto', valor: (gasto) => gasto.concepto },
                { titulo: 'Categoría', valor: (gasto) => gasto.categoria },
                { titulo: 'Medio de pago', valor: (gasto) => gasto.medio_pago },
                { titulo: 'Monto', valor: (gasto) => gasto.monto }
            ]))
        }

        const inputMes = h('input', { type: 'month', id: 'filtro-finanzas-mes', value: estado.mes })
        inputMes.addEventListener('change', () => { estado.mes = inputMes.value || mesActual(); cargarResumen().catch(error) })

        vaciar(contenedor,
            h('div', { class: 'seccion-panel__cabecera' },
                h('h1', { id: 'titulo-finanzas', class: 'seccion-panel__titulo' }, 'Finanzas'),
                h('div', { class: 'campo-panel campo-panel--en-linea' }, h('label', { for: 'filtro-finanzas-mes' }, 'Mes'), inputMes)),
            zonaResumen,
            h('section', { class: 'bloque-panel', 'aria-labelledby': 'titulo-gastos' },
                h('div', { class: 'bloque-panel__cabecera' },
                    h('h2', { id: 'titulo-gastos' }, 'Gastos'),
                    h('div', { class: 'acciones-fila' },
                        h('button', { type: 'button', class: 'boton boton--secundario', onclick: exportarGastos }, 'Descargar CSV'),
                        h('button', { type: 'button', class: 'boton boton--primario', onclick: () => editarGasto(null, cargarResumen) }, 'Nuevo gasto'))),
                zonaGastos),
            h('section', { class: 'bloque-panel', 'aria-labelledby': 'titulo-deudas' }, zonaDeudas))
        await Promise.all([cargarResumen(), cargarDeudas()])
    }
}
