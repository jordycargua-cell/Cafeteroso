// Constante para conversión de divisa dinámica o estática
const TASA_CAMBIO_EUR = 0.92;

const ZONAS_ENVIO = {
    Centro: 1.80,
    Norte: 2.50,
    Sur: 3.00,
    Valles: 3.50
};

let carrito = [];
let mostrarEnEuros = false;

// 1. CARGA DEL CLIMA EN TIEMPO REAL CON RECOMENDACIONES DETALLADAS
async function cargarClima() {
    const contenedor = document.getElementById('clima-contenido');
    const lat = -0.1807;
    const lon = -78.4678;
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&timezone=America%2FGuayaquil`;

    try {
        const respuesta = await fetch(url);
        if (!respuesta.ok) throw new Error('No se pudo obtener el clima');

        const datos = await respuesta.json();
        const temperatura = Math.round(datos.current.temperature_2m);
        const codigo = datos.current.weather_code;
        const { texto, icono } = interpretarCodigoClima(codigo);

        // Obtener hora actual en la zona de Quito
        const ahora = new Date();
        const horaFormateada = ahora.toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' });

        contenedor.innerHTML = `
            <p class="clima-temp"><i class="fas ${icono}"></i> ${temperatura}°C</p>
            <p class="clima-desc">${texto}</p>
            <p class="clima-recomendacion">${generarRecomendacionClima(codigo, ahora.getHours())}</p>
            <p style="font-size: 0.8rem; margin-top: 0.5rem; opacity: 0.7;">Zona Horaria: Quito (${horaFormateada})</p>
        `;
    } catch (error) {
        console.error('Error al cargar el clima:', error);
        contenedor.innerHTML = `
            <p class="clima-temp"><i class="fas fa-cloud-sun"></i> --°C</p>
            <p class="clima-desc">No se pudo cargar el pronóstico</p>
            <p class="clima-recomendacion">¡El clima es perfecto para un espresso!</p>
        `;
    }
}

function interpretarCodigoClima(codigo) {
    const tabla = {
        0: { texto: 'Despejado / Soleado', icono: 'fa-sun' },
        1: { texto: 'Mayormente despejado', icono: 'fa-sun' },
        2: { texto: 'Parcialmente nublado', icono: 'fa-cloud-sun' },
        3: { texto: 'Nublado', icono: 'fa-cloud' },
        45: { texto: 'Neblina', icono: 'fa-smog' },
        48: { texto: 'Neblina densa', icono: 'fa-smog' },
        51: { texto: 'Llovizna ligera', icono: 'fa-cloud-rain' },
        53: { texto: 'Llovizna moderada', icono: 'fa-cloud-rain' },
        61: { texto: 'Lluvia ligera', icono: 'fa-cloud-showers-heavy' },
        63: { texto: 'Lluvia moderada', icono: 'fa-cloud-showers-heavy' },
        65: { texto: 'Lluvia fuerte', icono: 'fa-cloud-showers-heavy' },
        80: { texto: 'Chubascos', icono: 'fa-cloud-rain' },
        95: { texto: 'Tormenta eléctrica', icono: 'fa-bolt' }
    };
    return tabla[codigo] || { texto: 'Clima Variable', icono: 'fa-cloud-sun' };
}

function generarRecomendacionClima(codigo, hora) {
    if (codigo >= 51) {
        return '🌧️ Empieza a llover en Quito: Ideal para pedir un café caliente.';
    }
    if (codigo === 0 || codigo === 1) {
        return '☀️ Clima soleado: Disfruta de un café frío en nuestra terraza.';
    }
    if (hora >= 15 && hora <= 18) {
        return '🕒 Tarde de especialidad: El momento ideal para un Combo de la casa.';
    }
    return '☕ Clima fresco: Un café caliente mejorará tu día.';
}

// 2. BUSCADOR Y FILTROS DEL CATÁLOGO
function inicializarFiltros() {
    const buscador = document.getElementById('buscador');
    const filtroOrigen = document.getElementById('filtro-origen');

    const filtrarProductos = () => {
        const busqueda = buscador.value.toLowerCase();
        const origenSeleccionado = filtroOrigen.value;
        const productos = document.querySelectorAll('.tarjeta-cafe');

        productos.forEach(producto => {
            const nombre = producto.dataset.nombre.toLowerCase();
            const origen = producto.dataset.origen;

            const coincideBusqueda = nombre.includes(busqueda);
            const coincideOrigen = (origenSeleccionado === 'todos' || origen === origenSeleccionado);

            if (coincideBusqueda && coincideOrigen) {
                producto.classList.remove('oculto');
            } else {
                producto.classList.add('oculto');
            }
        });
    };

    buscador.addEventListener('input', filtrarProductos);
    filtroOrigen.addEventListener('change', filtrarProductos);
}

// 3. CARRITO MODULAR CON BOTONES "+" Y "-" PARA COMBOS Y CAFÉS
function inicializarCarrito() {
    document.querySelectorAll('.btn-agregar').forEach(boton => {
        boton.addEventListener('click', () => {
            const { id, nombre, precio } = boton.dataset;
            agregarAlCarrito(id, nombre, parseFloat(precio));
        });
    });

    document.getElementById('select-zona').addEventListener('change', actualizarTotales);
    document.getElementById('btn-convertir').addEventListener('click', alternarMoneda);
}

function agregarAlCarrito(id, nombre, precio) {
    const itemExistente = carrito.find(item => item.id === id);
    if (itemExistente) {
        itemExistente.cantidad += 1;
    } else {
        carrito.push({ id, nombre, precio, cantidad: 1 });
    }
    renderizarCarrito();
    actualizarTotales();
}

function modificarCantidad(id, cambio) {
    const item = carrito.find(item => item.id === id);
    if (!item) return;

    item.cantidad += cambio;
    if (item.cantidad <= 0) {
        carrito = carrito.filter(i => i.id !== id);
    }
    renderizarCarrito();
    actualizarTotales();
}

function renderizarCarrito() {
    const lista = document.getElementById('lista-carrito');

    if (carrito.length === 0) {
        lista.innerHTML = '<li class="carrito-vacio">Aún no has agregado cafés o combos a tu pedido.</li>';
        return;
    }

    lista.innerHTML = carrito.map(item => {
        const subtotalItemUSD = item.precio * item.cantidad;
        return `
            <li class="carrito-item">
                <div class="item-info">
                    <strong>${item.nombre}</strong> <br>
                    <small>Precio: ${formatoMoneda(item.precio)} c/u</small>
                </div>
                <div class="item-acciones">
                    <button class="btn-accion-carrito" onclick="modificarCantidad('${item.id}', -1)" aria-label="Disminuir">-</button>
                    <span><strong>${item.cantidad}</strong></span>
                    <button class="btn-accion-carrito" onclick="modificarCantidad('${item.id}', 1)" aria-label="Aumentar">+</button>
                    <span style="margin-left: 10px; font-weight: bold;">${formatoMoneda(subtotalItemUSD)}</span>
                </div>
            </li>
        `;
    }).join('');
}

function calcularSubtotal() {
    return carrito.reduce((acumulado, item) => acumulado + (item.precio * item.cantidad), 0);
}

function calcularEnvio() {
    if (carrito.length === 0) return 0;
    const zona = document.getElementById('select-zona').value;
    return ZONAS_ENVIO[zona] || 0;
}

function actualizarTotales() {
    const subtotal = calcularSubtotal();
    const envio = calcularEnvio();
    const total = subtotal + envio;

    document.getElementById('subtotal').textContent = formatoMoneda(subtotal);
    document.getElementById('envio').textContent = formatoMoneda(envio);
    document.getElementById('total').textContent = formatoMoneda(total);

    const totalConvertido = document.getElementById('total-convertido');
    if (total > 0) {
        totalConvertido.textContent = mostrarEnEuros
            ? `≈ $${total.toFixed(2)} USD`
            : `≈ €${(total * TASA_CAMBIO_EUR).toFixed(2)} EUR`;
    } else {
        totalConvertido.textContent = '';
    }
}

function formatoMoneda(valorUSD) {
    if (mostrarEnEuros) {
        return `€${(valorUSD * TASA_CAMBIO_EUR).toFixed(2)}`;
    }
    return `$${valorUSD.toFixed(2)}`;
}

function alternarMoneda() {
    mostrarEnEuros = !mostrarEnEuros;
    const boton = document.getElementById('btn-convertir');
    boton.textContent = mostrarEnEuros ? 'Pagar en USD ($)' : 'Pagar en EUR (€)';

    renderizarCarrito();
    actualizarTotales();
}

// Vinculamos de manera global la función para que funcione el onclick del render HTML
window.modificarCantidad = modificarCantidad;

// 4. VALIDACIÓN DEL FORMULARIO Y CONEXIÓN CON WHATSAPP
function inicializarFormulario() {
    const formulario = document.getElementById('formulario-contacto');

    formulario.addEventListener('submit', (e) => {
        e.preventDefault();
        let esValido = true;

        const nombre = document.getElementById('nombre');
        const email = document.getElementById('email');
        const telefono = document.getElementById('telefono');
        const mensaje = document.getElementById('mensaje');

        // Validaciones sencillas
        if (nombre.value.trim().length < 3) {
            document.getElementById('error-nombre').textContent = "Ingresa un nombre válido.";
            esValido = false;
        } else {
            document.getElementById('error-nombre').textContent = "";
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email.value.trim())) {
            document.getElementById('error-email').textContent = "Ingresa un correo válido.";
            esValido = false;
        } else {
            document.getElementById('error-email').textContent = "";
        }

        if (telefono.value.trim().length < 7) {
            document.getElementById('error-telefono').textContent = "Ingresa un teléfono correcto.";
            esValido = false;
        } else {
            document.getElementById('error-telefono').textContent = "";
        }

        if (mensaje.value.trim().length < 5) {
            document.getElementById('error-mensaje-texto').textContent = "Indícanos más detalles.";
            esValido = false;
        } else {
            document.getElementById('error-mensaje-texto').textContent = "";
        }

        if (esValido) {
            if (carrito.length === 0) {
                alert("Agrega cafés o combos al carrito antes de proceder.");
                return;
            }

            const subtotal = calcularSubtotal();
            const envio = calcularEnvio();
            const total = subtotal + envio;
            const zona = document.getElementById('select-zona').value || 'Sin especificar';

            let detallePedido = carrito.map(item => `- ${item.nombre} (x${item.cantidad})`).join('%0A');
            let monedaFinal = mostrarEnEuros ? "EUR" : "USD";
            let totalFormateado = formatoMoneda(total);

            let textoWhatsApp = `¡Hola! Me gustaría hacer un pedido en Quito Coffee Roasters.%0A%0A` +
                                `*Cliente:* ${nombre.value}%0A` +
                                `*Teléfono:* ${telefono.value}%0A` +
                                `*Zona de Envío:* ${zona}%0A%0A` +
                                `*Pedido:*%0A${detallePedido}%0A%0A` +
                                `*Total final de Pago:* ${totalFormateado} ${monedaFinal}%0A` +
                                `*Indicaciones:* ${mensaje.value}`;

            const urlWhatsApp = `https://wa.me/593999999999?text=${textoWhatsApp}`;

            const feedback = document.getElementById('feedback-formulario');
            feedback.innerHTML = "🎉 ¡Pedido procesado con éxito! Redireccionando a WhatsApp...";
            feedback.className = "feedback-mensaje exito";

            setTimeout(() => {
                window.open(urlWhatsApp, '_blank');
                formulario.reset();
                carrito = [];
                renderizarCarrito();
                actualizarTotales();
                feedback.className = "feedback-mensaje";
                feedback.innerHTML = "";
            }, 2000);
        }
    });
}

// Inicialización global
document.addEventListener('DOMContentLoaded', () => {
    cargarClima();
    inicializarFiltros();
    inicializarCarrito();
    inicializarFormulario();
});