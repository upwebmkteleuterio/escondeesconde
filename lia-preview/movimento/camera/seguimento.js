const intervaloManual = .55;
const pausaNaMudanca = .18;
const anguloParaNovaDirecao = 14 * Math.PI / 180;
const toleranciaDoJoystick = 4 * Math.PI / 180;
const limiteAngular = Math.PI;

export function criarSeguimento(camera, diferencaAngular) {
    let referencia = camera.yaw;
    let comandoAnterior = null;
    let emMovimento = false;
    let anguloDoComando = 0;
    let aguardarAte = -Infinity;

    function resetar() {
        referencia = camera.yaw;
        comandoAnterior = null;
        emMovimento = false;
        aguardarAte = -Infinity;
        camera.lastManualLookTime = -Infinity;
    }

    function direcao(x, y, movimento, comando, controleManual, agora) {
        const angulo = Math.atan2(x, y);
        const analogico = comando === null;
        const mudanca = Math.abs(diferencaAngular(anguloDoComando, angulo));
        const novaEntrada = !emMovimento || comando !== comandoAnterior;

        if (!movimento || controleManual) {
            referencia = camera.yaw;
            anguloDoComando = angulo;
            aguardarAte = -Infinity;
        } else if (novaEntrada || (analogico && agora >= aguardarAte && mudanca >= anguloParaNovaDirecao)) {
            // Uma nova direção usa a vista atual como referência. Ao girar
            // automaticamente, a câmera não altera a trajetória já escolhida.
            referencia = camera.yaw;
            anguloDoComando = angulo;
            aguardarAte = agora + pausaNaMudanca;
            camera.targetYaw = camera.yaw;
        } else if (analogico && agora < aguardarAte && mudanca >= toleranciaDoJoystick) {
            // Durante uma curva contínua, espere o polegar estabilizar.
            anguloDoComando = angulo;
            aguardarAte = agora + pausaNaMudanca;
        }

        emMovimento = movimento;
        comandoAnterior = comando;
        return referencia + angulo;
    }

    function temControleManual(agora, arrastando) {
        return arrastando || agora - camera.lastManualLookTime < intervaloManual;
    }

    function atualizar(dt, direcaoLia, correndo, agora) {
        if (agora < aguardarAte) return;
        const taxa = camera.curveAutoAlignStrength * (correndo ? 2.1 : 1.5);
        const erro = diferencaAngular(camera.targetYaw, direcaoLia);
        const passo = erro * -Math.expm1(-taxa * dt);
        camera.targetYaw += Math.max(-limiteAngular * dt, Math.min(limiteAngular * dt, passo));
    }

    return { resetar, direcao, temControleManual, atualizar };
}
