/**
 * Relógio Sincronizado por Timestamp Real — HIDEFALL.
 *
 * Padrão de estúdio multiplayer:
 * - Física/colisão continuam usando `dt` travado (<= 0.05s) para nunca atravessar paredes.
 * - Cronômetro Dia/Noite (7 min), duração de poderes (10s), respawns e temporizadores de partida
 *   usam SEMPRE `agoraMs()` (timestamp real em milissegundos), garantindo que 1 segundo seja
 *   exatamente 1 segundo real a 10 FPS, 15 FPS ou 60 FPS.
 * - No modo online (Supabase Realtime), basta chamar `definirOffsetServidor(offsetMs)` uma vez
 *   ao entrar na sala e `sincronizarInicioPartida(matches.started_at)` para todos os celulares
 *   ficarem perfeitamente sincronizados sem enviar pacotes a cada segundo.
 */

let offsetServidorMs = 0;

export function agoraMs() {
    return Date.now() + offsetServidorMs;
}

export function definirOffsetServidor(novoOffsetMs) {
    if (Number.isFinite(novoOffsetMs)) {
        offsetServidorMs = novoOffsetMs;
    }
}

export function obterOffsetServidor() {
    return offsetServidorMs;
}
