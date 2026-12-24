const intervaloManual = .55;
const limiteAngular = Math.PI;

export function criarSeguimento(camera, diferencaAngular) {
    let referencia = camera.yaw;
    let comandoAnterior = null;
    let emMovimento = false;

    function resetar() {
        referencia = camera.yaw;
        comandoAnterior = null;
        emMovimento = false;
        camera.lastManualLookTime = -Infinity;
    }

    function direcao(x, y, movimento, comando, controleManual) {
        // Rotating the camera automatically must not rotate a held direction.
        // Start a new reference when the keyboard direction changes or manual look takes over.
        if (!movimento || !emMovimento || comando !== comandoAnterior || controleManual) {
            referencia = camera.yaw;
        }
        emMovimento = movimento;
        comandoAnterior = comando;
        return referencia + Math.atan2(x,y);
    }

    function temControleManual(agora, arrastando) {
        return arrastando || agora - camera.lastManualLookTime < intervaloManual;
    }

    function atualizar(dt, direcaoLia, correndo) {
        const taxa = camera.curveAutoAlignStrength * (correndo ? 2.1 : 1.5);
        const erro = diferencaAngular(camera.targetYaw, direcaoLia);
        const passo = erro * -Math.expm1(-taxa * dt);
        camera.targetYaw += Math.max(-limiteAngular * dt, Math.min(limiteAngular * dt, passo));
    }

    return { resetar, direcao, temControleManual, atualizar };
}
