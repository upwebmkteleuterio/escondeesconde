// Módulo global reutilizável de Vento Orgânico (brisa contínua + rajadas periódicas).
// Alimenta árvores (balanço elástico assimétrico), folhas caindo/pousadas (deriva diagonal e arrasto no chão)
// e partículas de poeira/pólen no ar — tudo com custo praticamente zero de CPU/GPU.

export function criarSistemaVento() {
    const estado = {
        ativo: true,
        forca: 0.55, // 0..1 configurado pelo jogador no painel
    };

    let tempo = 0;
    let anguloBase = 0.62; // ~35° (diagonal natural cruzando a avenida)
    let tempoProximaRajada = 6.5;
    let rajadaAtual = 0;   // 0..1 envelope suave da rajada
    let rajadaAlvo = 0;
    let duracaoRajada = 0;
    let disparouPicoNestaRajada = false;

    const saida = {
        ativo: true,
        dirX: Math.cos(anguloBase),
        dirZ: Math.sin(anguloBase),
        forcaAtual: 0,
        rajada: 0,
        picoRajada: false,
    };

    function dispararRajada(intensidade = 1.0) {
        if (!estado.ativo) estado.ativo = true;
        rajadaAlvo = Math.max(0.75, Math.min(1.0, intensidade));
        duracaoRajada = 2.6;
        disparouPicoNestaRajada = false;
        tempoProximaRajada = 11.0 + (Math.sin(tempo * 1.7) * 0.5 + 0.5) * 6.0;
    }

    function atualizar(dt) {
        saida.picoRajada = false;
        if (!estado.ativo || estado.forca <= 0.005) {
            saida.ativo = false;
            saida.forcaAtual = 0;
            saida.rajada = 0;
            return saida;
        }

        tempo += dt;
        // Direção do vento varia muito suavemente ao longo do tempo (sem girar feito ventilador)
        const angulo = anguloBase + Math.sin(tempo * 0.085) * 0.28;
        saida.dirX = Math.cos(angulo);
        saida.dirZ = Math.sin(angulo);

        // Temporizador orgânico de rajadas mais fortes
        if (duracaoRajada > 0) {
            duracaoRajada -= dt;
            if (duracaoRajada <= 0) {
                rajadaAlvo = 0;
            }
        } else {
            tempoProximaRajada -= dt;
            if (tempoProximaRajada <= 0) {
                dispararRajada(0.85 + (Math.cos(tempo * 2.3) * 0.5 + 0.5) * 0.15);
            }
        }

        // Subida mais rápida da rajada e descida elástica mais suave
        const taxa = rajadaAlvo > rajadaAtual ? 2.4 : 0.95;
        rajadaAtual += (rajadaAlvo - rajadaAtual) * Math.min(1, dt * taxa);

        // Sinaliza 1 único frame de pico quando a rajada passa de 0.62 para soltar folhinhas de 1-2 árvores
        if (!disparouPicoNestaRajada && rajadaAtual > 0.62 && rajadaAlvo > 0.5) {
            disparouPicoNestaRajada = true;
            saida.picoRajada = true;
        }

        // Brisa constante com micro-ondulação + rajada somada
        const brisa = 0.26 + 0.14 * (Math.sin(tempo * 0.9) * 0.5 + 0.5);
        const intensidadeTotal = Math.min(1.35, brisa + rajadaAtual * 0.85);

        saida.ativo = true;
        saida.rajada = rajadaAtual;
        saida.forcaAtual = intensidadeTotal * estado.forca;
        return saida;
    }

    return { estado, atualizar, dispararRajada };
}
