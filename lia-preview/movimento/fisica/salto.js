// Compare support surfaces, not the apex of the ballistic arc.
const minimumDrop = .08;
const impulsoMinimoRolamento = 1.15;
const duration = .88;
const gravity = 19.5;

export const alturaSegundoPuloPadrao = .60;

export function criarSalto(player, position, floor, burst) {
    let launchHeight = 0;
    let elapsed = duration;
    let firstImpulse = 0;
    let jumps = 0;
    let ratio = alturaSegundoPuloPadrao;

    function reset() {
        elapsed = duration;
        jumps = 0;
        burst.reset();
        player.velocityY = 0;
        player.isGrounded = true;
    }

    function jump() {
        if (elapsed < duration) return;
        if (player.isGrounded) {
            launchHeight = floor(position.x, position.z);
            const speed = Math.hypot(player.velocityX, player.velocityZ);
            const sprint = BABYLON.Scalar.Clamp((speed-player.walkSpeed)/(player.runSpeed-player.walkSpeed),0,1);
            firstImpulse = BABYLON.Scalar.Lerp(6.35,7.25,sprint);
            player.velocityY = firstImpulse;
            player.isGrounded = false;
            jumps = 1;
        } else if (jumps === 1) {
            // Ballistic height is proportional to the square of launch speed.
            player.velocityY = firstImpulse * Math.sqrt(ratio);
            jumps = 2;
        } else {
            return;
        }
        burst.start(position);
    }

    function avancarRolamento(dt, velocidadeDesejada) {
        // Let landing momentum carry through the tuck. Brake harder during recovery
        // so releasing the input finishes the roll and settles into idle.
        const resposta = velocidadeDesejada > 0 ? 4.5 : elapsed < duration*.65 ? 3.4 : 10;
        player.currentSpeed += (velocidadeDesejada - player.currentSpeed) * -Math.expm1(-dt * resposta);
        if (!velocidadeDesejada && player.currentSpeed < .06) player.currentSpeed = 0;
    }

    function update(dt) {
        burst.update(dt);
        elapsed = Math.min(duration, elapsed + dt);
        if (player.isGrounded) return;
        position.y += (player.velocityY - .5 * gravity * dt) * dt;
        player.velocityY -= gravity * dt;
        const surface = floor(position.x, position.z);
        if (position.y > surface || player.velocityY >= 0) return;
        position.y = surface;
        player.velocityY = 0;
        player.isGrounded = true;
        const impulso = Math.hypot(player.velocityX, player.velocityZ);
        const pedeRolamento = jumps === 2 || launchHeight - surface >= minimumDrop;
        if (pedeRolamento && impulso >= impulsoMinimoRolamento) {
            elapsed = 0;
            player.currentSpeed = impulso;
        }
        jumps = 0;
    }

    return {
        jump, reset, update, avancarRolamento,
        set alturaSegundoPulo(value) { ratio = value; },
        get numeroPulos() { return jumps; },
        get roll() { return elapsed < duration ? elapsed / duration : null; }
    };
}
