import assert from 'node:assert/strict';
import test from 'node:test';
import {
    criarRelogioSimulacao,
    MAX_PASSOS_POR_QUADRO,
    SIMULACAO_HZ,
} from '../src/game/engine/relogioSimulacao.ts';

test('mantém o avanço em cinco segundos com frequências de renderização diferentes', () => {
    for (const fps of [144, 60, 30, 20, 15, 10]) {
        const relogio = criarRelogioSimulacao();
        let distancia = 0;
        let passos = 0;

        for (let quadro = 0; quadro < fps * 5; quadro++) {
            relogio.avancar(1 / fps, dt => {
                assert.equal(dt, 1 / SIMULACAO_HZ);
                distancia += 5 * dt;
                passos++;
            });
        }

        assert.equal(passos, 5 * SIMULACAO_HZ, `passos a ${fps} FPS`);
        assert.ok(Math.abs(distancia - 25) < 1e-9, `distância a ${fps} FPS`);
    }
});

test('preserva as frações de passo entre quadros irregulares', () => {
    const relogio = criarRelogioSimulacao();
    let passos = 0;
    const simular = () => passos++;
    const dt = 1 / SIMULACAO_HZ;

    assert.equal(relogio.avancar(dt * 0.5, simular), 0.5);
    assert.equal(passos, 0);
    assert.ok(Math.abs(relogio.avancar(dt * 4.75, simular) - 0.25) < 1e-9);
    assert.equal(passos, 5);
});

test('limita a recuperação e descarta frações anteriores ao reiniciar', () => {
    const relogio = criarRelogioSimulacao();
    let passos = 0;
    const simular = () => passos++;
    const dt = 1 / SIMULACAO_HZ;

    assert.ok(relogio.avancar(30, simular) < 1e-9);
    assert.equal(passos, MAX_PASSOS_POR_QUADRO);
    relogio.avancar(dt * 0.75, simular);
    relogio.resetar();
    assert.equal(relogio.avancar(dt * 0.25, simular), 0.25);
    assert.equal(passos, MAX_PASSOS_POR_QUADRO);
});
