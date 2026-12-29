/**
 * Motor Central de Áudio 2D + 3D Espacial (Web Audio API) — HIDEFALL.
 *
 * - Desbloqueia o AudioContext automaticamente no primeiro toque/clique do jogador (ex.: botão JOGAR).
 * - Pré-carrega AudioBuffers na memória para latência zero em gatilhos 2D (coleta, absorção, ativação).
 * - Suporta fontes 3D espaciais (PannerNode HRTF + bolha de distância) presas a objetos 3D como a Torre do Salve.
 * - Pausa automaticamente quando o celular apaga a tela / aba vai para segundo plano.
 */

export type SomId = 'portal-loop' | 'poder-coleta' | 'poder-absorver' | 'poder-ativar';

const URLS_SONS: Record<SomId, string> = {
    'portal-loop': '/app/sons/portal-loop.mp3',
    'poder-coleta': '/app/sons/poder-coleta.mp3',
    'poder-absorver': '/app/sons/poder-absorver.mp3',
    'poder-ativar': '/app/sons/poder-ativar.mp3',
};

interface FonteEspacialAtiva {
    source: AudioBufferSourceNode;
    panner: PannerNode;
    gain: GainNode;
    x: number;
    y: number;
    z: number;
    ativa: boolean;
}

class HidefallAudioEngine {
    private ctx: AudioContext | null = null;
    private masterGain: GainNode | null = null;
    private buffers = new Map<SomId, AudioBuffer>();
    private carregando = new Map<SomId, Promise<AudioBuffer | null>>();
    private somAtivo = true;
    private listenerRegistrado = false;
    private portalFonte: FonteEspacialAtiva | null = null;
    private portalDesejado: { x: number; y: number; z: number; ativo: boolean } = {
        x: 0,
        y: 0,
        z: 0,
        ativo: false,
    };
    private ouvinteX = 0;
    private ouvinteY = 1.6;
    private ouvinteZ = 0;

    constructor() {
        if (typeof window !== 'undefined') {
            this.registrarDesbloqueioAutomatico();
        }
    }

    private registrarDesbloqueioAutomatico() {
        if (this.listenerRegistrado) return;
        this.listenerRegistrado = true;

        const aoInteragir = () => {
            this.desbloquear();
        };
        window.addEventListener('pointerdown', aoInteragir, { passive: true });
        window.addEventListener('touchstart', aoInteragir, { passive: true });
        window.addEventListener('keydown', aoInteragir, { passive: true });

        document.addEventListener('visibilitychange', () => {
            if (!this.ctx) return;
            if (document.hidden) {
                if (this.ctx.state === 'running') {
                    this.ctx.suspend().catch(() => {});
                }
            } else if (this.somAtivo && this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
        });
    }

    private garantirContexto(): AudioContext | null {
        if (typeof window === 'undefined') return null;
        if (!this.ctx) {
            const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            if (!Ctx) return null;
            this.ctx = new Ctx();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = this.somAtivo ? 1 : 0;
            this.masterGain.connect(this.ctx.destination);
        }
        return this.ctx;
    }

    /**
     * Chama no primeiro clique (ex.: botão JOGAR) para liberar áudio no Android/iOS.
     */
    desbloquear(): void {
        const ctx = this.garantirContexto();
        if (!ctx) return;
        if (ctx.state === 'suspended') {
            ctx.resume().then(() => {
                if (this.portalDesejado.ativo && !this.portalFonte) {
                    this.iniciarLoopPortal();
                }
            }).catch(() => {});
        } else if (this.portalDesejado.ativo && !this.portalFonte) {
            this.iniciarLoopPortal();
        }
    }

    definirSomAtivo(ativo: boolean): void {
        this.somAtivo = Boolean(ativo);
        if (this.masterGain && this.ctx) {
            const agora = this.ctx.currentTime;
            this.masterGain.gain.cancelScheduledValues(agora);
            this.masterGain.gain.setTargetAtTime(this.somAtivo ? 1 : 0, agora, 0.04);
        }
    }

    obterSomAtivo(): boolean {
        return this.somAtivo;
    }

    async precarregar(ids: SomId[] = ['portal-loop', 'poder-coleta', 'poder-absorver', 'poder-ativar']): Promise<void> {
        await Promise.all(ids.map(id => this.carregarBuffer(id)));
    }

    private carregarBuffer(id: SomId): Promise<AudioBuffer | null> {
        if (this.buffers.has(id)) {
            return Promise.resolve(this.buffers.get(id)!);
        }
        if (this.carregando.has(id)) {
            return this.carregando.get(id)!;
        }
        const ctx = this.garantirContexto();
        if (!ctx) return Promise.resolve(null);

        const url = URLS_SONS[id];
        const promessa = fetch(url)
            .then(resp => {
                if (!resp.ok) return null;
                return resp.arrayBuffer();
            })
            .then(ab => {
                if (!ab || !this.ctx) return null;
                return this.ctx.decodeAudioData(ab.slice(0));
            })
            .then(decoded => {
                if (decoded) this.buffers.set(id, decoded);
                return decoded;
            })
            .catch(() => null);

        this.carregando.set(id, promessa);
        return promessa;
    }

    /**
     * Toca um efeito sonoro 2D imediato (gatilho de UI ou evento direto no jogador).
     */
    tocarSfx(id: SomId, volume = 0.85, playbackRate = 1.0): void {
        if (!this.somAtivo) return;
        const ctx = this.garantirContexto();
        if (!ctx || !this.masterGain) return;
        if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }

        const disparar = (buf: AudioBuffer | null) => {
            if (!buf || !this.ctx || !this.masterGain || !this.somAtivo) return;
            const src = this.ctx.createBufferSource();
            src.buffer = buf;
            src.playbackRate.value = playbackRate;
            const g = this.ctx.createGain();
            g.gain.value = Math.max(0, Math.min(1.5, volume));
            src.connect(g);
            g.connect(this.masterGain);
            src.start(0);
        };

        const cached = this.buffers.get(id);
        if (cached) {
            disparar(cached);
        } else {
            this.carregarBuffer(id).then(disparar).catch(() => {});
        }
    }

    /**
     * Atualiza a posição e a direção do "ouvido" 3D (preso à câmera/personagem).
     */
    atualizarOuvinte3D(
        pos: { x: number; y: number; z: number },
        frente: { x: number; y: number; z: number }
    ): void {
        this.ouvinteX = pos.x;
        this.ouvinteY = pos.y;
        this.ouvinteZ = pos.z;

        const ctx = this.ctx;
        if (!ctx || ctx.state !== 'running') return;
        const l = ctx.listener;
        const agora = ctx.currentTime;

        // Babylon usa sistema left-handed (+Z para frente), Web Audio usa right-handed (-Z para frente):
        // invertemos Z consistentemente tanto no listener quanto nas fontes para esquerda/direita/frente/costas ficarem 100% fiéis!
        if (l.positionX) {
            l.positionX.setValueAtTime(pos.x, agora);
            l.positionY.setValueAtTime(pos.y, agora);
            l.positionZ.setValueAtTime(-pos.z, agora);
            l.forwardX.setValueAtTime(frente.x, agora);
            l.forwardY.setValueAtTime(frente.y, agora);
            l.forwardZ.setValueAtTime(-frente.z, agora);
            l.upX.setValueAtTime(0, agora);
            l.upY.setValueAtTime(1, agora);
            l.upZ.setValueAtTime(0, agora);
        } else if (typeof (l as unknown as { setPosition?: (...args: number[]) => void }).setPosition === 'function') {
            (l as unknown as { setPosition: (...args: number[]) => void }).setPosition(pos.x, pos.y, -pos.z);
            (l as unknown as { setOrientation: (...args: number[]) => void }).setOrientation(
                frente.x,
                frente.y,
                -frente.z,
                0,
                1,
                0
            );
        }
    }

    private iniciarLoopPortal(): void {
        if (this.portalFonte || !this.portalDesejado.ativo) return;
        const ctx = this.garantirContexto();
        if (!ctx || !this.masterGain || ctx.state !== 'running') return;

        this.carregarBuffer('portal-loop').then(buf => {
            if (!buf || !this.ctx || !this.masterGain || !this.portalDesejado.ativo || this.portalFonte) return;

            const source = this.ctx.createBufferSource();
            source.buffer = buf;
            source.loop = true;

            const panner = this.ctx.createPanner();
            panner.panningModel = 'HRTF';
            // Direção 3D pura no PannerNode (esquerda/direita/frente/costas);
            // a curva de volume por distância fica 100% no GainNode abaixo (evita dupla atenuação!).
            panner.distanceModel = 'linear';
            panner.refDistance = 1.0;
            panner.maxDistance = 1000.0;
            panner.rolloffFactor = 0.0;

            const gain = this.ctx.createGain();
            gain.gain.value = 0.0001;

            source.connect(panner);
            panner.connect(gain);
            gain.connect(this.masterGain);
            source.start(0);

            this.portalFonte = {
                source,
                panner,
                gain,
                x: this.portalDesejado.x,
                y: this.portalDesejado.y,
                z: this.portalDesejado.z,
                ativa: true,
            };
            this.aplicarPosicaoPortal();
        }).catch(() => {});
    }

    private aplicarPosicaoPortal(): void {
        if (!this.portalFonte || !this.ctx) return;
        const agora = this.ctx.currentTime;
        const { x, y, z, ativo } = this.portalDesejado;
        const p = this.portalFonte.panner;

        if (p.positionX) {
            p.positionX.setValueAtTime(x, agora);
            p.positionY.setValueAtTime(y + 1.5, agora);
            p.positionZ.setValueAtTime(-z, agora);
        } else if (typeof (p as unknown as { setPosition?: (...args: number[]) => void }).setPosition === 'function') {
            (p as unknown as { setPosition: (...args: number[]) => void }).setPosition(x, y + 1.5, -z);
        }

        // Curva única e limpa de proximidade (100% perto <= 4m, caindo suavemente até 0% em 28m!)
        const dist = Math.hypot(x - this.ouvinteX, z - this.ouvinteZ);
        const maxDist = 28.0;
        const refDist = 4.0;
        let fator = 0;
        if (ativo && dist < maxDist) {
            const t = Math.max(0, Math.min(1, 1 - (dist - refDist) / (maxDist - refDist)));
            fator = Math.pow(t, 1.5) * 0.92;
        }
        this.portalFonte.gain.gain.setTargetAtTime(fator, agora, 0.06);
    }

    /**
     * Toca o som do portal com fade-in/fade-out suave no nascimento, renascimento ou teletransporte!
     */
    tocarPulsoPortal(duracaoSeg = 2.4, volume = 0.85): void {
        if (!this.somAtivo) return;
        const ctx = this.garantirContexto();
        if (!ctx || !this.masterGain) return;
        if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }
        this.carregarBuffer('portal-loop').then(buf => {
            if (!buf || !this.ctx || !this.masterGain || !this.somAtivo) return;
            const agora = this.ctx.currentTime;
            const src = this.ctx.createBufferSource();
            src.buffer = buf;
            src.loop = true;

            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.001, agora);
            g.gain.linearRampToValueAtTime(volume, agora + 0.18);
            g.gain.setValueAtTime(volume, agora + Math.max(0.4, duracaoSeg - 0.55));
            g.gain.linearRampToValueAtTime(0.001, agora + duracaoSeg);

            src.connect(g);
            g.connect(this.masterGain);
            src.start(agora);
            src.stop(agora + duracaoSeg + 0.05);
        }).catch(() => {});
    }

    /**
     * Atualiza a posição 3D do Portal (Torre do Salve) a cada frame.
     */
    atualizarPortal3D(ativo: boolean, pos?: { x: number; y: number; z: number } | null): void {
        this.portalDesejado.ativo = Boolean(ativo && pos);
        if (pos) {
            this.portalDesejado.x = pos.x;
            this.portalDesejado.y = pos.y;
            this.portalDesejado.z = pos.z;
        }
        if (this.portalDesejado.ativo) {
            if (!this.portalFonte) {
                this.iniciarLoopPortal();
            } else {
                this.aplicarPosicaoPortal();
            }
        } else if (this.portalFonte) {
            this.pararPortal3D();
        }
    }

    pararPortal3D(): void {
        this.portalDesejado.ativo = false;
        if (!this.portalFonte) return;
        const fonte = this.portalFonte;
        this.portalFonte = null;
        try {
            if (this.ctx) {
                fonte.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
            }
            window.setTimeout(() => {
                try {
                    fonte.source.stop();
                    fonte.source.disconnect();
                    fonte.panner.disconnect();
                    fonte.gain.disconnect();
                } catch {
                    // já desconectado
                }
            }, 180);
        } catch {
            // ignora erro de cleanup
        }
    }
}

export const audioEngine = new HidefallAudioEngine();
