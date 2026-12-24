// Compare support surfaces, not the apex of the ballistic arc.
const minimumDrop = .08;
const duration = .88;
const gravity = 19.5;

export function criarSalto(player, position, floor, burst) {
    let launchHeight = 0;
    let elapsed = duration;
    let entrySpeed = 0;

    function reset() {
        elapsed = duration;
        burst.reset();
        player.velocityY = 0;
        player.isGrounded = true;
    }

    function jump() {
        if (!player.isGrounded || elapsed < duration) return;
        launchHeight = floor(position.x, position.z);
        const speed = Math.hypot(player.velocityX, player.velocityZ);
        const sprint = BABYLON.Scalar.Clamp((speed-player.walkSpeed)/(player.runSpeed-player.walkSpeed),0,1);
        player.velocityY = BABYLON.Scalar.Lerp(6.35,7.25,sprint);
        player.isGrounded = false;
        burst.start(position);
    }

    function update(dt) {
        burst.update(dt);
        if (elapsed < duration) {
            elapsed = Math.min(duration, elapsed + dt);
            const t = elapsed / duration;
            player.currentSpeed = entrySpeed * (1 - t*t);
        }
        if (player.isGrounded) return;
        position.y += (player.velocityY - .5 * gravity * dt) * dt;
        player.velocityY -= gravity * dt;
        const surface = floor(position.x, position.z);
        if (position.y > surface || player.velocityY >= 0) return;
        position.y = surface;
        player.velocityY = 0;
        player.isGrounded = true;
        if (launchHeight - surface >= minimumDrop) {
            elapsed = 0;
            entrySpeed = BABYLON.Scalar.Clamp(Math.hypot(player.velocityX, player.velocityZ), 2.3, 3.6);
        }
    }

    return { jump, reset, update, get roll() { return elapsed < duration ? elapsed / duration : null; } };
}
