/**
 * Motor Central de Áudio 2D + 3D Espacial (Web Audio API) — HIDEFALL.
 *
 * - Desbloqueia o AudioContext automaticamente no primeiro toque/clique do jogador (ex.: botão JOGAR).
 * - Pré-carrega AudioBuffers na memória para latência zero em gatilhos 2D (coleta, absorção, ativação).
 * - Suporta fontes 3D espaciais (PannerNode HRTF + bolha de distância) presas a objetos 3D como a Torre do Salve.
 * - Pausa automaticamente quando o celular apaga a tela / aba vai para segundo plano.
 */

export type SomId =
    | 'portal-loop'
    | 'portal-travessia'
    | 'portal-vermelho-braam'
    | 'medalha-conquista'
    | 'poder-coleta'
    | 'poder-absorver'
    | 'poder-ativar'
    | 'poder-supervelocidade'
    | 'poder-invisibilidade'
    | 'fumaca-poof'
    | 'jogador-capturado'
    | 'cacador-captura'
    | 'agua-coleta'
    | 'contagem-vida'
    | 'ui-fechar'
    | 'ui-abrir'
    | 'ui-confirmar'
    | 'passo-1'
    | 'passo-2'
    | 'passo-3'
    | 'passo-4'
    | 'passo-5'
    | 'passo-6';

const PASSOS_IDS: SomId[] = ['passo-1', 'passo-2', 'passo-3', 'passo-4', 'passo-5', 'passo-6'];
const UI_IDS: SomId[] = ['ui-fechar', 'ui-abrir', 'ui-confirmar'];

const URLS_SONS: Record<SomId, string> = {
    'portal-loop': '/app/sons/portal-loop.mp3',
    'portal-travessia': '/app/sons/portal-travessia.mp3',
    'portal-vermelho-braam': '/app/sons/portal-vermelho-braam.mp3',
    'medalha-conquista': '/app/sons/medalha-conquista.mp3',
    'poder-coleta': '/app/sons/poder-coleta.mp3',
    'poder-absorver': '/app/sons/poder-absorver.mp3',
    'poder-ativar': '/app/sons/poder-ativar.mp3',
    'poder-supervelocidade': '/app/sons/poder-supervelocidade.mp3',
    'poder-invisibilidade': '/app/sons/poder-invisibilidade.mp3',
    'fumaca-poof': '/app/sons/fumaca-poof.mp3',
    'jogador-capturado': '/app/sons/jogador-capturado.mp3',
    'cacador-captura': '/app/sons/cacador-captura.mp3',
    'agua-coleta': '/app/sons/agua-coleta.mp3',
    'contagem-vida': '/app/sons/contagem-vida.mp3',
    'ui-fechar': '/app/sons/ui-fechar.mp3',
    'ui-abrir': '/app/sons/ui-abrir.mp3',
    'ui-confirmar': '/app/sons/ui-confirmar.mp3',
    'passo-1': '/app/sons/passo-1.mp3',
    'passo-2': '/app/sons/passo-2.mp3',
    'passo-3': '/app/sons/passo-3.mp3',
    'passo-4': '/app/sons/passo-4.mp3',
    'passo-5': '/app/sons/passo-5.mp3',
    'passo-6': '/app/sons/passo-6.mp3',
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
    private busConcreto: BiquadFilterNode | null = null;
    private busGrama: BiquadFilterNode | null = null;
    private buffers = new Map<SomId, AudioBuffer>();
    private rawBytes = new Map<SomId, ArrayBuffer>();
    private carregando = new Map<SomId, Promise<AudioBuffer | null>>();
    private somAtivo = true;
    private listenerRegistrado = false;
    private portalFonte: FonteEspacialAtiva | null = null;
    private portalCarregando = false;
    private portalDesejado: { x: number; y: number; z: number; ativo: boolean } = {
        x: 0,
        y: 0,
        z: 0,
        ativo: false,
    };
    private ouvinteX = 0;
    private ouvinteY = 1.6;
    private ouvinteZ = 0;
    private ouvinteFrenteX = 0;
    private ouvinteFrenteZ = 1;
    private ultimoSyncOuvinteMs = 0;
    private ultimoSyncPortalMs = 0;
    private ultimoPoofMs = 0;
    private ultimoOuvinteX = NaN;
    private ultimoOuvinteY = NaN;
    private ultimoOuvinteZ = NaN;
    private ultimoFrenteX = NaN;
    private ultimoFrenteZ = NaN;
    private contagemFonte: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
    private contagemAtiva = false;
    private poderEfeitoAtivo: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
    private poderTimerId: number | null = null;
    private ultimoIndicePasso = -1;

    constructor() {
        if (typeof window !== 'undefined') {
            this.registrarDesbloqueioAutomatico();
            // Pré-baixa os 3 micro-sons de UI (~22 KB) em RAM logo no boot do app (sem depender de gesto!)
            for (const id of UI_IDS) {
                fetch(URLS_SONS[id])
                    .then(r => (r.ok ? r.arrayBuffer() : null))
                    .then(ab => {
                        if (ab) this.rawBytes.set(id, ab);
                    })
                    .catch(() => {});
            }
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

            // Barramentos fixos e reutilizáveis para passos (evita criar BiquadFilterNode a cada passada!)
            this.busConcreto = this.ctx.createBiquadFilter();
            this.busConcreto.type = 'bandpass';
            this.busConcreto.frequency.value = 1380;
            this.busConcreto.Q.value = 0.85;
            this.busConcreto.connect(this.masterGain);

            this.busGrama = this.ctx.createBiquadFilter();
            this.busGrama.type = 'lowpass';
            this.busGrama.frequency.value = 2200;
            this.busGrama.connect(this.masterGain);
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
        // Decodifica os 3 micro-sons de UI (~22 KB) já baixados em RAM para latência zero em botões e modais
        void this.precarregar(UI_IDS);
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

    async precarregar(
        ids: SomId[] = [
            'portal-loop',
            'portal-travessia',
            'poder-coleta',
            'poder-absorver',
            'poder-ativar',
            'poder-supervelocidade',
            'poder-invisibilidade',
            'fumaca-poof',
            'jogador-capturado',
            'cacador-captura',
            'agua-coleta',
            'contagem-vida',
            ...UI_IDS,
            ...PASSOS_IDS,
        ]
    ): Promise<void> {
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
        const preBaixado = this.rawBytes.get(id);
        const promessaBytes = preBaixado
            ? Promise.resolve(preBaixado)
            : fetch(url).then(resp => {
                  if (!resp.ok) return null;
                  return resp.arrayBuffer();
              });

        const promessa = promessaBytes
            .then(ab => {
                if (!ab || !this.ctx) return null;
                this.rawBytes.set(id, ab);
                return this.ctx.decodeAudioData(ab.slice(0));
            })
            .then(decoded => {
                if (decoded) {
                    this.buffers.set(id, decoded);
                    this.rawBytes.delete(id);
                } else {
                    // Nunca trava no cache se falhar uma vez: permite tentar de novo no próximo clique!
                    this.carregando.delete(id);
                }
                return decoded;
            })
            .catch(() => {
                this.carregando.delete(id);
                return null;
            });

        this.carregando.set(id, promessa);
        return promessa;
    }

    /**
     * Toca um efeito sonoro 2D imediato (gatilho de UI ou evento direto no jogador).
     * Se o AudioContext estiver 'suspended', aguarda resume() antes de start(0) para nunca engolir cliques curtos!
     */
    tocarSfx(id: SomId, volume = 0.85, playbackRate = 1.0): void {
        if (!this.somAtivo) return;
        const ctx = this.garantirContexto();
        if (!ctx || !this.masterGain) return;

        const disparar = (buf: AudioBuffer | null) => {
            if (!buf || !this.ctx || !this.masterGain || !this.somAtivo) return;
            const tocarAgora = () => {
                if (!this.ctx || !this.masterGain || !this.somAtivo) return;
                const src = this.ctx.createBufferSource();
                src.buffer = buf;
                src.playbackRate.value = playbackRate;
                const g = this.ctx.createGain();
                g.gain.value = Math.max(0, Math.min(1.5, volume));
                src.connect(g);
                g.connect(this.masterGain);
                src.onended = () => {
                    try {
                        src.disconnect();
                        g.disconnect();
                    } catch {
                        // já desconectado
                    }
                };
                src.start(0);
            };
            if (this.ctx.state !== 'running') {
                this.ctx.resume().then(tocarAgora).catch(() => {});
            } else {
                tocarAgora();
            }
        };

        const cached = this.buffers.get(id);
        if (cached) {
            disparar(cached);
        } else {
            if (ctx.state !== 'running') {
                ctx.resume().catch(() => {});
            }
            this.carregarBuffer(id).then(disparar).catch(() => {});
        }
    }

    /** Som de fechar modal e botão voltar do sistema. */
    tocarUiFechar(volume = 0.45): void {
        this.tocarSfx('ui-fechar', volume);
    }

    /** Som de abrir modal de configurações. */
    tocarUiAbrir(volume = 0.45): void {
        this.tocarSfx('ui-abrir', volume);
    }

    /** Som de botão de confirmação do sistema. */
    tocarUiConfirmar(volume = 0.42): void {
        this.tocarSfx('ui-confirmar', volume);
    }

    /**
     * Atualiza a posição e a direção do "ouvido" 3D (preso à câmera/personagem).
     * Com throttle (~15 Hz) e dirty-check para evitar spam de 700+ AudioParam/s na CPU do celular.
     */
    atualizarOuvinte3D(
        pos: { x: number; y: number; z: number },
        frente: { x: number; y: number; z: number }
    ): void {
        this.ouvinteX = pos.x;
        this.ouvinteY = pos.y;
        this.ouvinteZ = pos.z;
        const magF = Math.hypot(frente.x, frente.z) || 1;
        this.ouvinteFrenteX = frente.x / magF;
        this.ouvinteFrenteZ = frente.z / magF;

        const ctx = this.ctx;
        if (!ctx || ctx.state !== 'running') return;

        // Só sincroniza o Web Audio Listener se houver alguma fonte 3D ativa ou mudou o suficiente (max ~15 Hz)
        const agoraMs = performance.now();
        if (agoraMs - this.ultimoSyncOuvinteMs < 62) return;
        const mudou =
            Math.abs(pos.x - this.ultimoOuvinteX) > 0.04 ||
            Math.abs(pos.y - this.ultimoOuvinteY) > 0.04 ||
            Math.abs(pos.z - this.ultimoOuvinteZ) > 0.04 ||
            Math.abs(this.ouvinteFrenteX - this.ultimoFrenteX) > 0.025 ||
            Math.abs(this.ouvinteFrenteZ - this.ultimoFrenteZ) > 0.025;
        if (!mudou) return;

        this.ultimoSyncOuvinteMs = agoraMs;
        this.ultimoOuvinteX = pos.x;
        this.ultimoOuvinteY = pos.y;
        this.ultimoOuvinteZ = pos.z;
        this.ultimoFrenteX = this.ouvinteFrenteX;
        this.ultimoFrenteZ = this.ouvinteFrenteZ;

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
        if (this.portalFonte || this.portalCarregando || !this.portalDesejado.ativo) return;
        const ctx = this.garantirContexto();
        if (!ctx || !this.masterGain || ctx.state !== 'running') return;
        this.portalCarregando = true;

        this.carregarBuffer('portal-loop').then(buf => {
            this.portalCarregando = false;
            if (!buf || !this.ctx || !this.masterGain || !this.portalDesejado.ativo || this.portalFonte) return;

            const source = this.ctx.createBufferSource();
            source.buffer = buf;
            source.loop = true;

            const panner = this.ctx.createPanner();
            // 'equalpower' mantém 3D esquerda/direita/frente/costas sem convolução FFT pesada (HRTF) na CPU do celular!
            panner.panningModel = 'equalpower';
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
            this.ultimoSyncPortalMs = 0;
            this.aplicarPosicaoPortal();
        }).catch(() => {
            this.portalCarregando = false;
        });
    }

    private aplicarPosicaoPortal(): void {
        if (!this.portalFonte || !this.ctx) return;
        const agoraMs = performance.now();
        if (agoraMs - this.ultimoSyncPortalMs < 62) return;
        this.ultimoSyncPortalMs = agoraMs;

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
            src.onended = () => {
                try {
                    src.disconnect();
                    g.disconnect();
                } catch {
                    // já desconectado
                }
            };
            src.start(agora);
            src.stop(agora + duracaoSeg + 0.05);
        }).catch(() => {});
    }

    /**
     * Som 3D espacial do portal quando OUTRO jogador/bot nasce, renasce ou teletransporta perto de você (<= 28m).
     */
    tocarPulsoPortal3D(pos: { x: number; y: number; z: number }, duracaoSeg = 3.0, volumeMax = 0.88): void {
        if (!this.somAtivo || !pos) return;
        const dist = Math.hypot(pos.x - this.ouvinteX, pos.z - this.ouvinteZ);
        const maxDist = 28.0;
        if (dist >= maxDist) return;

        const ctx = this.garantirContexto();
        if (!ctx || !this.masterGain) return;
        if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }
        this.carregarBuffer('portal-loop').then(buf => {
            if (!buf || !this.ctx || !this.masterGain || !this.somAtivo) return;
            const dAtual = Math.hypot(pos.x - this.ouvinteX, pos.z - this.ouvinteZ);
            if (dAtual >= maxDist) return;
            const t = Math.max(0, Math.min(1, 1 - (dAtual - 4.0) / (maxDist - 4.0)));
            const vol = Math.pow(t, 1.5) * volumeMax;
            if (vol < 0.03) return;

            const agora = this.ctx.currentTime;
            const src = this.ctx.createBufferSource();
            src.buffer = buf;
            src.loop = true;

            const panner = this.ctx.createPanner();
            panner.panningModel = 'equalpower';
            panner.distanceModel = 'linear';
            panner.refDistance = 1.0;
            panner.maxDistance = 1000.0;
            panner.rolloffFactor = 0.0;
            if (panner.positionX) {
                panner.positionX.setValueAtTime(pos.x, agora);
                panner.positionY.setValueAtTime(pos.y + 1.5, agora);
                panner.positionZ.setValueAtTime(-pos.z, agora);
            }

            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.001, agora);
            g.gain.linearRampToValueAtTime(vol, agora + 0.18);
            g.gain.setValueAtTime(vol, agora + Math.max(0.5, duracaoSeg - 0.65));
            g.gain.linearRampToValueAtTime(0.001, agora + duracaoSeg);

            src.connect(panner);
            panner.connect(g);
            g.connect(this.masterGain);
            src.onended = () => {
                try {
                    src.disconnect();
                    panner.disconnect();
                    g.disconnect();
                } catch {
                    // já desconectado
                }
            };
            src.start(agora);
            src.stop(agora + duracaoSeg + 0.05);
        }).catch(() => {});
    }

    /**
     * Atualiza a posição 3D do Portal (Torre do Salve) a cada frame.
     * Hiberna automaticamente o loop do portal quando o jogador está longe (> 31m) para poupar CPU!
     */
    atualizarPortal3D(ativo: boolean, pos?: { x: number; y: number; z: number } | null): void {
        this.portalDesejado.ativo = Boolean(ativo && pos);
        if (pos) {
            this.portalDesejado.x = pos.x;
            this.portalDesejado.y = pos.y;
            this.portalDesejado.z = pos.z;
        }
        if (this.portalDesejado.ativo) {
            const dist = Math.hypot(
                this.portalDesejado.x - this.ouvinteX,
                this.portalDesejado.z - this.ouvinteZ
            );
            if (dist > 31.0) {
                if (this.portalFonte) this.pararPortal3D();
                return;
            }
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

    private noiseBuffer: AudioBuffer | null = null;

    private garantirNoiseBuffer(ctx: AudioContext): AudioBuffer {
        if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
            return this.noiseBuffer;
        }
        const len = Math.floor(ctx.sampleRate * 0.6);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        // Pink/brown noise suave para foley cinematográfico (zero chiado estridente!)
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        for (let i = 0; i < len; i++) {
            const white = Math.random() * 2 - 1;
            b0 = 0.997 * b0 + white * 0.029;
            b1 = 0.985 * b1 + white * 0.032;
            b2 = 0.95 * b2 + white * 0.048;
            data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.08) * 1.4));
        }
        this.noiseBuffer = buf;
        return buf;
    }

    private escolherPassoAleatorio(): SomId {
        let idx = Math.floor(Math.random() * PASSOS_IDS.length);
        if (idx === this.ultimoIndicePasso) {
            idx = (idx + 1 + Math.floor(Math.random() * (PASSOS_IDS.length - 1))) % PASSOS_IDS.length;
        }
        this.ultimoIndicePasso = idx;
        return PASSOS_IDS[idx];
    }

    /**
     * Som cinemático de travessia de portal (quando o jogador local atravessa a Torre Dourada).
     */
    tocarTravessiaPortal(volume = 0.72): void {
        this.tocarSfx('portal-travessia', volume);
    }

    /**
     * Som 3D espacial de travessia de portal quando OUTRO jogador/bot atravessa a Torre Dourada perto de você (<= 28m).
     */
    tocarTravessiaPortal3D(pos: { x: number; y: number; z: number }, volumeMax = 0.65): void {
        if (!this.somAtivo || !pos) return;
        const dx = pos.x - this.ouvinteX;
        const dz = pos.z - this.ouvinteZ;
        const dist = Math.hypot(dx, dz);
        const maxDist = 28.0;
        if (dist >= maxDist) return;

        const ctx = this.garantirContexto();
        if (!ctx || !this.masterGain) return;
        if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }

        this.carregarBuffer('portal-travessia').then(buf => {
            if (!buf || !this.ctx || !this.masterGain || !this.somAtivo) return;
            const dAtual = Math.hypot(pos.x - this.ouvinteX, pos.z - this.ouvinteZ);
            if (dAtual >= maxDist) return;
            const t = Math.max(0, Math.min(1, 1 - (dAtual - 4.0) / (maxDist - 4.0)));
            const vol = Math.pow(t, 1.5) * volumeMax;
            if (vol < 0.03) return;

            const agora = this.ctx.currentTime;
            const src = this.ctx.createBufferSource();
            src.buffer = buf;

            const panner = this.ctx.createPanner();
            panner.panningModel = 'equalpower';
            panner.distanceModel = 'linear';
            panner.refDistance = 1.0;
            panner.maxDistance = 1000.0;
            panner.rolloffFactor = 0.0;
            if (panner.positionX) {
                panner.positionX.setValueAtTime(pos.x, agora);
                panner.positionY.setValueAtTime(pos.y + 1.5, agora);
                panner.positionZ.setValueAtTime(-pos.z, agora);
            }

            const g = this.ctx.createGain();
            g.gain.setValueAtTime(vol, agora);

            src.connect(panner);
            panner.connect(g);
            g.connect(this.masterGain);
            src.onended = () => {
                try {
                    src.disconnect();
                    panner.disconnect();
                    g.disconnect();
                } catch {
                    // já desconectado
                }
            };
            src.start(agora);
        }).catch(() => {});
    }

    /**
     * Som de fumaça (poof) dos clones (nascimento/desaparecimento) e quando alguém é capturado.
     * - Audível em até 28m com atenuação natural + pan estéreo leve (sem convolução HRTF).
     * - Cooldown de 120ms evita empilhar 5 sons idênticos quando todos os 5 clones estouram juntos!
     */
    tocarFumaca3D(pos?: { x: number; y: number; z: number } | null, volumeMax = 0.55): void {
        if (!this.somAtivo) return;
        const agoraMs = performance.now();
        if (agoraMs - this.ultimoPoofMs < 120) return;

        let vol = volumeMax;
        let pan = 0;
        if (pos) {
            const dx = pos.x - this.ouvinteX;
            const dz = pos.z - this.ouvinteZ;
            const dist = Math.hypot(dx, dz);
            const maxDist = 28.0;
            if (dist >= maxDist) return;
            const t = Math.max(0, Math.min(1, 1 - (dist - 3.0) / (maxDist - 3.0)));
            vol = Math.pow(t, 1.35) * volumeMax;
            if (vol < 0.03) return;
            if (dist > 0.2) {
                const rightX = this.ouvinteFrenteZ;
                const rightZ = -this.ouvinteFrenteX;
                pan = Math.max(-0.9, Math.min(0.9, (dx * rightX + dz * rightZ) / dist));
            }
        }
        this.ultimoPoofMs = agoraMs;

        const ctx = this.garantirContexto();
        if (!ctx || !this.masterGain) return;
        if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }

        const disparar = (buf: AudioBuffer | null) => {
            if (!buf || !this.ctx || !this.masterGain || !this.somAtivo) return;
            const agora = this.ctx.currentTime;
            const src = this.ctx.createBufferSource();
            src.buffer = buf;
            src.playbackRate.value = 0.96 + Math.random() * 0.08;

            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(vol, agora);

            if (pos && typeof this.ctx.createStereoPanner === 'function') {
                const stereo = this.ctx.createStereoPanner();
                stereo.pan.setValueAtTime(pan, agora);
                src.connect(gain);
                gain.connect(stereo);
                stereo.connect(this.masterGain);
                src.onended = () => {
                    try {
                        src.disconnect();
                        gain.disconnect();
                        stereo.disconnect();
                    } catch {
                        // já desconectado
                    }
                };
            } else {
                src.connect(gain);
                gain.connect(this.masterGain);
                src.onended = () => {
                    try {
                        src.disconnect();
                        gain.disconnect();
                    } catch {
                        // já desconectado
                    }
                };
            }
            src.start(agora);
        };

        const cached = this.buffers.get('fumaca-poof');
        if (cached) {
            disparar(cached);
        } else {
            this.carregarBuffer('fumaca-poof').then(disparar).catch(() => {});
        }
    }

    /**
     * Passo do próprio jogador (2D) adaptado à superfície real ('concreto' vs 'grama'):
     * - Usa barramentos de filtro reutilizáveis (zero alocação de BiquadFilter por passo!)
     * - Desconecta 100% dos nós em `onended` (zero vazamento de CPU/GC em corridas longas!).
     * - Grama nivelada na mesma altura do concreto com envelope curto e preciso (zero atraso/sobra).
     */
    tocarPassoLocal(correndo: boolean, superficie: 'concreto' | 'grama' = 'concreto'): void {
        if (!this.somAtivo) return;
        const ctx = this.garantirContexto();
        if (!ctx || !this.masterGain || ctx.state !== 'running') return;

        const id = this.escolherPassoAleatorio();
        const buf = this.buffers.get(id);
        if (!buf) {
            this.carregarBuffer(id).catch(() => {});
            return;
        }

        const agora = ctx.currentTime;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = (superficie === 'concreto' ? 1.04 : 1.02) + (Math.random() - 0.5) * 0.08;

        const gain = ctx.createGain();
        const volBase = correndo ? 0.28 : 0.15;
        const vol = volBase * (0.94 + Math.random() * 0.12);
        const busAlvo =
            superficie === 'grama'
                ? this.busGrama || this.masterGain
                : this.busConcreto || this.masterGain;

        if (superficie === 'grama') {
            // Grama nivelada ao concreto (~54% do ganho bruto pois lowpass preserva mais energia que bandpass)
            // + envelope curto (0.14s) para cada passo bater sincronizado com a pisada!
            gain.gain.setValueAtTime(vol * 0.54, agora);
            gain.gain.exponentialRampToValueAtTime(0.001, agora + 0.14);
        } else {
            gain.gain.setValueAtTime(vol * 0.95, agora);
            gain.gain.exponentialRampToValueAtTime(0.001, agora + 0.095);

            // Grave sutil e cinematográfico de sola no concreto (com desconexão garantida em onended!)
            const osc = ctx.createOscillator();
            const gThud = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(correndo ? 112 : 96, agora);
            osc.frequency.exponentialRampToValueAtTime(48, agora + 0.055);
            gThud.gain.setValueAtTime(vol * 0.42, agora);
            gThud.gain.exponentialRampToValueAtTime(0.001, agora + 0.06);
            osc.connect(gThud);
            gThud.connect(this.masterGain);
            osc.onended = () => {
                try {
                    osc.disconnect();
                    gThud.disconnect();
                } catch {
                    // já desconectado
                }
            };
            osc.start(agora);
            osc.stop(agora + 0.065);
        }

        src.connect(gain);
        gain.connect(busAlvo);
        src.onended = () => {
            try {
                src.disconnect();
                gain.disconnect();
            } catch {
                // já desconectado
            }
        };
        src.start(agora);
    }

    /**
     * Passo 3D espacial de outro jogador/bot (SÓ audível muito perto: < 4.8m!).
     * Usa StereoPannerNode + barramento fixo em vez de PannerNode HRTF (20x mais leve na CPU mobile!).
     */
    tocarPasso3D(
        pos: { x: number; y: number; z: number },
        correndo: boolean,
        superficie: 'concreto' | 'grama' = 'concreto'
    ): void {
        if (!this.somAtivo) return;
        const dx = pos.x - this.ouvinteX;
        const dz = pos.z - this.ouvinteZ;
        const distSq = dx * dx + dz * dz;
        const maxDist = 4.8;
        if (distSq >= maxDist * maxDist) return;

        const ctx = this.ctx;
        if (!ctx || !this.masterGain || ctx.state !== 'running') return;
        const id = this.escolherPassoAleatorio();
        const buf = this.buffers.get(id);
        if (!buf) return;

        const dist = Math.sqrt(distSq);
        const t = Math.max(0, Math.min(1, 1 - (dist - 0.9) / (maxDist - 0.9)));
        const volBase = correndo ? 0.38 : 0.2;
        const vol = Math.pow(t, 1.35) * volBase * (0.9 + Math.random() * 0.2);
        if (vol < 0.02) return;

        // Pan estéreo esquerda (-1) / direita (+1) em relação à direção da câmera (zero convolução HRTF!)
        let pan = 0;
        if (dist > 0.05) {
            const rightX = this.ouvinteFrenteZ;
            const rightZ = -this.ouvinteFrenteX;
            pan = Math.max(-0.92, Math.min(0.92, (dx * rightX + dz * rightZ) / dist));
        }

        const agora = ctx.currentTime;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = (superficie === 'concreto' ? 1.04 : 1.02) + (Math.random() - 0.5) * 0.08;

        const gain = ctx.createGain();
        if (superficie === 'grama') {
            gain.gain.setValueAtTime(vol * 0.56, agora);
            gain.gain.exponentialRampToValueAtTime(0.001, agora + 0.14);
        } else {
            gain.gain.setValueAtTime(vol, agora);
            gain.gain.exponentialRampToValueAtTime(0.001, agora + 0.1);
        }

        const busAlvo =
            superficie === 'grama'
                ? this.busGrama || this.masterGain
                : this.busConcreto || this.masterGain;

        if (typeof ctx.createStereoPanner === 'function') {
            const stereo = ctx.createStereoPanner();
            stereo.pan.setValueAtTime(pan, agora);
            src.connect(gain);
            gain.connect(stereo);
            stereo.connect(busAlvo);
            src.onended = () => {
                try {
                    src.disconnect();
                    gain.disconnect();
                    stereo.disconnect();
                } catch {
                    // já desconectado
                }
            };
        } else {
            src.connect(gain);
            gain.connect(busAlvo);
            src.onended = () => {
                try {
                    src.disconnect();
                    gain.disconnect();
                } catch {
                    // já desconectado
                }
            };
        }
        src.start(agora);
    }

    /**
     * Som cinematográfico grave de Pulo / 2º Pulo (foley de deslocamento de ar + impulso subgrave — ZERO "boing" de desenho!).
     */
    tocarPulo(numeroPulo: 1 | 2 = 1): void {
        if (!this.somAtivo) return;
        const ctx = this.garantirContexto();
        if (!ctx || !this.masterGain) return;
        if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }
        const agora = ctx.currentTime;
        const ehDuplo = numeroPulo >= 2;

        // 1. Impulso subgrave orgânico (peso físico cinematográfico)
        const osc = ctx.createOscillator();
        const gSub = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(ehDuplo ? 74 : 84, agora);
        osc.frequency.exponentialRampToValueAtTime(ehDuplo ? 34 : 40, agora + (ehDuplo ? 0.12 : 0.09));
        gSub.gain.setValueAtTime(0.001, agora);
        gSub.gain.linearRampToValueAtTime(ehDuplo ? 0.24 : 0.2, agora + 0.012);
        gSub.gain.exponentialRampToValueAtTime(0.001, agora + (ehDuplo ? 0.13 : 0.1));
        osc.connect(gSub);
        gSub.connect(this.masterGain);
        osc.onended = () => {
            try {
                osc.disconnect();
                gSub.disconnect();
            } catch {
                // já desconectado
            }
        };
        osc.start(agora);
        osc.stop(agora + 0.14);

        // 2. Whoosh cinematográfico de ar/roupa (ruído rosa filtrado varrendo grave -> médio-grave)
        const noise = ctx.createBufferSource();
        noise.buffer = this.garantirNoiseBuffer(ctx);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.setValueAtTime(ehDuplo ? 1.6 : 1.25, agora);
        bp.frequency.setValueAtTime(ehDuplo ? 260 : 200, agora);
        bp.frequency.exponentialRampToValueAtTime(ehDuplo ? 680 : 460, agora + (ehDuplo ? 0.16 : 0.13));

        const gAir = ctx.createGain();
        const durAir = ehDuplo ? 0.22 : 0.17;
        gAir.gain.setValueAtTime(0.001, agora);
        gAir.gain.linearRampToValueAtTime(ehDuplo ? 0.28 : 0.22, agora + 0.035);
        gAir.gain.exponentialRampToValueAtTime(0.001, agora + durAir);

        noise.connect(bp);
        bp.connect(gAir);
        gAir.connect(this.masterGain);
        noise.onended = () => {
            try {
                noise.disconnect();
                bp.disconnect();
                gAir.disconnect();
            } catch {
                // já desconectado
            }
        };
        noise.start(agora);
        noise.stop(agora + durAir + 0.02);
    }

    /**
     * Impacto grave e seco ao aterrissar no chão após um pulo (adaptado a concreto ou grama).
     */
    tocarAterrissagem(superficie: 'concreto' | 'grama' = 'concreto'): void {
        if (!this.somAtivo) return;
        const ctx = this.garantirContexto();
        if (!ctx || !this.masterGain || ctx.state !== 'running') return;
        const agora = ctx.currentTime;

        const osc = ctx.createOscillator();
        const gSub = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(superficie === 'concreto' ? 96 : 78, agora);
        osc.frequency.exponentialRampToValueAtTime(38, agora + 0.08);
        gSub.gain.setValueAtTime(superficie === 'concreto' ? 0.24 : 0.18, agora);
        gSub.gain.exponentialRampToValueAtTime(0.001, agora + 0.085);
        osc.connect(gSub);
        gSub.connect(this.masterGain);
        osc.onended = () => {
            try {
                osc.disconnect();
                gSub.disconnect();
            } catch {
                // já desconectado
            }
        };
        osc.start(agora);
        osc.stop(agora + 0.09);

        this.tocarPassoLocal(true, superficie);
    }

    /**
     * Som cinemático de contagem regressiva (relógio):
     * toca APENAS enquanto o fugitivo está sendo visto e abaixo de 6s de vida (< 60%);
     * para na hora se ele se esconder ou for capturado!
     */
    atualizarContagemVida(ativo: boolean, urgencia01 = 0.5): void {
        if (!ativo || !this.somAtivo) {
            if (this.contagemAtiva || this.contagemFonte) {
                this.pararContagemVida();
            }
            return;
        }
        // Mesmo patamar suave da coleta de poder na pista (~0.30 a 0.42)
        const volAlvo = 0.3 + Math.max(0, Math.min(1, urgencia01)) * 0.12;
        if (this.contagemFonte && this.ctx) {
            this.contagemFonte.gain.gain.setTargetAtTime(volAlvo, this.ctx.currentTime, 0.08);
            return;
        }
        if (this.contagemAtiva) return;
        this.contagemAtiva = true;

        const ctx = this.garantirContexto();
        if (!ctx || !this.masterGain) {
            this.contagemAtiva = false;
            return;
        }
        if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }

        this.carregarBuffer('contagem-vida').then(buf => {
            if (!buf || !this.ctx || !this.masterGain || !this.contagemAtiva || this.contagemFonte) return;
            const agora = this.ctx.currentTime;
            const source = this.ctx.createBufferSource();
            source.buffer = buf;
            source.loop = true;

            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.001, agora);
            gain.gain.linearRampToValueAtTime(volAlvo, agora + 0.14);

            source.connect(gain);
            gain.connect(this.masterGain);
            source.start(agora);
            this.contagemFonte = { source, gain };
        }).catch(() => {
            this.contagemAtiva = false;
        });
    }

    pararContagemVida(): void {
        this.contagemAtiva = false;
        if (!this.contagemFonte) return;
        const fonte = this.contagemFonte;
        this.contagemFonte = null;
        try {
            if (this.ctx) {
                fonte.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
            }
            window.setTimeout(() => {
                try {
                    fonte.source.stop();
                    fonte.source.disconnect();
                    fonte.gain.disconnect();
                } catch {
                    // já desconectado
                }
            }, 140);
        } catch {
            // ignora cleanup
        }
    }

    /**
     * Toca uma camada atmosférica exclusiva do poder ativado (ex.: distorção temporal ou invisibilidade)
     * com atraso exato após o clique do botão e parada suave se o jogador for capturado ou sair da partida.
     */
    tocarEfeitoPoder(
        id: 'poder-supervelocidade' | 'poder-invisibilidade',
        atrasoMs: number,
        volume = 0.24
    ): void {
        this.pararEfeitoPoder();
        if (!this.somAtivo) return;
        const ctx = this.garantirContexto();
        if (!ctx || !this.masterGain) return;
        if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }
        // Já garante o buffer em memória durante o atraso (1.0s ou 0.5s)
        const promessaBuf = this.carregarBuffer(id);
        this.poderTimerId = window.setTimeout(() => {
            this.poderTimerId = null;
            promessaBuf
                .then(buf => {
                    if (!buf || !this.ctx || !this.masterGain || !this.somAtivo) return;
                    const iniciar = () => {
                        if (!this.ctx || !this.masterGain || !this.somAtivo) return;
                        const agora = this.ctx.currentTime;
                        const source = this.ctx.createBufferSource();
                        source.buffer = buf;

                        const gain = this.ctx.createGain();
                        gain.gain.setValueAtTime(0.001, agora);
                        gain.gain.linearRampToValueAtTime(Math.max(0, Math.min(1, volume)), agora + 0.12);

                        source.connect(gain);
                        gain.connect(this.masterGain);
                        const handle = { source, gain };
                        this.poderEfeitoAtivo = handle;

                        source.onended = () => {
                            if (this.poderEfeitoAtivo === handle) {
                                this.poderEfeitoAtivo = null;
                            }
                            try {
                                source.disconnect();
                                gain.disconnect();
                            } catch {
                                // já desconectado
                            }
                        };
                        source.start(agora);
                    };
                    if (this.ctx.state !== 'running') {
                        this.ctx.resume().then(iniciar).catch(() => {});
                    } else {
                        iniciar();
                    }
                })
                .catch(() => {});
        }, Math.max(0, atrasoMs));
    }

    pararEfeitoPoder(): void {
        if (this.poderTimerId !== null) {
            window.clearTimeout(this.poderTimerId);
            this.poderTimerId = null;
        }
        if (!this.poderEfeitoAtivo) return;
        const ativo = this.poderEfeitoAtivo;
        this.poderEfeitoAtivo = null;
        try {
            if (this.ctx) {
                ativo.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
            }
            window.setTimeout(() => {
                try {
                    ativo.source.stop();
                    ativo.source.disconnect();
                    ativo.gain.disconnect();
                } catch {
                    // já desconectado
                }
            }, 180);
        } catch {
            // ignora cleanup
        }
    }

    pararTodosLoops(): void {
        this.pararPortal3D();
        this.pararContagemVida();
        this.pararEfeitoPoder();
    }
}

export const audioEngine = new HidefallAudioEngine();
