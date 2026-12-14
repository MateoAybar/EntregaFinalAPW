// Tests de funciones.js: formato de precios, filtros, orden y cálculo del carrito.
// Se corren todos con: npm test
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
    escaparHTML,
    formatearPrecio,
    porcentajeAhorro,
    stockTotal,
    filtrarPorTalle,
    filtrarPorCategoria,
    filtrarPorTexto,
    filtrarPorPrecio,
    ordenarProductos,
    calcularSubtotal,
    normalizarCarrito
} from '../recursos/js/funciones.js'

const productos = [
    { id: 'a', nombre: 'Remera Code Blouth', categoria: 'remeras', descripcion: '', colores: ['Negro'], talles: ['S', 'M'], precio: 27000, precioLista: 35640, variantes: [{ talle: 'S', color: 'Negro', stock: 1 }, { talle: 'M', color: 'Negro', stock: 2 }] },
    { id: 'b', nombre: 'Baggy Ron Blouth', categoria: 'jeans', descripcion: '', colores: ['Negro'], talles: ['30', '38'], precio: 50000, precioLista: 66000, variantes: [{ talle: '30', color: 'Negro', stock: 1 }] },
    { id: 'c', nombre: 'Bag Iris Cloe Wsp', categoria: 'carteras y bolsos', descripcion: '', colores: ['Beige', 'Gris'], talles: ['Único'], precio: 43000, precioLista: 56760, variantes: [{ talle: 'Único', color: 'Beige', stock: 1 }] }
]

describe('formato', () => {
    test('formatearPrecio usa separador de miles argentino', () => {
        assert.equal(formatearPrecio(20000), '$ 20.000')
        assert.equal(formatearPrecio(1234567.4), '$ 1.234.567')
        assert.equal(formatearPrecio('no es número'), '$ 0')
    })

    test('escaparHTML neutraliza etiquetas y comillas', () => {
        assert.equal(escaparHTML('<img src=x onerror="alert(1)">'), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;')
    })

    test('porcentajeAhorro compara contado contra lista', () => {
        assert.equal(porcentajeAhorro(productos[0]), 24)
        assert.equal(porcentajeAhorro({ precio: 100, precioLista: null }), 0)
    })

    test('stockTotal suma las unidades de todas las variantes', () => {
        assert.equal(stockTotal(productos[0]), 3)
        assert.equal(stockTotal({ variantes: [{ stock: null }] }), null)
    })
})

describe('filtros del catálogo', () => {
    test('por talle, sin distinguir mayúsculas', () => {
        assert.deepEqual(filtrarPorTalle(productos, 'm').map((p) => p.id), ['a'])
        assert.deepEqual(filtrarPorTalle(productos, 'único').map((p) => p.id), ['c'])
    })

    test('por categoría', () => {
        assert.deepEqual(filtrarPorCategoria(productos, 'Jeans').map((p) => p.id), ['b'])
    })

    test('por texto busca en nombre, categoría y colores', () => {
        assert.deepEqual(filtrarPorTexto(productos, 'blouth').map((p) => p.id), ['a', 'b'])
        assert.deepEqual(filtrarPorTexto(productos, 'gris').map((p) => p.id), ['c'])
        assert.equal(filtrarPorTexto(productos, '   ').length, 3)
    })

    test('por precio máximo', () => {
        assert.deepEqual(filtrarPorPrecio(productos, 45000).map((p) => p.id), ['a', 'c'])
    })

    test('ordenar no modifica la lista original', () => {
        const copia = [...productos]
        assert.deepEqual(ordenarProductos(productos, 'precio-asc').map((p) => p.id), ['a', 'c', 'b'])
        assert.deepEqual(ordenarProductos(productos, 'precio-desc').map((p) => p.id), ['b', 'c', 'a'])
        assert.deepEqual(ordenarProductos(productos, 'nombre').map((p) => p.id), ['c', 'b', 'a'])
        assert.deepEqual(productos, copia)
    })
})

describe('carrito', () => {
    const carrito = [{ id: 'a', talle: 'M', color: 'Negro', cantidad: 2 }, { id: 'c', talle: 'Único', color: 'Beige', cantidad: 1 }]

    test('el subtotal en efectivo usa el precio de contado', () => {
        assert.equal(calcularSubtotal(carrito, productos, 'efectivo'), 27000 * 2 + 43000)
    })

    test('el subtotal con tarjeta usa el precio de lista', () => {
        assert.equal(calcularSubtotal(carrito, productos, 'tarjeta'), 35640 * 2 + 56760)
    })

    test('un producto que ya no existe no suma', () => {
        assert.equal(calcularSubtotal([{ id: 'zzz', cantidad: 3 }], productos), 0)
    })

    test('normalizarCarrito une líneas repetidas y descarta datos inválidos', () => {
        const resultado = normalizarCarrito([
            { id: 'a', talle: 'M', color: 'Negro', cantidad: 1 },
            { id: 'a', talle: 'M', color: 'Negro', cantidad: 2 },
            { id: 'a', talle: 'S', color: 'Negro', cantidad: -5 },
            null,
            'texto',
            { talle: 'M' }
        ])
        assert.deepEqual(resultado, [
            { id: 'a', talle: 'M', color: 'Negro', cantidad: 3 },
            { id: 'a', talle: 'S', color: 'Negro', cantidad: 1 }
        ])
        assert.deepEqual(normalizarCarrito('no es lista'), [])
    })
})
