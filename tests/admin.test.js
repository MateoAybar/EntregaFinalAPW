import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
    precioListaDesdeContado,
    precioPorMedio,
    margen,
    totalesVenta,
    validarVenta,
    agregarItem,
    resumenFinanzas,
    valorStock,
    costoDe,
    variantesConStockBajo,
    diferencias,
    aCSV,
    rangoMes,
    mesActual,
    telefonoParaWhatsapp
} from '../recursos/js/admin/calculos.js'

describe('precios del panel', () => {
    test('el precio de lista es el de contado + 32 %', () => {
        assert.equal(precioListaDesdeContado(25000), 33000)
        assert.equal(precioListaDesdeContado(-1), null)
        assert.equal(precioListaDesdeContado('abc'), null)
    })

    test('con tarjeta se cobra el precio de lista y en efectivo el de contado', () => {
        const producto = { precio_contado: 25000, precio_lista: 33000 }
        assert.equal(precioPorMedio(producto, 'efectivo'), 25000)
        assert.equal(precioPorMedio(producto, 'transferencia'), 25000)
        assert.equal(precioPorMedio(producto, 'tarjeta'), 33000)
        assert.equal(precioPorMedio({ precio_contado: 10000 }, 'tarjeta'), 13200)
    })

    test('el margen se calcula sobre el precio de venta', () => {
        assert.equal(margen(10000, 6000), 40)
        assert.equal(margen(10000, null), null)
        assert.equal(margen(0, 500), null)
    })
})

describe('totales de una venta', () => {
    const cartera = (precio, cantidad = 1) => ({ categoria: 'carteras y bolsos', precio, cantidad })
    const remera = (precio, cantidad = 1) => ({ categoria: 'remeras', precio, cantidad })
    const promo = { activa: true, hasta: '2026-12-31' }
    const diciembre = new Date('2026-12-20T12:00:00-03:00')

    test('suma subtotal, envío y descuento extra', () => {
        const totales = totalesVenta([remera(10000, 2)], { costoEnvio: 3500, descuentoExtra: 1000 })
        assert.deepEqual(totales, { subtotal: 20000, descuentoPromo: 0, descuento: 1000, envio: 3500, total: 22500 })
    })

    test('aplica la promo carteras si está activa y en fecha', () => {
        const totales = totalesVenta([cartera(14000), cartera(55000)], { promoCarteras: promo, fecha: diciembre })
        assert.equal(totales.descuentoPromo, 1400)
        assert.equal(totales.total, 67600)
    })

    test('no aplica la promo vencida ni la pausada', () => {
        const enero = new Date('2027-01-02T12:00:00-03:00')
        assert.equal(totalesVenta([cartera(14000), cartera(55000)], { promoCarteras: promo, fecha: enero }).descuentoPromo, 0)
        assert.equal(totalesVenta([cartera(14000), cartera(55000)], { promoCarteras: null }).descuentoPromo, 0)
    })

    test('el descuento nunca supera el subtotal', () => {
        const totales = totalesVenta([remera(5000)], { descuentoExtra: 9000 })
        assert.equal(totales.descuento, 5000)
        assert.equal(totales.total, 0)
    })
})

describe('validación de una venta', () => {
    const base = { cliente_nombre: 'Martina', medio_pago: 'efectivo', items: [{ cantidad: 1, stock: 3 }] }

    test('una venta completa no tiene errores', () => {
        assert.deepEqual(validarVenta(base), {})
    })

    test('marca cliente, medio de pago, productos y correo', () => {
        const errores = validarVenta({ cliente_nombre: 'M', medio_pago: 'cheque', items: [], cliente_email: 'mal' })
        assert.deepEqual(Object.keys(errores).sort(), ['cliente_email', 'cliente_nombre', 'items', 'medio_pago'])
    })

    test('no deja vender más que el stock', () => {
        assert.ok(validarVenta({ ...base, items: [{ cantidad: 4, stock: 3 }] }).items)
    })

    test('agregar la misma variante suma la cantidad en una sola línea', () => {
        let items = agregarItem([], { variante_id: 'a', cantidad: 1 })
        items = agregarItem(items, { variante_id: 'a', cantidad: 2 })
        items = agregarItem(items, { variante_id: 'b', cantidad: 1 })
        assert.deepEqual(items.map((item) => [item.variante_id, item.cantidad]), [['a', 3], ['b', 1]])
    })
})

describe('finanzas y stock', () => {
    test('resume un mes sin contar las ventas canceladas', () => {
        const ventas = [
            { estado: 'pagada', medio_pago: 'efectivo', total: 23500, subtotal: 20000, descuento: 0, costo_envio: 3500, venta_items: [{ cantidad: 2, precio_unitario: 10000, costo_unitario: 6000, categoria: 'remeras' }] },
            { estado: 'confirmada', medio_pago: 'tarjeta', total: 13200, subtotal: 13200, descuento: 0, costo_envio: 0, venta_items: [{ cantidad: 1, precio_unitario: 13200, costo_unitario: 7000, categoria: 'jeans' }] },
            { estado: 'cancelada', medio_pago: 'efectivo', total: 99999, subtotal: 99999, descuento: 0, costo_envio: 0, venta_items: [{ cantidad: 9, precio_unitario: 11111, costo_unitario: 1, categoria: 'remeras' }] }
        ]
        const r = resumenFinanzas(ventas, [{ monto: 5000 }], [{ total: 40000 }])
        assert.equal(r.cantidadVentas, 2)
        assert.equal(r.canceladas, 1)
        assert.equal(r.ingresos, 36700)
        assert.equal(r.costoMercaderia, 19000)
        assert.equal(r.gananciaBruta, 14200)
        assert.equal(r.resultado, 9200)
        assert.equal(r.compras, 40000)
        assert.deepEqual(r.porMedio, { efectivo: 23500, tarjeta: 13200 })
        assert.equal(r.unidades, 3)
    })

    test('valoriza el stock y cuenta los productos sin costo', () => {
        const productos = [
            { precio_contado: 10000, producto_costos: { precio_costo: 6000 }, variantes: [{ stock: 2 }, { stock: 1 }] },
            { precio_contado: 5000, producto_costos: null, variantes: [{ stock: 4 }] }
        ]
        assert.deepEqual(valorStock(productos), { unidades: 7, aCosto: 18000, aContado: 50000, productosSinCosto: 1 })
    })

    test('lee el costo como objeto o como lista', () => {
        assert.equal(costoDe({ producto_costos: [{ precio_costo: 100 }] }), 100)
        assert.equal(costoDe({ producto_costos: { precio_costo: 0 } }), 0)
        assert.equal(costoDe({ producto_costos: [] }), null)
    })

    test('lista primero las variantes sin stock de productos activos', () => {
        const productos = [
            { nombre: 'B', activo: true, variantes: [{ stock: 1 }, { stock: 5 }] },
            { nombre: 'A', activo: true, variantes: [{ stock: 0 }] },
            { nombre: 'C', activo: false, variantes: [{ stock: 0 }] }
        ]
        assert.deepEqual(variantesConStockBajo(productos, 1).map((variante) => `${variante.producto.nombre}${variante.stock}`), ['A0', 'B1'])
    })
})

describe('utilidades del panel', () => {
    test('diferencias muestra solo los campos que cambiaron', () => {
        const cambios = diferencias({ nombre: 'A', precio: 1, updated_at: 'x' }, { nombre: 'A', precio: 2, updated_at: 'y' })
        assert.deepEqual(cambios, [{ campo: 'precio', antes: 1, despues: 2 }])
        assert.deepEqual(diferencias(null, { a: 1 }), [])
    })

    test('el CSV usa ; y escapa comillas', () => {
        const csv = aCSV([{ nombre: 'Remera "Oversize"', total: 100 }], [
            { titulo: 'Nombre', valor: (fila) => fila.nombre },
            { titulo: 'Total', valor: (fila) => fila.total }
        ])
        assert.equal(csv, 'Nombre;Total\r\n"Remera ""Oversize""";100')
    })

    test('rangoMes da el inicio y el fin del mes en hora de Argentina', () => {
        assert.deepEqual(rangoMes('2026-12'), {
            desde: '2026-12-01T00:00:00-03:00',
            hasta: '2027-01-01T00:00:00-03:00',
            desdeFecha: '2026-12-01',
            hastaFecha: '2027-01-01'
        })
        assert.equal(rangoMes('2026-13'), null)
        assert.equal(rangoMes('hola'), null)
    })

    test('mesActual usa la zona horaria de Córdoba', () => {
        assert.equal(mesActual(new Date('2027-01-01T02:00:00Z')), '2026-12')
    })

    test('arma el teléfono para WhatsApp', () => {
        assert.equal(telefonoParaWhatsapp('0351 15 303-0297'), '5493513030297')
        assert.equal(telefonoParaWhatsapp('+54 9 351 303 0297'), '5493513030297')
        assert.equal(telefonoParaWhatsapp('123'), null)
    })
})
