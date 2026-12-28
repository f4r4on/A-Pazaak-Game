// || CONSTANTES ||
const PUNTOS_MAXIMOS = 20;
const CARTAS_EN_MANO = 4;
const ESPERA_TURNO = 500;
const ESPERA_RONDA = 1500;

// || ELEMENTOS ||
const reload = document.getElementById('reload');
const comenzarJuego = document.getElementById('comenzarJuego');
const pasarTurno = document.getElementById('pasarTurno');
const plantarse = document.getElementById('plantarse');
const botonSonido = document.getElementById('botonSonido');
const tableroPrincipal = document.getElementById('tableroPrincipal');
const anuncio = document.getElementById('anuncio'); // Texto para lectores de pantalla

// || ESTADO ||
// El estado vive aqui. El HTML solo lo muestra (ver "DIBUJAR"), nunca se lee de el.
let baraja = [];
let turnoActual = null;
let empiezaRonda = 'A';      // Se alterna en cada ronda, tambien tras un empate
let cartaManoJugada = false; // Solo se puede jugar una carta de la mano por turno
let ultimoFoco = null;       // Control que usaba el jugador, para devolverle el foco

function crearJugador(letra, numero) {
    return {
        suma: 0,
        plantado: false,
        vidas: 3,
        mesa: [],   // Cartas jugadas en la ronda: { valor, color }
        cartas: [], // Mano: numeros, o null si la carta ya se ha usado
        elementos: {
            puntos: document.getElementById('puntos' + letra),
            mesa: document.querySelectorAll('.zc' + letra),
            mano: document.querySelectorAll('.cm' + letra),
            zonaVidas: document.querySelector('.vidas' + letra),
            vidas: document.querySelectorAll('.vida--jugador' + letra),
            aviso: document.getElementById('ganador' + numero),
            textoAviso: document.getElementById('texto' + numero)
        }
    };
}

const jugadores = {
    A: crearJugador('A', 1),
    B: crearJugador('B', 2)
};

function rivalDe(jugador) {
    return jugador === 'A' ? 'B' : 'A';
}

function mesaLlena(jugador) {
    const data = jugadores[jugador];
    return data.mesa.length >= data.elementos.mesa.length;
}

// || BARAJA Y MANO ||

// Baraja comun de 40 cartas: cuatro de cada valor, del 1 al 10
function crearBaraja() {
    const cartas = [];
    for (let valor = 1; valor <= 10; valor++) {
        cartas.push(valor, valor, valor, valor);
    }
    for (let i = cartas.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [cartas[i], cartas[j]] = [cartas[j], cartas[i]];
    }
    return cartas;
}

function crearMano() {
    return Array.from({ length: CARTAS_EN_MANO }, () => {
        const signo = Math.random() < 0.5 ? 1 : -1;
        return (Math.floor(Math.random() * 6) + 1) * signo;
    });
}

// || JUGAR CARTAS ||

function ponerEnMesa(jugador, valor, color) {
    const data = jugadores[jugador];
    data.mesa.push({ valor, color });
    data.suma = Math.max(0, data.suma + valor);
}

function robarCarta(jugador) {
    ponerEnMesa(jugador, baraja.pop(), 'green');
    sonidos.reproducir('robar');
}

function jugarCartaMano(jugador, indice) {
    const data = jugadores[jugador];
    const valor = data.cartas[indice];
    data.cartas[indice] = null;
    ponerEnMesa(jugador, valor, valor > 0 ? 'blue' : 'red');
    sonidos.reproducir('colocar');
}

function plantar(jugador) {
    jugadores[jugador].plantado = true;
    mostrarAviso(jugador, 'Plantado', true);
}

// Con 20 puntos, o con la mesa llena sin pasarse, el jugador se planta solo
function debePlantarse(jugador) {
    const { suma } = jugadores[jugador];
    return suma === PUNTOS_MAXIMOS || (mesaLlena(jugador) && suma < PUNTOS_MAXIMOS);
}

// || DIBUJAR ||

const CARTA_OCULTA = { src: 'img/enemy/grey.png', alt: 'Carta oculta' };

function imagenCarta({ valor, color }) {
    const signo = color === 'blue' ? '+' : '';
    return { src: `img/${color}/${color}-${Math.abs(valor)}.png`, alt: `Carta ${signo}${valor}` };
}

function imagenMano(valor) {
    return imagenCarta({ valor, color: valor > 0 ? 'blue' : 'red' });
}

// Cambia la imagen de un hueco solo si es distinta, para que no parpadee
function ponerImagen(hueco, imagen) {
    const actual = hueco.querySelector('img');
    if (!imagen) {
        hueco.replaceChildren();
        return;
    }
    if (actual && actual.getAttribute('src') === imagen.src) return;

    const img = document.createElement('img');
    img.src = imagen.src;
    img.alt = imagen.alt;
    img.className = 'cardImage';
    img.draggable = false;
    hueco.replaceChildren(img);
}

// Descarga las cartas antes de jugar para que no aparezcan vacias la primera vez
function precargarImagenes() {
    const cartas = [];
    for (let valor = 1; valor <= 10; valor++) cartas.push({ valor, color: 'green' });
    for (let valor = 1; valor <= 6; valor++) {
        cartas.push({ valor, color: 'blue' }, { valor: -valor, color: 'red' });
    }
    return cartas.map(carta => {
        const img = new Image();
        img.src = imagenCarta(carta).src;
        return img;
    });
}

function puedeJugarMano() {
    return turnoActual === 'A' && !cartaManoJugada && !mesaLlena('A');
}

function dibujar() {
    if (document.activeElement.matches('.cmA, #pasarTurno, #plantarse')) {
        ultimoFoco = document.activeElement;
    }

    for (const letra of ['A', 'B']) {
        const { suma, mesa, cartas, vidas, elementos } = jugadores[letra];

        elementos.puntos.textContent = 'Puntos: ' + String(suma).padStart(2, '0');
        elementos.puntos.classList.toggle('turno-activo', turnoActual === letra);

        elementos.mesa.forEach((hueco, i) => {
            ponerImagen(hueco, mesa[i] && imagenCarta(mesa[i]));
        });

        elementos.vidas.forEach((vida, i) => {
            vida.classList.toggle('vida--perdida', i >= vidas);
        });
        elementos.zonaVidas.setAttribute('aria-label', `${letra === 'A' ? 'Tus vidas' : 'Vidas del oponente'}: ${vidas}`);

        elementos.mano.forEach((hueco, i) => {
            const valor = cartas[i];
            const imagen = letra === 'A' ? imagenMano(valor) : CARTA_OCULTA;
            ponerImagen(hueco, valor == null ? null : imagen);
            if (letra === 'A') {
                hueco.disabled = valor == null || !puedeJugarMano();
            }
        });
    }

    pasarTurno.disabled = turnoActual !== 'A';
    plantarse.disabled = turnoActual !== 'A';
    if (turnoActual === 'A') recuperarFoco();
}

// Un boton desactivado pierde el foco. Al volver el turno se devuelve, para poder
// jugar toda la partida con el teclado.
function focoPerdido() {
    const activo = document.activeElement;
    return activo === document.body || activo.disabled;
}

function recuperarFoco() {
    if (!ultimoFoco || !focoPerdido()) return;
    (ultimoFoco.disabled ? pasarTurno : ultimoFoco).focus({ preventScroll: true });
}

function mostrarAviso(jugador, texto, atenuar = false) {
    const { aviso, textoAviso } = jugadores[jugador].elementos;
    textoAviso.textContent = texto;
    aviso.classList.add('visible');
    aviso.classList.toggle('atenuado', atenuar);
}

function resumenPuntos() {
    return `Tú ${jugadores.A.suma}, oponente ${jugadores.B.suma}.`;
}

function ocultarAvisos() {
    jugadores.A.elementos.aviso.classList.remove('visible');
    jugadores.B.elementos.aviso.classList.remove('visible');
}

// || DECISION DE LA IA ||

// Decide sin tocar el juego. Devuelve que carta de la mano jugar (indice o null)
// y si se planta despues.
function decidirIA({ suma, cartas, sumaRival, rivalPlantado, mesaLlena }) {
    const convienePlantarse = total => {
        if (total > PUNTOS_MAXIMOS) return false;
        if (total === PUNTOS_MAXIMOS) return true;
        if (!rivalPlantado) return total >= 17;
        return total > sumaRival || (total === sumaRival && total >= 14);
    };

    // Jugadas posibles sin pasarse, de mayor a menor puntuacion
    const jugadas = mesaLlena ? [] : cartas
        .map((valor, indice) => ({ indice, valor, total: suma + valor }))
        .filter(jugada => jugada.valor !== null && jugada.total <= PUNTOS_MAXIMOS)
        .sort((a, b) => b.total - a.total);
    const mejor = jugadas[0];

    // Se ha pasado: usa la carta que la deje mas cerca de 20
    if (suma > PUNTOS_MAXIMOS) {
        if (!mejor) return { carta: null, plantarse: false };
        return { carta: mejor.indice, plantarse: convienePlantarse(mejor.total) };
    }

    // Ya gana: no gasta cartas
    if (suma === PUNTOS_MAXIMOS || (rivalPlantado && suma > sumaRival)) {
        return { carta: null, plantarse: true };
    }

    if (mejor && mejor.total === PUNTOS_MAXIMOS) {
        return { carta: mejor.indice, plantarse: true };
    }

    // El rival se ha plantado y una carta basta para superarlo
    if (rivalPlantado && suma >= 14 && mejor && mejor.total > sumaRival) {
        return { carta: mejor.indice, plantarse: true };
    }

    return { carta: null, plantarse: convienePlantarse(suma) };
}

function jugarIA() {
    const decision = decidirIA({
        suma: jugadores.B.suma,
        cartas: jugadores.B.cartas,
        sumaRival: jugadores.A.suma,
        rivalPlantado: jugadores.A.plantado,
        mesaLlena: mesaLlena('B')
    });

    if (decision.carta !== null) {
        jugarCartaMano('B', decision.carta);
    }
    if (decision.plantarse || debePlantarse('B')) {
        plantar('B');
    }
    terminarTurno('B');
}

// || TURNOS ||

function iniciarTurno(jugador) {
    turnoActual = jugador;
    cartaManoJugada = false;
    robarCarta(jugador);

    if (jugador === 'B') {
        dibujar(); // Se ve la carta robada antes de que la IA decida
        setTimeout(jugarIA, ESPERA_TURNO);
        return;
    }

    if (debePlantarse('A')) {
        plantar('A');
        terminarTurno('A');
        return;
    }
    // Pasado de 20 y sin hueco para una carta roja: no hay salvacion
    if (jugadores.A.suma > PUNTOS_MAXIMOS && mesaLlena('A')) {
        terminarTurno('A');
        return;
    }
    dibujar();
    anuncio.textContent = `Tu turno. ${resumenPuntos()}`;
}

// Todo turno acaba aqui, asi nadie puede pasarse de 20 y seguir jugando
function terminarTurno(jugador) {
    const rival = rivalDe(jugador);
    if (jugador === 'A') {
        turnoActual = null; // Bloquea los controles hasta el siguiente turno
    }
    dibujar();

    if (jugadores[jugador].suma > PUNTOS_MAXIMOS) {
        finalizarRonda(rival);
        return;
    }

    if (jugadores.A.plantado && jugadores.B.plantado) {
        const diferencia = jugadores.A.suma - jugadores.B.suma;
        finalizarRonda(diferencia > 0 ? 'A' : diferencia < 0 ? 'B' : null);
        return;
    }

    const siguiente = jugadores[rival].plantado ? jugador : rival;
    setTimeout(() => iniciarTurno(siguiente), ESPERA_TURNO);
}

// || RONDAS Y PARTIDA ||

function iniciarRonda() {
    baraja = crearBaraja();
    turnoActual = null;
    for (const data of Object.values(jugadores)) {
        data.suma = 0;
        data.plantado = false;
        data.mesa = [];
    }
    ocultarAvisos();
    dibujar();
    const primero = empiezaRonda;
    empiezaRonda = rivalDe(primero);
    setTimeout(() => iniciarTurno(primero), ESPERA_TURNO);
}

// ganador: 'A', 'B' o null si hay empate
function finalizarRonda(ganador) {
    turnoActual = null;
    ocultarAvisos();

    let resultado = 'Empate';
    if (ganador === null) {
        mostrarAviso('A', resultado, true);
        mostrarAviso('B', resultado, true);
    } else {
        jugadores[rivalDe(ganador)].vidas--;
        resultado = ganador === 'A' ? 'Ganas la ronda' : 'El oponente gana la ronda';
        mostrarAviso(ganador, resultado);
        sonidos.reproducir(ganador === 'A' ? 'ganarRonda' : 'perderRonda');
    }
    dibujar();
    anuncio.textContent = `${resultado}. ${resumenPuntos()}`;

    const partidaTerminada = ganador !== null && jugadores[rivalDe(ganador)].vidas <= 0;
    setTimeout(partidaTerminada ? () => finalizarPartida(ganador) : iniciarRonda, ESPERA_RONDA);
}

function finalizarPartida(ganador) {
    const resultado = ganador === 'A' ? '¡Has ganado la partida!' : 'El oponente gana la partida';
    mostrarAviso(ganador, resultado);
    sonidos.reproducir(ganador === 'A' ? 'ganarPartida' : 'perderPartida');
    anuncio.textContent = resultado;
    if (focoPerdido()) reload.focus({ preventScroll: true });
}

// || CONTROLES ||

jugadores.A.elementos.mano.forEach((hueco, indice) => {
    hueco.addEventListener('click', () => {
        if (!puedeJugarMano() || jugadores.A.cartas[indice] == null) return;

        jugarCartaMano('A', indice);
        cartaManoJugada = true;

        if (debePlantarse('A')) {
            plantar('A');
            terminarTurno('A');
        } else if (jugadores.A.suma > PUNTOS_MAXIMOS) {
            terminarTurno('A');
        } else {
            dibujar();
        }
    });
});

pasarTurno.addEventListener('click', () => {
    if (turnoActual !== 'A') return;
    terminarTurno('A');
});

plantarse.addEventListener('click', () => {
    if (turnoActual !== 'A') return;
    plantar('A');
    terminarTurno('A');
});

function mostrarEstadoSonido() {
    botonSonido.textContent = 'Sonido: ' + (sonidos.activos ? 'Sí' : 'No');
}

botonSonido.addEventListener('click', () => {
    sonidos.alternar();
    mostrarEstadoSonido();
});

reload.addEventListener('click', () => {
    location.reload();
});

comenzarJuego.addEventListener('click', () => {
    jugadores.A.cartas = crearMano();
    jugadores.B.cartas = crearMano();
    tableroPrincipal.classList.add('en-juego');
    tableroPrincipal.inert = false;
    comenzarJuego.style.display = 'none';
    ultimoFoco = pasarTurno;
    iniciarRonda();
});

// || INICIO ||

mostrarEstadoSonido();
const imagenesPrecargadas = precargarImagenes(); // La referencia evita que se descarten
