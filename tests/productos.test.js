// Tests de productos.js: la traducción de los datos de la base y la carga de productos.
// La carga es un test de integración: simula la respuesta de la base (fetch) para probar que,
// si la base falla, se usa el JSON de respaldo.
import { test, describe, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { adaptarProductoApi, ordenarTalles, formatearNombre, cargarProductos } from '../recursos/js/productos.js'

describe('adaptador de la API', () => {
    const fila = {
        id: '326e8db1',
        nombre: 'JEAN  MOM DESGASTE LUXURY',
        categoria: 'Jeans',
        descripcion: null,
        imagen_url: null,
        precio_contado: 55000,
        precio_cuota: 60500,
        precio_lista: 72600,
        variantes: [
            { talle: '44', color: 'NEGRO', stock: 1 },
            { talle: '40', color: 'NEGRO', stock: 2 },
            { talle: '42', color: 'GRIS OSCURO', stock: 0 }
        ]
    }

    test('convierte nombres y colores a formato título', () => {
        const producto = adaptarProductoApi(fila)
        assert.equal(producto.nombre, 'Jean Mom Desgaste Luxury')
        assert.deepEqual(producto.colores, ['Negro'])
    })

    test('descarta variantes sin stock y ordena los talles', () => {
        const producto = adaptarProductoApi(fila)
        assert.equal(producto.variantes.length, 2)
        assert.deepEqual(producto.talles, ['40', '44'])
    })

    test('usa precios numéricos e imagen por defecto', () => {
        const producto = adaptarProductoApi(fila)
        assert.equal(producto.precio, 55000)
        assert.equal(producto.precioLista, 72600)
        assert.equal(producto.categoria, 'jeans')
        assert.match(producto.imagen, /sin-foto\.svg$/)
    })

    test('ordenarTalles: letras en su orden lógico y luego números', () => {
        assert.deepEqual(ordenarTalles(['XL', '38', 'S', 'Único', '30', 'M']), ['Único', 'S', 'M', 'XL', '30', '38'])
    })

    test('formatearNombre respeta acentos y signos', () => {
        assert.equal(formatearNombre('PANTALÓN LINO (MUJER)'), 'Pantalón Lino (Mujer)')
    })
})

describe('cargarProductos con fetch simulado', () => {
    const fetchOriginal = globalThis.fetch
    const warnOriginal = console.warn
    let pedidas = []

    beforeEach(() => {
        pedidas = []
        console.warn = () => {}
    })

    afterEach(() => {
        globalThis.fetch = fetchOriginal
        console.warn = warnOriginal
    })

    test('si la API responde, usa sus datos y filtra productos sin stock', async () => {
        globalThis.fetch = async (url) => {
            pedidas.push(String(url))
            return Response.json([
                { id: '1', nombre: 'REMERA', categoria: 'remeras', precio_contado: 10000, variantes: [{ talle: 'M', color: 'NEGRO', stock: 3 }] },
                { id: '2', nombre: 'AGOTADA', categoria: 'remeras', precio_contado: 9000, variantes: [{ talle: 'S', color: 'BLANCO', stock: 0 }] }
            ])
        }

        const productos = await cargarProductos()
        assert.equal(pedidas.length, 1)
        assert.match(pedidas[0], /\/rest\/v1\/productos\?/)
        assert.match(pedidas[0], /activo=eq\.true/)
        assert.deepEqual(productos.map((producto) => producto.id), ['1'])
    })

    test('si la API falla, usa el JSON local como respaldo (try/catch)', async () => {
        const jsonLocal = await readFile(new URL('../recursos/datos/productos.json', import.meta.url), 'utf-8')

        globalThis.fetch = async (url) => {
            pedidas.push(String(url))
            if (String(url).includes('/rest/v1/')) return new Response('Servicio no disponible', { status: 503 })
            return new Response(jsonLocal, { headers: { 'Content-Type': 'application/json' } })
        }

        const productos = await cargarProductos()
        assert.equal(pedidas.length, 2)
        assert.match(pedidas[1], /productos\.json$/)
        assert.ok(productos.length > 100, 'el respaldo trae el catálogo completo')
        assert.ok(productos.every((producto) => producto.variantes.length > 0))
    })

    test('si fallan los dos, el error llega a quien llamó', async () => {
        globalThis.fetch = async () => new Response('error', { status: 500 })
        await assert.rejects(cargarProductos(), /No se pudieron cargar los productos/)
    })
})
