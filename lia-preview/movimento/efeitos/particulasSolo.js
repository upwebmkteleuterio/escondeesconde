// Módulo global reutilizável de Partículas de Solo para TODOS os personagens (Lia, futuros personagens, bots e Multiplayer):
// 1. Fumacinha leve saindo do tênis ao deslizar após aterrissar de 1 ou 2 pulos (apenas em concreto/asfalto/calçada).
// 2. Filetinhos sutis de grama pulando atrás do tênis ao CORRER dentro da grama (nunca andando) e ao deslizar na grama após pulo.
// Tudo usa pools fixos de malhas recicláveis (zero alocação por frame, super leve no celular).

function criarTexturaFumaca(scene) {
    const tex = new BABYLON.DynamicTexture('solo_fumaca_tex', 64, scene, true);
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, 64, 64);
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    g.addColorStop(0.0, 'rgba(236, 240, 244, 0.56)');
    g.addColorStop(0.45, 'rgba(224, 229, 235, 0.28)');
    g.addColorStop(1.0, 'rgba(220, 226, 232, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    tex.hasAlpha = true;
    tex.update(true);
    return tex;
}

export function criarParticulasSolo(scene) {
    const { MeshBuilder, StandardMaterial, Color3, Mesh } = BABYLON;

    // === POOL 1: FUMACINHA LEVE DO TÊNIS (concreto / asfalto / calçada) ===
    const fumacaTex = criarTexturaFumaca(scene);
    const matFumaca = new StandardMaterial('mat_solo_fumaca', scene);
    matFumaca.diffuseTexture = fumacaTex;
    matFumaca.useAlphaFromDiffuseTexture = true;
    matFumaca.diffuseColor = Color3.White();
    matFumaca.emissiveColor = new Color3(0.18, 0.19, 0.21);
    matFumaca.specularColor = Color3.Black();
    matFumaca.backFaceCulling = false;
    matFumaca.disableDepthWrite = true;
    // Sem freeze para suportar fade suave individual via mesh.visibility

    const poolFumaca = [];
    for (let i = 0; i < 18; i++) {
        const m = MeshBuilder.CreatePlane(`solo_fumaca_${i}`, { size: 0.24 }, scene);
        m.material = matFumaca;
        m.billboardMode = Mesh.BILLBOARDMODE_ALL;
        m.isPickable = false;
        m.receiveShadows = false;
        m.alwaysSelectAsActiveMesh = true;
        m.visibility = 1;
        m.setEnabled(false);
        poolFumaca.push({
            mesh: m,
            ativa: false,
            idade: 0,
            vida: 0.42,
            vx: 0, vy: 0, vz: 0,
            escalaIni: 0.55,
            escalaFim: 1.45,
        });
    }
    let idxFumaca = 0;

    // === POOL 2: FILETINHOS FINOS DE GRAMA + LEVE TERRA MARROM (correndo ou deslizando na grama) ===
    const matGramaClara = new StandardMaterial('mat_filete_grama_clara', scene);
    matGramaClara.diffuseColor = Color3.FromHexString('#88b346').scale(0.68);
    matGramaClara.specularColor = Color3.Black();
    matGramaClara.freeze();

    const matGramaMedia = new StandardMaterial('mat_filete_grama_media', scene);
    matGramaMedia.diffuseColor = Color3.FromHexString('#548236').scale(0.66);
    matGramaMedia.specularColor = Color3.Black();
    matGramaMedia.freeze();

    const matTerra = new StandardMaterial('mat_terra_grama', scene);
    matTerra.diffuseColor = Color3.FromHexString('#6e5239').scale(0.62);
    matTerra.specularColor = Color3.Black();
    matTerra.freeze();

    const poolGrama = [];
    for (let i = 0; i < 44; i++) {
        // ~25% grãozinhos sutis de terra marrom, ~75% filetinhos finos de grama em 2 tons de verde
        const ehTerra = i % 4 === 3;
        const m = ehTerra
            ? MeshBuilder.CreateBox(`solo_terra_${i}`, { width: 0.022, height: 0.020, depth: 0.020 }, scene)
            : MeshBuilder.CreateBox(`solo_grama_${i}`, { width: 0.011, height: 0.072, depth: 0.007 }, scene);
        m.material = ehTerra ? matTerra : (i % 2 === 0 ? matGramaClara : matGramaMedia);
        m.isPickable = false;
        m.receiveShadows = false;
        m.alwaysSelectAsActiveMesh = true;
        m.setEnabled(false);
        poolGrama.push({
            mesh: m,
            ativa: false,
            idade: 0,
            vida: 0.44,
            baseY: 0,
            vx: 0, vy: 0, vz: 0,
            rx: 0, ry: 0, rz: 0,
        });
    }
    let idxGrama = 0;

    // Semente simples para variação natural sem alocar nada
    let rng = 54321;
    const rand = () => {
        rng = (rng * 16807) % 2147483647;
        return (rng - 1) / 2147483646;
    };

    function emitirFumaca(pos, dirX, dirZ, qtd = 2) {
        for (let i = 0; i < qtd; i++) {
            const p = poolFumaca[idxFumaca];
            idxFumaca = (idxFumaca + 1) % poolFumaca.length;
            const lat = (rand() - 0.5) * 0.24;
            const tras = 0.08 + rand() * 0.14;
            p.ativa = true;
            p.idade = 0;
            p.vida = 0.36 + rand() * 0.14;
            p.escalaIni = 0.46 + rand() * 0.18;
            p.escalaFim = 1.25 + rand() * 0.40;
            p.vx = -dirX * (0.35 + rand() * 0.35) + (-dirZ) * lat * 1.4;
            p.vy = 0.24 + rand() * 0.22;
            p.vz = -dirZ * (0.35 + rand() * 0.35) + dirX * lat * 1.4;
            p.mesh.position.set(
                pos.x - dirX * tras + (-dirZ) * lat,
                pos.y + 0.06 + rand() * 0.04,
                pos.z - dirZ * tras + dirX * lat
            );
            p.mesh.scaling.set(p.escalaIni, p.escalaIni, p.escalaIni);
            p.mesh.visibility = 0.80;
            p.mesh.setEnabled(true);
        }
    }

    function emitirGrama(pos, dirX, dirZ, qtd = 4, forca = 1.0) {
        for (let i = 0; i < qtd; i++) {
            const p = poolGrama[idxGrama];
            idxGrama = (idxGrama + 1) % poolGrama.length;
            const lat = (rand() - 0.5) * 0.30;
            const tras = 0.05 + rand() * 0.15;
            p.ativa = true;
            p.idade = 0;
            p.vida = 0.34 + rand() * 0.18;
            p.baseY = pos.y;
            p.vx = -dirX * (0.65 + rand() * 0.70) * forca + (-dirZ) * (rand() - 0.5) * 0.80;
            p.vy = (0.78 + rand() * 0.65) * forca;
            p.vz = -dirZ * (0.65 + rand() * 0.70) * forca + dirX * (rand() - 0.5) * 0.80;
            p.rx = (rand() - 0.5) * 16;
            p.ry = (rand() - 0.5) * 12;
            p.rz = (rand() - 0.5) * 16;
            p.mesh.position.set(
                pos.x - dirX * tras + (-dirZ) * lat,
                pos.y + 0.04 + rand() * 0.04,
                pos.z - dirZ * tras + dirX * lat
            );
            p.mesh.rotation.set(rand() * 3.14, rand() * 3.14, rand() * 3.14);
            const esc = 0.72 + rand() * 0.50;
            p.mesh.scaling.set(esc, esc, esc);
            p.mesh.setEnabled(true);
        }
    }

    // Estado individual por personagem (suporta Lia, novos personagens, bots e jogadores remotos!)
    const estados = new Map();

    function obterEstado(id) {
        let st = estados.get(id);
        if (!st) {
            st = { estavaNoChao: true, estavaRolando: false, tempoDeslize: 0, timerPasso: 0, timerFumaca: 0 };
            estados.set(id, st);
        }
        return st;
    }

    /**
     * Atualiza emissão de partículas de solo para qualquer personagem.
     * - Em 1 pulo: dispara na leve patinada/escorregada em pé logo após aterrissar andando/correndo.
     * - Em 2 pulos (cambalhota): NÃO solta fumaça durante o giro; dispara na escorregada em pé logo ao levantar da cambalhota!
     */
    function atualizarPersonagem(id, dt, pos, velX, velZ, noChao, correndo, rolando, tipoPiso = 'concreto') {
        const st = obterEstado(id);
        const velHoriz = Math.hypot(velX, velZ);
        const dirX = velHoriz > 0.05 ? velX / velHoriz : 0;
        const dirZ = velHoriz > 0.05 ? velZ / velHoriz : 0;

        // Gatilho 1: aterrissou em pé de 1 pulo mantendo movimento para frente (patinada de pouso)
        const pousoEmPe = !st.estavaNoChao && noChao && !rolando && velHoriz > 0.65;
        // Gatilho 2: terminou a cambalhota do 2º pulo e levantou deslizando para frente
        const levantouDoGiro = st.estavaRolando && !rolando && noChao && velHoriz > 0.65;

        if (pousoEmPe || levantouDoGiro) {
            st.tempoDeslize = 0.24;
            st.timerFumaca = 0;
            if (tipoPiso === 'grama') {
                emitirGrama(pos, dirX, dirZ, 6, 1.0);
            } else {
                emitirFumaca(pos, dirX, dirZ, 2);
            }
        }
        st.estavaNoChao = noChao;
        st.estavaRolando = rolando;

        if (!noChao || rolando) {
            st.tempoDeslize = 0;
            return;
        }

        // 1. Durante a leve patinada/escorregada em pé
        if (st.tempoDeslize > 0) {
            st.tempoDeslize = Math.max(0, st.tempoDeslize - dt);
            st.timerFumaca -= dt;
            if (st.timerFumaca <= 0 && velHoriz > 0.55) {
                st.timerFumaca = 0.08;
                if (tipoPiso === 'grama') {
                    emitirGrama(pos, dirX, dirZ, 3, 0.9);
                } else {
                    emitirFumaca(pos, dirX, dirZ, 1);
                }
            }
        }

        // 2. Correndo dentro da grama (nunca andando!) -> filetinhos finos de grama + terra no ritmo dos passos
        if (tipoPiso === 'grama' && correndo && velHoriz > 2.35) {
            st.timerPasso -= dt;
            if (st.timerPasso <= 0) {
                st.timerPasso = 0.135;
                emitirGrama(pos, dirX, dirZ, 4, 0.88);
            }
        } else {
            st.timerPasso = Math.min(st.timerPasso, 0.05);
        }
    }

    function atualizar(dt) {
        // Atualiza fumacinhas
        for (let i = 0; i < poolFumaca.length; i++) {
            const p = poolFumaca[i];
            if (!p.ativa) continue;
            p.idade += dt;
            const t = p.idade / p.vida;
            if (t >= 1) {
                p.ativa = false;
                p.mesh.setEnabled(false);
                continue;
            }
            p.vx *= Math.exp(-3.2 * dt);
            p.vz *= Math.exp(-3.2 * dt);
            p.mesh.position.x += p.vx * dt;
            p.mesh.position.y += p.vy * dt;
            p.mesh.position.z += p.vz * dt;
            const esc = p.escalaIni + (p.escalaFim - p.escalaIni) * t;
            p.mesh.scaling.set(esc, esc, esc);
            p.mesh.visibility = (1 - t) * (1 - t) * 0.82;
        }

        // Atualiza filetinhos de grama
        for (let i = 0; i < poolGrama.length; i++) {
            const p = poolGrama[i];
            if (!p.ativa) continue;
            p.idade += dt;
            if (p.idade >= p.vida || (p.idade > 0.12 && p.mesh.position.y <= p.baseY + 0.01)) {
                p.ativa = false;
                p.mesh.setEnabled(false);
                continue;
            }
            p.vy -= 4.8 * dt;
            p.mesh.position.x += p.vx * dt;
            p.mesh.position.y += p.vy * dt;
            p.mesh.position.z += p.vz * dt;
            p.mesh.rotation.x += p.rx * dt;
            p.mesh.rotation.y += p.ry * dt;
            p.mesh.rotation.z += p.rz * dt;
        }
    }

    function reset() {
        estados.clear();
        for (const p of poolFumaca) { p.ativa = false; p.mesh.setEnabled(false); }
        for (const p of poolGrama) { p.ativa = false; p.mesh.setEnabled(false); }
    }

    return { atualizarPersonagem, atualizar, reset };
}
