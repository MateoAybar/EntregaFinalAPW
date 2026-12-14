// Tests de promos.js: la promo carteras, la cuenta regresiva y el mensaje de WhatsApp.
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { descuentoCarteras, tiempoRestante, armarMensajeWhatsapp, enlaceWhatsapp } from '../recursos/js/promos.js'

const cartera = (precio, cantidad = 1) => ({ categoria: 'carteras y bolsos', precio, cantidad })
const remera = (precio, cantidad = 1) => ({ categoria: 'remeras', precio, cantidad })

describe('descuentoCarteras', () => {
    test('sin carteras o con una sola no hay descuento', () => {
        assert.equal(descuentoCarteras([]), 0)
        assert.equal(descuentoCarteras([cartera(50000)]), 0)
    })

    test('con 2 carteras descuenta el 10 % de la más barata', () => {
        assert.equal(descuentoCarteras([cartera(14000), cartera(55000)]), 1400)
    })

    test('2 unidades de la misma cartera cuentan como 2', () => {
        assert.equal(descuentoCarteras([cartera(30000, 2)]), 3000)
    })

    test('con 3 o más carteras descuenta el 10 % del total de carteras', () => {
        assert.equal(descuentoCarteras([cartera(14000), cartera(55000), cartera(60000)]), 12900)
    })

    test('las prendas que no son carteras no cuentan para la promo', () => {
        assert.equal(descuentoCarteras([cartera(40000), remera(20000), remera(10000)]), 0)
        assert.equal(descuentoCarteras([cartera(40000), cartera(20000), remera(99000)]), 2000)
    })

    test('después de la fecha de fin la promo no se aplica', () => {
        const lineas = [cartera(14000), cartera(55000)]
        const fin = '2026-12-31T23:59:59-03:00'
        assert.equal(descuentoCarteras(lineas, new Date('2026-12-20T12:00:00-03:00'), fin), 1400)
        assert.equal(descuentoCarteras(lineas, new Date('2027-01-01T00:00:01-03:00'), fin), 0)
    })
})

describe('tiempoRestante', () => {
    test('calcula días, horas y minutos hasta la fecha', () => {
        const ahora = new Date('2026-12-12T13:30:00-03:00')
        assert.deepEqual(tiempoRestante('2026-12-25T00:00:00-03:00', ahora), { dias: 12, horas: 10, minutos: 30 })
    })

    test('devuelve todo en cero si la fecha ya pasó', () => {
        const ahora = new Date('2026-12-26T10:00:00-03:00')
        assert.deepEqual(tiempoRestante('2026-12-25T00:00:00-03:00', ahora), { dias: 0, horas: 0, minutos: 0 })
    })
})

describe('mensaje de WhatsApp', () => {
    const pedido = {
        numero: 'ABC123',
        nombre: 'Mateo Aybar',
        telefono: '351 303 0297',
        direccion: 'Caseros 100',
        codigoPostal: '5000',
        medioPago: 'transferencia',
        articulos: [{ nombre: 'Bag Iris Cloe Wsp', talle: 'Único', color: 'Beige', cantidad: 2, precio: 43000 }],
        subtotal: 86000,
        descuento: 4300,
        envio: 3500,
        total: 85200
    }

    test('incluye el número de pedido, los artículos, la promo y el total', () => {
        const mensaje = armarMensajeWhatsapp(pedido)
        assert.match(mensaje, /pedido ABC123/)
        assert.match(mensaje, /Bag Iris Cloe Wsp \(talle Único, color Beige\) x2: \$ 86\.000/)
        assert.match(mensaje, /Promo carteras: -\$ 4\.300/)
        assert.match(mensaje, /Total: \$ 85\.200/)
        assert.match(mensaje, /Pago: Transferencia/)
    })

    test('sin descuento no muestra la línea de la promo', () => {
        const mensaje = armarMensajeWhatsapp({ ...pedido, descuento: 0 })
        assert.doesNotMatch(mensaje, /Promo carteras/)
    })

    test('el enlace codifica el texto para la URL', () => {
        const enlace = enlaceWhatsapp('5493513030297', 'Hola, ¿tienen talle M?')
        assert.equal(enlace, 'https://wa.me/5493513030297?text=Hola%2C%20%C2%BFtienen%20talle%20M%3F')
    })
})
