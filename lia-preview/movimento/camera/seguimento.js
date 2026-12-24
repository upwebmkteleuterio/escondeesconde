const pausaDepoisDoOlhar = 1.35;
const limiteLateral = 16 * Math.PI / 180;
const limiteFrontal = 48 * Math.PI / 180;

export function criarSeguimento(camera, diferencaAngular) {
    let giroAutomatico = false;
    let ultimoOlhar = -Infinity;

    function cancelarGiroAutomatico() {
        if (!giroAutomatico) return;
        camera.targetYaw = camera.yaw;
        giroAutomatico = false;
    }

    function resetar() {
        giroAutomatico = false;
        ultimoOlhar = -Infinity;
    }

    function registrarOlhar(agora) {
        cancelarGiroAutomatico();
        ultimoOlhar = agora;
    }

    function temControleManual(agora, arrastando) {
        if (arrastando) registrarOlhar(agora);
        return agora - ultimoOlhar < pausaDepoisDoOlhar;
    }

    function direcao(x, y) {
        return camera.yaw + Math.atan2(x, y);
    }

    function atualizar(dt, direcaoLia, x, y, ativo, controleManual) {
        const frontal = y / (Math.hypot(x, y) || 1);
        if (!ativo || controleManual || frontal < -.15 || camera.curveAutoAlignStrength <= 0) {
            cancelarGiroAutomatico();
            return;
        }

        // A direção segue a câmera atual. Limitar o giro lateral mantém o arco
        // aberto. Frente e diagonais à frente recebem mais assistência.
        const pesoFrontal = Math.max(0, frontal);
        const taxa = camera.curveAutoAlignStrength * (.16 + .85 * pesoFrontal);
        const limite = limiteLateral + (limiteFrontal - limiteLateral) * pesoFrontal;
        const erro = diferencaAngular(camera.targetYaw, direcaoLia);
        if (pesoFrontal < .15 && erro*x < 0) return;
        const passo = erro * -Math.expm1(-taxa * dt);
        camera.targetYaw += Math.max(-limite * dt, Math.min(limite * dt, passo));
        giroAutomatico = true;
    }

    return { resetar, registrarOlhar, direcao, temControleManual, atualizar };
}
