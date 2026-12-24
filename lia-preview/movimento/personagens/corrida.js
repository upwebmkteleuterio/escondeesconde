const padrao = { velocidade: 4.1, ritmo: 100, inclinacao: 0, bracos: 100 };
export const corrida = { ...padrao };

export function configurarCorrida(player, salvar) {
    const painel = document.querySelector('#runSettingsPanel');
    const campos = [
        ['velocidade','Velocidade',3.2,6,.05,' m/s'],
        ['ritmo','Ritmo das passadas',85,115,1,'%'],
        ['inclinacao','Inclinação extra do tronco',-8,12,1,'°'],
        ['bracos','Balanço dos braços',65,135,1,'%']
    ];
    const controles = campos.map(([key,nome,min,max,step,unidade]) => {
        const label = document.createElement('label');
        label.className = 'block text-xs';
        label.innerHTML = `<span class="flex justify-between">${nome}<output class="text-sky-200"></output></span>
            <input type="range" aria-label="${nome}" id="run-${key}" min="${min}" max="${max}" step="${step}">`;
        painel.insertBefore(label,painel.lastElementChild);
        const input = label.querySelector('input');
        function aplicar() {
            corrida[key] = input.valueAsNumber;
            label.querySelector('output').value = input.value.replace('.',',') + unidade;
            player.runSpeed = corrida.velocidade;
            if (player.isRunningMode) player.moveSpeed = player.runSpeed;
        }
        input.oninput = () => { aplicar(); salvar(); };
        return valores => {
            input.value = Number.isFinite(valores?.[key]) ? valores[key] : padrao[key];
            aplicar();
        };
    });
    const carregar = valores => controles.forEach(fn => fn(valores));
    painel.querySelector('button').onclick = () => { carregar(); salvar(); };
    carregar();
    return carregar;
}

// Additive adjustments to the sampled run pose. Keep the gaze level.
export function ajustarCorrida(joints, peso) {
    const { Quaternion: Q, Axis } = BABYLON;
    const angulo = corrida.inclinacao * peso * Math.PI / 180;
    const girar = (nome, rad) => {
        const bone = joints.get(nome);
        bone.rotationQuaternion = Q.RotationAxis(Axis.X,rad).multiply(bone.rotationQuaternion);
    };
    girar('Spine',angulo);
    girar('Head',-angulo);
    const frente = joints.get('ArmL').rotationQuaternion.toEulerAngles().x;
    const tras = joints.get('ArmR').rotationQuaternion.toEulerAngles().x;
    const delta = (frente-tras)*.5*(corrida.bracos/100-1)*peso;
    girar('ArmL',delta);
    girar('ArmR',-delta);
}
