// || SONIDOS ||
// Efectos propios generados con Web Audio: no hay archivos de audio ni licencias.
// Para cambiar uno, basta con tocar sus notas en EFECTOS.

const VOLUMEN_GENERAL = 0.5;
const CLAVE_SONIDO = 'pazaak-sonido';

// Nota que puede deslizarse de una frecuencia a otra (en Hz). Tiempos en segundos.
function nota(ctx, destino, { inicio, duracion, desde, hasta = desde, tipo = 'triangle', volumen = 0.3 }) {
    const oscilador = ctx.createOscillator();
    const ganancia = ctx.createGain();
    oscilador.type = tipo;
    oscilador.frequency.setValueAtTime(desde, inicio);
    oscilador.frequency.exponentialRampToValueAtTime(hasta, inicio + duracion);
    ganancia.gain.setValueAtTime(0.0001, inicio);
    ganancia.gain.exponentialRampToValueAtTime(volumen, inicio + 0.008);
    ganancia.gain.exponentialRampToValueAtTime(0.0001, inicio + duracion);
    oscilador.connect(ganancia).connect(destino);
    oscilador.start(inicio);
    oscilador.stop(inicio + duracion);
}

// Soplo de ruido filtrado, para el roce de las cartas
function roce(ctx, destino, { inicio, duracion, desde, hasta = desde, volumen = 0.3 }) {
    const muestras = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duracion), ctx.sampleRate);
    const canal = muestras.getChannelData(0);
    for (let i = 0; i < canal.length; i++) canal[i] = Math.random() * 2 - 1;

    const fuente = ctx.createBufferSource();
    const filtro = ctx.createBiquadFilter();
    const ganancia = ctx.createGain();
    fuente.buffer = muestras;
    filtro.type = 'bandpass';
    filtro.frequency.setValueAtTime(desde, inicio);
    filtro.frequency.exponentialRampToValueAtTime(hasta, inicio + duracion);
    ganancia.gain.setValueAtTime(volumen, inicio);
    ganancia.gain.exponentialRampToValueAtTime(0.0001, inicio + duracion);
    fuente.connect(filtro).connect(ganancia).connect(destino);
    fuente.start(inicio);
}

// Varias notas seguidas, cada una con una octava suave por encima
function melodia(ctx, destino, t, frecuencias, { paso, duracion, tipo, volumen }) {
    frecuencias.forEach((desde, i) => {
        const inicio = t + i * paso;
        nota(ctx, destino, { inicio, duracion, desde, tipo, volumen });
        nota(ctx, destino, { inicio, duracion, desde: desde * 2, tipo: 'sine', volumen: volumen / 4 });
    });
}

const EFECTOS = {
    // Sale una carta del mazo: roce rapido y pitido de consola
    robar(ctx, destino, t) {
        roce(ctx, destino, { inicio: t, duracion: 0.13, desde: 3200, hasta: 1100, volumen: 0.5 });
        nota(ctx, destino, { inicio: t + 0.05, duracion: 0.09, desde: 620, hasta: 930, volumen: 0.15 });
    },
    // Se coloca una carta de la mano: golpe grave y confirmacion electronica
    colocar(ctx, destino, t) {
        nota(ctx, destino, { inicio: t, duracion: 0.16, desde: 190, hasta: 65, tipo: 'sine', volumen: 0.6 });
        roce(ctx, destino, { inicio: t, duracion: 0.05, desde: 1800, volumen: 0.4 });
        nota(ctx, destino, { inicio: t + 0.07, duracion: 0.08, desde: 520, volumen: 0.15 });
        nota(ctx, destino, { inicio: t + 0.14, duracion: 0.12, desde: 780, volumen: 0.15 });
    },
    ganarRonda(ctx, destino, t) {
        melodia(ctx, destino, t + 0.2, [440, 554, 659], { paso: 0.1, duracion: 0.28, tipo: 'triangle', volumen: 0.25 });
    },
    perderRonda(ctx, destino, t) {
        melodia(ctx, destino, t + 0.2, [330, 262, 208], { paso: 0.14, duracion: 0.32, tipo: 'triangle', volumen: 0.28 });
    },
    ganarPartida(ctx, destino, t) {
        melodia(ctx, destino, t, [440, 554, 659, 880], { paso: 0.13, duracion: 0.35, tipo: 'triangle', volumen: 0.22 });
        for (const desde of [440, 554, 659, 880]) {
            nota(ctx, destino, { inicio: t + 0.6, duracion: 1.1, desde, volumen: 0.13 });
        }
    },
    perderPartida(ctx, destino, t) {
        melodia(ctx, destino, t, [330, 294, 247, 196], { paso: 0.2, duracion: 0.42, tipo: 'triangle', volumen: 0.25 });
        nota(ctx, destino, { inicio: t + 0.8, duracion: 1.1, desde: 147, hasta: 73, tipo: 'sine', volumen: 0.45 });
    }
};

const sonidos = {
    ctx: null,
    salida: null,
    activos: leerPreferenciaSonido(),

    reproducir(nombre) {
        if (!this.activos || !window.AudioContext) return;
        // Se crea con el primer sonido: el navegador exige que el jugador haya pulsado algo antes
        if (!this.ctx) {
            this.ctx = new AudioContext();
            this.salida = this.ctx.createGain();
            this.salida.gain.value = VOLUMEN_GENERAL;
            this.salida.connect(this.ctx.destination);
        }
        if (this.ctx.state !== 'running') this.ctx.resume();
        EFECTOS[nombre](this.ctx, this.salida, this.ctx.currentTime + 0.01);
    },

    alternar() {
        this.activos = !this.activos;
        if (this.salida) this.salida.gain.value = this.activos ? VOLUMEN_GENERAL : 0;
        try {
            localStorage.setItem(CLAVE_SONIDO, this.activos ? 'si' : 'no');
        } catch {
            // Sin almacenamiento, la preferencia dura hasta cerrar la pagina
        }
    }
};

function leerPreferenciaSonido() {
    try {
        return localStorage.getItem(CLAVE_SONIDO) !== 'no';
    } catch {
        return true;
    }
}
