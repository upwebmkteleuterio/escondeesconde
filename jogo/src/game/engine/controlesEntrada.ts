/**
 * Módulo de Controles Multi-Touch (Mobile) + Teclado/Mouse (PC) + Salto.
 * Extraído fielmente da Seção 5 de camera.html, com limpeza completa (`dispose`)
 * de todos os event listeners globais para zero memory leak ao trocar de tela.
 */

export interface ContextoControles {
    canvas: HTMLCanvasElement;
    camConfig: any;
    playerState: any;
    seguimento: any;
    lerAnalogico: (nx: number, ny: number, correndo: boolean) => { x: number; y: number; correndo: boolean };
    salto: any;
    alturaSegundoPuloPadrao: number;
    podePular?: () => boolean;
}

export interface ControladorEntrada {
    joyInput: {
        x: number;
        y: number;
        correndo: boolean;
        active: boolean;
        pointerId: number | null;
        startX: number;
        startY: number;
        raio: number;
    };
    lookInput: {
        active: boolean;
        pointerId: number | null;
        lastX: number;
        lastY: number;
    };
    keyState: Record<string, boolean>;
    setPlayerSprintingState: (active: boolean) => void;
    limparEntrada: () => void;
    aplicarAlturaDoPulo: () => void;
    restaurarAlturaDoPulo: () => void;
    dispose: () => void;
}

export function criarControlesEntrada(ctx: ContextoControles): ControladorEntrada {
    const { canvas, camConfig, playerState, seguimento, lerAnalogico, salto, alturaSegundoPuloPadrao } = ctx;

    const joyInput = {
        x: 0,
        y: 0,
        correndo: false,
        active: false,
        pointerId: null as number | null,
        startX: 0,
        startY: 0,
        raio: 1,
    };
    const lookInput = {
        active: false,
        pointerId: null as number | null,
        lastX: 0,
        lastY: 0,
    };
    const keyState: Record<string, boolean> = {};

    const rightTouchZone = document.getElementById('rightTouchZone');
    const joystickBase = document.getElementById('joystickBase');
    const joystickStick = document.getElementById('joystickStick');
    const jumpBtn = document.getElementById('jumpBtn');
    const alturaPuloSlider = document.getElementById('alturaPuloSlider') as HTMLInputElement | null;
    const alturaPuloValue = document.getElementById('alturaPuloValue') as HTMLOutputElement | null;
    const resetRunBtn = document.querySelector<HTMLButtonElement>('#runSettingsPanel button');

    function setPlayerSprintingState(active: boolean) {
        playerState.isRunningMode = active;
        playerState.moveSpeed = active ? playerState.runSpeed : playerState.walkSpeed;
    }

    function updateJoystickVisual(dx: number, dy: number) {
        const maxRadius = joyInput.raio;
        const dist = Math.hypot(dx, dy);
        const clamped = Math.min(dist, maxRadius);
        const angle = Math.atan2(dy, dx);
        const sx = Math.cos(angle) * clamped;
        const sy = Math.sin(angle) * clamped;
        if (joystickStick) joystickStick.style.transform = `translate(${sx}px, ${sy}px)`;
        const entrada = lerAnalogico(sx / maxRadius, -sy / maxRadius, joyInput.correndo);
        joyInput.x = entrada.x;
        joyInput.y = entrada.y;
        if (joyInput.correndo !== entrada.correndo) {
            joyInput.correndo = entrada.correndo;
            joystickBase?.classList.toggle('em-corrida', entrada.correndo);
        }
    }

    const aoTocarJoystick = (e: PointerEvent) => {
        e.stopPropagation();
        if (joyInput.active || !joystickBase) return;
        joyInput.active = true;
        joyInput.pointerId = e.pointerId;
        const rect = joystickBase.getBoundingClientRect();
        joyInput.startX = rect.left + rect.width / 2;
        joyInput.startY = rect.top + rect.height / 2;
        joyInput.raio = Math.max(1, rect.width / 2 - joystickBase.clientLeft / 2);
        updateJoystickVisual(e.clientX - joyInput.startX, e.clientY - joyInput.startY);
    };
    joystickBase?.addEventListener('pointerdown', aoTocarJoystick);

    const aoMoverPonteiro = (e: PointerEvent) => {
        if (joyInput.active && e.pointerId === joyInput.pointerId) {
            updateJoystickVisual(e.clientX - joyInput.startX, e.clientY - joyInput.startY);
        }
        if (document.pointerLockElement !== canvas && lookInput.active && e.pointerId === lookInput.pointerId) {
            const dx = e.clientX - lookInput.lastX;
            const dy = e.clientY - lookInput.lastY;
            lookInput.lastX = e.clientX;
            lookInput.lastY = e.clientY;
            if (!dx && !dy) return;
            seguimento.registrarOlhar(performance.now() * 0.001);
            camConfig.targetYaw += dx * 0.0085;
            camConfig.targetPitch = Math.max(-0.55, Math.min(1.18, camConfig.targetPitch + dy * 0.0065));
        }
    };
    window.addEventListener('pointermove', aoMoverPonteiro);

    const aoClicarCanvas = async (event: MouseEvent) => {
        if ((event as PointerEvent).pointerType !== 'mouse' || document.pointerLockElement === canvas) return;
        try {
            await canvas.requestPointerLock();
        } catch {
            // Arraste continua disponível quando Pointer Lock é restrito
        }
    };
    canvas.addEventListener('click', aoClicarCanvas);

    const aoMoverMouseLock = (event: MouseEvent) => {
        if (document.pointerLockElement !== canvas || (!event.movementX && !event.movementY)) return;
        seguimento.registrarOlhar(performance.now() * 0.001);
        camConfig.targetYaw += event.movementX * 0.0085;
        camConfig.targetPitch = Math.max(-0.55, Math.min(1.18, camConfig.targetPitch + event.movementY * 0.0065));
    };
    document.addEventListener('mousemove', aoMoverMouseLock);

    const releasePointer = (e: { pointerId: number }) => {
        if (joyInput.active && e.pointerId === joyInput.pointerId) {
            joyInput.active = false;
            joyInput.pointerId = null;
            updateJoystickVisual(0, 0);
        }
        if (lookInput.active && e.pointerId === lookInput.pointerId) {
            seguimento.registrarOlhar(performance.now() * 0.001);
            lookInput.active = false;
            lookInput.pointerId = null;
        }
    };
    window.addEventListener('pointerup', releasePointer);
    window.addEventListener('pointercancel', releasePointer);

    const aoTocarZonaDireita = (e: PointerEvent) => {
        if ((e.target as HTMLElement | null)?.closest('#jumpBtn, [data-power-slot]')) return;
        if (lookInput.active || e.pointerId === joyInput.pointerId) return;
        lookInput.active = true;
        lookInput.pointerId = e.pointerId;
        lookInput.lastX = e.clientX;
        lookInput.lastY = e.clientY;
    };
    rightTouchZone?.addEventListener('pointerdown', aoTocarZonaDireita);

    const aoTocarCanvas = (e: PointerEvent) => {
        if (lookInput.active || e.pointerId === joyInput.pointerId) return;
        lookInput.active = true;
        lookInput.pointerId = e.pointerId;
        lookInput.lastX = e.clientX;
        lookInput.lastY = e.clientY;
    };
    canvas.addEventListener('pointerdown', aoTocarCanvas);

    const triggerJump = () => {
        if (ctx.podePular && !ctx.podePular()) return;
        salto.jump();
    };

    function aplicarAlturaDoPulo() {
        if (!alturaPuloSlider) return;
        salto.alturaSegundoPulo = alturaPuloSlider.valueAsNumber / 100;
        if (alturaPuloValue) alturaPuloValue.value = `${alturaPuloSlider.value}%`;
    }

    function restaurarAlturaDoPulo() {
        if (!alturaPuloSlider) return;
        alturaPuloSlider.value = String(alturaSegundoPuloPadrao * 100);
        aplicarAlturaDoPulo();
    }

    restaurarAlturaDoPulo();
    alturaPuloSlider?.addEventListener('input', aplicarAlturaDoPulo);
    resetRunBtn?.addEventListener('click', restaurarAlturaDoPulo);

    const aoTocarPulo = (e: PointerEvent) => {
        e.stopPropagation();
        triggerJump();
    };
    jumpBtn?.addEventListener('pointerdown', aoTocarPulo);

    const aoPerderFoco = () => {
        for (const key of Object.keys(keyState)) keyState[key] = false;
        for (const pointerId of [joyInput.pointerId, lookInput.pointerId]) {
            if (pointerId !== null) releasePointer({ pointerId });
        }
        setPlayerSprintingState(false);
    };
    window.addEventListener('blur', aoPerderFoco);

    const aoKeyDown = (e: KeyboardEvent) => {
        if ((e.target as HTMLElement | null)?.closest('input, textarea, button, a')) return;
        keyState[e.code] = true;
        if (e.code === 'Space') {
            e.preventDefault();
            if (!e.repeat) triggerJump();
        }
    };
    const aoKeyUp = (e: KeyboardEvent) => {
        keyState[e.code] = false;
    };
    window.addEventListener('keydown', aoKeyDown);
    window.addEventListener('keyup', aoKeyUp);

    return {
        joyInput,
        lookInput,
        keyState,
        setPlayerSprintingState,
        limparEntrada: aoPerderFoco,
        aplicarAlturaDoPulo,
        restaurarAlturaDoPulo,
        dispose: () => {
            joystickBase?.removeEventListener('pointerdown', aoTocarJoystick);
            window.removeEventListener('pointermove', aoMoverPonteiro);
            canvas.removeEventListener('click', aoClicarCanvas);
            document.removeEventListener('mousemove', aoMoverMouseLock);
            window.removeEventListener('pointerup', releasePointer);
            window.removeEventListener('pointercancel', releasePointer);
            rightTouchZone?.removeEventListener('pointerdown', aoTocarZonaDireita);
            canvas.removeEventListener('pointerdown', aoTocarCanvas);
            alturaPuloSlider?.removeEventListener('input', aplicarAlturaDoPulo);
            resetRunBtn?.removeEventListener('click', restaurarAlturaDoPulo);
            jumpBtn?.removeEventListener('pointerdown', aoTocarPulo);
            window.removeEventListener('blur', aoPerderFoco);
            window.removeEventListener('keydown', aoKeyDown);
            window.removeEventListener('keyup', aoKeyUp);
            if (document.pointerLockElement === canvas) {
                document.exitPointerLock?.();
            }
        },
    };
}
