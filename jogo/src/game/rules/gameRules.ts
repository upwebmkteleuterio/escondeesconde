/**
 * Fonte Única da Verdade — Regras de Jogo & Blueprint do HIDEFALL.
 *
 * A Página Visual de Regras (/regras) lê diretamente deste arquivo,
 * garantindo que o que você vê documentado na tela seja sempre 100% fiel
 * às constantes reais usadas pelo motor do jogo e pelo futuro Supabase.
 */

export interface RegraPoder {
    id: 'adrenalina' | 'invisibilidade' | 'raio_x' | 'clones' | 'supervelocidade' | 'bomba_fumaca';
    nome: string;
    icone: string;
    corHex: string;
    duracaoSegundos: number;
    cargasMaximas: number;
    resumo: string;
    detalhes: string[];
}

export interface ColunaTabelaBlueprint {
    nome: string;
    tipo: string;
    descricao: string;
}

export interface TabelaBlueprint {
    nome: string;
    proposito: string;
    rls: string;
    colunas: ColunaTabelaBlueprint[];
}

export const GAME_RULES = {
    meta: {
        nomeJogo: 'HIDEFALL',
        versaoBlueprint: '1.2',
        cicloDiaNoiteMinutos: 7,
        vocabulario: {
            papelBusca: 'Caçador',
            papelFuga: 'Fugitivo',
            acaoEliminar: 'Capturar (Capturas)',
            semSerCapturado: 'Invicto · 0 Capturas',
            rankingBusca: 'Melhor Caçador',
            rankingFuga: 'Melhor Fugitivo',
        },
    },

    simulacaoLocal: {
        resumo: 'Movimento, colisões e estamina avançam em passos fixos. A Cidade continua desenhando na frequência disponível, e a posição visual da Lia é suavizada entre passos.',
        clocks: 'O relógio da rodada e os prazos dos poderes seguem o tempo oficial. A Supervelocidade só desacelera os sistemas previstos pela regra do poder.',
        retomada: 'A recuperação de passos é limitada. Ao voltar de uma tela bloqueada ou perda de contexto, o jogo retoma sem executar retroativamente as entradas da pausa.',
    },

    vidaECaptura: {
        decaimentoPorSegundoPct: 10,
        tempoAteCapturaPorVisaoSegundos: 10,
        limiteVisaoQuadras: 2,
        limiteVisaoMetros: 44,
        limiteVisaoRaioXQuadras: 1,
        limiteVisaoRaioXMetros: 22,
        regraLimiteVisao: 'A contagem de visão do Caçador só vale dentro de 2 quadras (44m). Enxergar alguém mais longe na rua não drena vida nem soma segundos de visão.',
        protecaoExigida: 'Apenas paredes de prédios bloqueiam a visão (árvores e postes não protegem).',
        regraRaioXNaVisao: 'Se o Caçador estiver com Visão Raio-X ligada, a parede NÃO corta a visão — porém através da parede só contabiliza dentro de 50% da distância normal (1 quadra / 22m).',
        tempoEscondidoParaRegenerarSegundos: 3,
        regeneracaoPorSegundoPct: 9,
        toqueDiretoCapturaInstantanea: true,
        tempoLimboSegundos: 10,
        protecaoRespawnSegundos: 3,
        regraRenascimento: 'Ao ser capturado, solta fumaça no local, entra em 10s de Limbo com câmera espectador elevada ("CAPTURADO · RENASCENDO EM Xs", controles de ação/pulo/poder bloqueados) e renasce como Fugitivo na ponta mais distante do Caçador com Torre Dourada + 3s de proteção, SEM água (0/3) e SEM poderes (0/3). Torres Azul/Vermelha aparecem apenas no nascimento inicial.',
        regraPartidaContinua: 'A partida NÃO encerra por capturas: roda os 14 minutos completos (1 Dia + 1 Noite, congelando em NOITE 00:00 ao finalizar) somando todas as capturas para o Ranking.',
        feedbackVisualVisto: 'Brilho/vinheta vermelha pulsando nas bordas da tela enquanto perde vida. Apenas na câmera dos Fugitivos aparece o marcador luminoso vermelho-âmbar acima da cabeça do Caçador (o próprio Caçador não vê marcador sobre si).',
        feedbackVisualRegenerando: 'Brilho suave verde/dourado quando completa 3s protegido e a vida volta a subir.',
    },

    estaminaEHidratacao: {
        cargasMaximasAgua: 3,
        segundosCorridaLivreAntesDeConsumir: 10,
        regraCorridaLivre: 'Regra fixa de 10s correndo para CADA gota de água (10s -> consome 1 gota e zera o contador para a próxima). Quando estiver com 0 gotas, corre 10s livres e depois passa a consumir a Estamina.',
        ordemConsumo: 'Nasce e renasce com 0/3 gotas de água. Quando coleta água, cada gota sustenta 10s inteiros de corrida; com 0 gotas, após 10s livres drena a Estamina.',
        duracaoAguaPorGotaSegundos: 10.0,
        duracaoEstaminaCheiaSegundos: 6.0,
        limiarCansacoPct: 35,
        limiarExaustaoPct: 0,
        niveisEstamina: [
            {
                nivel: 'Corrida Livre & Normal (>35%)',
                regra: '10s por gota de água (ou 10s livres sem água). Parar ou andar ANTES de zerar recarrega a estamina mais rápido (+38%/s parado, +24%/s andando).',
            },
            {
                nivel: 'Cansado (1%–35%)',
                regra: 'A corrida desacelera suavemente para avisar que o fôlego está acabando. Parar ou andar antes de zerar garante recarga rápida.',
            },
            {
                nivel: 'Exausto · Descanso Forçado (0% → 100%)',
                regra: 'Ao drenar a estamina até 0%, o sistema FORÇA o personagem a parar para descansar por 2,0 segundos (pose ofegante, mesmo segurando correr). Após os 2s volta a andar (ou idle se soltar o controle), mas não corre até recarregar 100% em velocidade mais lenta (+16%/s) ou pegar uma garrafinha de água.',
            },
        ],
        efeitoCansaco: 'Entre 1% e 35%, a corrida desacelera levemente; parar antes de zerar garante recarga rápida.',
        efeitoExaustao: 'Ao zerar (0%), força 2,0s de descanso parado; depois volta a andar sem correr enquanto recarrega mais devagar (+16%/s) até 100%.',
        recuperacaoRapidaDelaySegundos: 0.6,
        recuperacaoExaustoDelaySegundos: 2.0,
        aguaColetavelVisivel: 'Garrafinha azul com luz azul no chão. Gole de Fôlego: além de +1 gota (até 3), restaura 100% da estamina na hora e encerra o descanso/estado ofegante!',
    },

    poderes: {
        duracaoPadraoSegundos: 10,
        cargasPadrao: 3,
        bloqueioDuploCliqueEnquantoAtivo: true,
        hudDescricao: 'Nasce e renasce SEM poderes (0/3). 3 bolinhas (slots independentes) em arco ao redor do pulo, cada uma com 3 arcos para indicar cargas e descarregamento. Só preenche slot vazio; com os 3 cheios, passa direto.',
        coletaDescricao: 'Cards hexagonais misteriosos (?) flutuando na rua. Ao encostar, revela o poder e faz animação sendo sugado para dentro da bolinha.',
        lista: [
            {
                id: 'adrenalina',
                nome: 'Adrenalina',
                icone: '⚡',
                corHex: '#f59e0b',
                duracaoSegundos: 10,
                cargasMaximas: 3,
                resumo: 'Injeção de aceleração (+40% velocidade de corrida por 10s).',
                detalhes: [
                    'Conta os 10 segundos continuamente após ativar, correndo ou parado.',
                    'Serve tanto para o Caçador alcançar fugitivos quanto para o Fugitivo escapar.',
                ],
            },
            {
                id: 'invisibilidade',
                nome: 'Invisibilidade',
                icone: '👻',
                corHex: '#38bdf8',
                duracaoSegundos: 10,
                cargasMaximas: 3,
                resumo: 'Camuflagem óptica estilo Predador (1,5s até 100% invisível para os outros).',
                detalhes: [
                    'Para você: fica no modo Predador translúcido (sempre visível para não se perder).',
                    'Para os outros: passa pelo modo Predador e atinge 100% invisível em 1,5 segundo.',
                    'A sombra no chão some, mas poeira ao rolar, graminha e folhas continuam aparecendo.',
                ],
            },
            {
                id: 'raio_x',
                nome: 'Visão Raio-X',
                icone: '👁️',
                corHex: '#a78bfa',
                duracaoSegundos: 10,
                cargasMaximas: 3,
                resumo: 'Lente de foco central que atravessa paredes de prédios próximos (Visão Superman).',
                detalhes: [
                    'Paredes dentro do foco central ficam translúcidas com brilho estrutural ciano nas bordas.',
                    'Através de paredes, a contagem de visão do Caçador vale até 50% da distância normal (1 quadra / 22m).',
                    'Desativa temporariamente o occlusion culling dos jogadores atrás de prédios para revelá-los sem bugs.',
                ],
            },
            {
                id: 'clones',
                nome: 'Clones',
                icone: '👥',
                corHex: '#10b981',
                duracaoSegundos: 15,
                cargasMaximas: 3,
                resumo: '5 cópias idênticas do seu personagem (modelo + cores exatas) saem em estrela com fumaça por 15s.',
                detalhes: [
                    'Clonagem dinâmica: sempre copia exatamente o personagem e as cores de quem ativou o poder.',
                    'Sombra igualada: durante os 15s, quem ativou também usa a mesma bolinha leve de sombra no chão dos clones (impossível denunciar o real pela sombra).',
                    'Fugitivo: os 5 clones são intangíveis (o Caçador atravessa direto sem capturar e eles não drenam sua vida); 2 correm na direção/flanco do Caçador como isca e 3 se dispersam fugindo pelas ruas.',
                    'Caçador: os 5 clones têm IA cooperativa de cerco (cada um assume um setor diferente para cercar fugitivos sem embolar) e capturam de verdade, creditando ao Caçador dono do poder.',
                    'Ao terminar os 15s (ou ao ser capturado), todos os 5 clones desaparecem com efeito de fumaça.',
                ],
            },
            {
                id: 'supervelocidade',
                nome: 'Supervelocidade',
                icone: '⏱️',
                corHex: '#06b6d4',
                duracaoSegundos: 10,
                cargasMaximas: 3,
                resumo: 'Desacelera o mundo 3D em 5× (20% de velocidade) enquanto quem ativou corre em tempo real com +18% de impulso (estilo Flash).',
                detalhes: [
                    'Durante 10s, todo o mundo 3D (outros jogadores/bots, clones, vento, árvores, folhas, cards e partículas) roda a 20% da velocidade normal (5× mais lento).',
                    'Quem ativou o poder se move em tempo real com +18% de velocidade, abertura dinâmica do FOV e efeito radial ciano-elétrico estilo Flash nas bordas da tela.',
                    'O relógio oficial da partida (07:00 Dia/Noite) continua contando em tempo real normal para manter todos os celulares sincronizados.',
                ],
            },
            {
                id: 'bomba_fumaca',
                nome: 'Bomba de Fumaça',
                icone: '🌫️',
                corHex: '#94a8c3',
                duracaoSegundos: 6,
                cargasMaximas: 3,
                resumo: 'Cria uma cortina de fumaça de até 12 m de diâmetro e 6 m de altura por 6 segundos.',
                detalhes: [
                    'Cada disparo consome uma carga na hora. O intervalo mínimo entre disparos é de 250 ms. A nuvem dura 6 segundos a partir do impacto, e outro poder pode ser ativado enquanto ela se dissipa.',
                    'O trecho denso da nuvem interrompe a visão do caçador e a perda de vida por avistamento. A captura por toque continua valendo.',
                    'Até três lançamentos ficam em curso ao mesmo tempo. Se todos estiverem ocupados, um novo disparo aguarda a liberação de um espaço, sem consumir carga.',
                    'O vento desloca a nuvem de leve, e quem corre através dela arrasta um breve rastro visual.',
                    'Cada disparo aceito conta para a energia do Juiz. O jogador e o bot fugitivo podem receber três cargas. O bot caçador reage à nuvem quando a percebe.',
                ],
            },
        ] as RegraPoder[],
    },

    juizOnisciente: {
        ondeRoda: 'No celular Host/Juiz da sala (dono do servidor no Supabase Realtime; no modo teste roda localmente).',
        cicloJustoCacador: 'Fila sem repetição (Bag Randomizer): todos da sala são Caçador 1 vez antes de alguém repetir.',
        roletagemIndividual: 'Cada jogador mantém histórico próprio de poderes sorteados para evitar repetições indesejadas.',
        manipulacaoDinamica: [
            'Evita repetir o mesmo poder atual ao coletar um card misterioso.',
            'Regula a distância da Torre do Salve (exclusiva para Fugitivos — o Caçador nunca teletransporta por ela): mais acessível para quem joga ativo; mais distante para quem fica parado/camperando.',
            'Posiciona garrafinhas de Água estrategicamente para equilibrar perseguições sem favorecer quem fica parado.',
            'Na Noite (ciclo de 7 min): sorteia o tema de perigo (Abdução Alienígena, Zumbis ou A Morte).',
        ],
    },

    inteligenciaBots: {
        arquitetura: 'IA v3: NavGrid 2D + A* + String Pulling (conhece prédios, árvores e vãos) + Utility AI + Visão Estratégica (Cerco) + Dedução Humana de Clones + Uso Tático dos 5 Poderes + Mapa Mental (25 cruzamentos) + Vetor Emocional, rodando a ~3 Hz.',
        velocidadePadraoUnica: 'Bots e Clones NUNCA usam velocidade fixa própria: obedecem 100% a velocidade padrão configurada no jogo (andar, correr, cansaço, exaustão, Adrenalina e Supervelocidade são idênticas para jogadores e bots).',
        logicaBaseComum: 'velocidadesPadrao = { walkSpeed, runSpeed, exhaustedSpeed, fatorCansaco, adrenalinaMult: 1.4, supervelocidadeMult: 1.18 } passado ao vivo de motorCidade.ts -> multiplayer.js -> cerebroBot.js & clones.js.',
        fairPlayZeroTrapaca: 'O bot NÃO lê a posição do jogador através de paredes, nem quando invisível, nem sabe qual personagem é real no meio dos Clones. Enxerga apenas no cone frontal (110°), até 44m (2 quadras) normal ou 22m (1 quadra) com Visão Raio-X ligada.',
        tempoReacaoHumano: '0,25s a 0,36s antes de reagir a um novo avistamento (simula reflexo humano real).',
        mapaMental: 'Cada esquina guarda calor (0.0 acabou de visitar -> 1.0 faz tempo sem passar). Ao perder a visão do alvo, o Caçador vasculha 3 fases: Última Posição Vista -> Direção de Fuga -> Esquina Lateral Provável.',
        navegacaoERecuperacao: [
            {
                titulo: 'Espaço para passar',
                regra: 'Caçadores e fugitivos usam a mesma margem da colisão. A rota contorna prédios, árvores, postes e mobiliário quando o corpo do bot não cabe no vão.',
            },
            {
                titulo: 'Atalho com passagem livre',
                regra: 'O bot só pula um ponto intermediário quando o caminho direto até o próximo acomoda o corpo inteiro. Se a reta cruzar uma quina ou um poste, ele segue pelo ponto atual.',
            },
            {
                titulo: 'Saída de quinas',
                regra: 'Com pouco avanço apesar da tentativa de andar, o bot procura um recuo ou desvio curto com passagem livre. Ele termina a manobra antes de retomar o objetivo e evita voltar à área por até 25 segundos.',
            },
            {
                titulo: 'Rota interrompida do Caçador',
                regra: 'Se o Caçador deixa de avançar antes de alcançar seu objetivo, ele recalcula a rota. Se continuar preso, tenta um desvio curto e deixa o ponto de navegação em espera por até 8 segundos. Descansos e vigias de fumaça são preservados.',
            },
        ],
        blocosCacador: [
            {
                titulo: '1. Coleta de Água & Poderes (Caçador)',
                regras: [
                    'Nasce e renasce com 0 água e 0 poderes, igual ao jogador humano.',
                    'Fora de perseguição ativa, busca garrafinhas de água nas ruas para manter o fôlego e nunca ficar lento, e coleta cards (?) para montar arsenal de até 5 poderes.',
                ],
                logicaValidacao: 'precisaAgua: aguaGotas < 2 || estamina < 65 | precisaPoder: totalCargasPoderes() < 6 | raio busca <= 34m | nota = valorBase - dist * 1.15.',
            },
            {
                titulo: '2. Uso Estratégico dos 5 Poderes (Nunca Aleatório)',
                regras: [
                    'Invisibilidade: ativada na aproximação furtiva quando está chegando perto do fugitivo, aumentando a chance de captura antes da fuga.',
                    'Visão Raio-X: ativada imediatamente quando o fugitivo perseguido entra atrás de uma parede/prédio para manter o rastro e a drenagem de vida.',
                    'Supervelocidade: ativada quando avista um fugitivo longe ou 2+ fugitivos juntos, encurtando a distância rapidamente com a mesma regra do jogador.',
                    'Adrenalina: usada como arrancada em perseguições médias/longas quando o custo-benefício compensa.',
                    'Multiclone (Clones): ativado quando estava perto de um fugitivo e ele fica invisível na rua aberta — os 5 clones se dispersam em estrela tentando esbarrar e capturar o invisível.',
                ],
                logicaValidacao: 'supervelocidade: (visiveis >= 2 && dist >= 9m) || (16m..42m) | invisibilidade: 8m..22m && nota > 58 | adrenalina: 5m..24m && nota > 68 | raio_x: perdeu alvo atrás de prédio (<= 22m) | clones: alvo ficou invisível sem parede (<= 18m) -> spawna 5 clones reais com captura por esbarrão (<= 1.35m).',
            },
            {
                titulo: 'Reação do Caçador à Bomba de Fumaça',
                regras: [
                    'A nuvem afeta a visão do bot pelas mesmas regras da partida. O bot reage ao perceber a nuvem perto de si ou ao perder a última posição vista atrás dela. A captura por toque continua valendo.',
                    'Durante a perda de visão, usa somente a última pista visual e passos próximos. O som fornece uma pista de esquerda, centro ou direita, sem revelar quem pisou ou sua posição.',
                    'Conforme a distância e a personalidade, pode manter o impulso por um instante, contornar a fumaça ou vigiar a saída. Retoma a perseguição ao avistar um fugitivo.',
                ],
                logicaValidacao: 'Nuvem perceptível até 10 m ou ao obstruir a última pista visual, com teste de parede. Passos de até 650 ms, atenuados por distância com a mesma regra do áudio 3D. IA em movimento/testes/multiplayer.js, movimento/ia/cerebroBot.js e movimento/ia/audicaoPassos.js.',
            },
            {
                titulo: '3. Dedução Humana de Clones',
                regras: [
                    'Clones de Fugitivo entram no mesmo campo visual dos jogadores reais: o Caçador escolhe o alvo por custo-benefício (proximidade, ângulo frontal e continuidade), podendo perseguir uma isca como um humano faria.',
                    'Desmascaramento físico: se o Caçador encostar/atravessar um clone intangível, percebe na hora que é falso e troca imediatamente para outro alvo visível.',
                    'Memória humana sob pressão: se um clone já desmascarado sumir de vista por alguns segundos, o Caçador perde a certeza e pode voltar a confundi-lo no caos.',
                ],
                logicaValidacao: 'pool = fugitivosReais + clonesAtivos (Zero Trapaça) | nota = (44 - d)*2.1 + alinhamento*10 + continuidade(14) + ruido(±1.5) | desmascara se d <= 1.55m | esquece se tempoSemVer > 3.5s.',
            },
            {
                titulo: '4. Visão Estratégica (Cerco) & Mapa Mental',
                regras: [
                    'Quando persegue alguém perto da borda do mapa ou rente a um prédio grande, avalia cortar pelo outro lado do prédio para fechar a saída em vez de apenas seguir atrás em linha reta.',
                    'Se o fugitivo ativar Supervelocidade estando longe, o Caçador poupa estamina em vez de queimá-la à toa.',
                    'Ao perder o rastro, investiga em 3 fases: Última Posição Vista -> Direção de Fuga -> Esquina Lateral Provável.',
                ],
                logicaValidacao: 'cerco: 7m..28m && (|x|>30 || |z|>27 || predio < 9.5m) -> projeta saída (10.5m..12m) se distEuSaida < menorDist + 6.5m | A* só recalcula se destino mover > 2.4m | superVel penalidade estamina: -34 se dist > 8m.',
            },
        ],
        blocosFugitivo: [
            {
                titulo: '1. Esconder vs. Fugir & Desespero Crescente',
                regras: [
                    'Zero Trapaça atrás de paredes: sem Visão Raio-X ligada, o Fugitivo NUNCA enxerga o Caçador através de prédios (só percebe o aviso de "sendo visto" ou visão limpa na rua).',
                    'Desespero crescente: quanto mais a vida cai durante os 10s sendo visto, maior o stress emocional — com vida alta joga frio; com vida baixa busca Torre do Salve ou poder de emergência.',
                    'Diferença real entre Se Esconder e Fugir: se o Caçador está longe (> 20m) e a vida está segura, entra atrás do prédio mais próximo para se esconder e recuperar fôlego; se está perto (<= 20m) ou a vida aperta, foge cortando quarteirões via A*.',
                ],
                logicaValidacao: 'sem Raio-X: só detecta se eu.sendoVisto || (!bloqueado && !cacador.invisivel && d <= 38m) | desesperoVida = (100 - vida)/100 -> stress >= 0.25 + desespero*0.85 | prefereEsconder: d > 20m && vida > 48%.',
            },
            {
                titulo: '2. Esconderijo + Raio-X + Correr pelas Costas',
                regras: [
                    'Quando está escondido atrás de um prédio sem ver o Caçador (com pista recente por perto) e possui Visão Raio-X, ativa o poder para ler onde o Caçador está dentro de 1 quadra (22m).',
                    'Truque de correr pelas costas: se o Raio-X mostrar que o Caçador virou as costas e está indo embora, o Fugitivo aproveita na hora e atravessa para outra quadra pelas costas dele.',
                    'Saída oposta & plano pós-Raio-X: se o Caçador estiver vindo na direção do esconderijo, o bot escorrega pela saída oposta e já grava o próximo poder para disparar assim que o Raio-X terminar (obedecendo a regra global de 1 poder por vez).',
                ],
                logicaValidacao: 'escondido + pista <= 24m + tempoEscondido >= 0.6s -> ativa raio_x | leitura <= 22m: dotCostas < -0.25 -> atravessa pelas costas | dotCostas > 0.30 && d <= 19m -> grava planoPosRaioX ("clones_emboscada" | "fuga_oposta") e executa ao encerrar raio_x.',
            },
            {
                titulo: '3. Arsenal de estratégias e defesa de emergência',
                regras: [
                    'Sumir no beco. Com o Caçador perto e uma saída livre, o bot solta Fumaça no gargalo e vira atrás de um prédio. Só tenta Invisibilidade se for novamente visto na saída.',
                    'Isca na bifurcação. Solta Clones antes de uma divisão de caminhos e segue pela saída protegida. Arrancada até a esquina. Usa Adrenalina ou Supervelocidade para alcançar cobertura em uma perseguição aberta.',
                    'Volta pelo lado oposto. Ao perceber pelo Raio-X que o Caçador está chegando, escolhe uma saída coberta no lado oposto. Guardar o poder. Se perder contato e estiver protegido, recupera fôlego e economiza as cargas.',
                    'Sem plano, o bot ainda foge e se defende. Se for visto de perto ou estiver com pouca vida, pode lançar a única Fumaça que tem disponível enquanto busca cobertura. A Torre mantém prioridade quando é alcançável.',
                    'Distância, vida, fôlego, personalidade e uso recente pesam na escolha. A manobra cede se a rota for bloqueada, o Caçador encurtar demais ou o tempo acabar. As sequências de poderes continuam disponíveis quando nenhuma manobra se aplica.',
                    'O bot fugitivo usa a mesma nuvem, cargas e validação de disparo do jogador. Ele evita gastar cargas sucessivas em menos de 3 segundos. A Supervelocidade do bot dá arrancada; a desaceleração do mundo continua com o jogador.',
                ],
                logicaValidacao: 'Catálogo em arsenalEstrategiasFugitivo.js. A manobra valida a passagem e a continuação da saída no NavGrid. A percepção usa visão, Raio-X e pistas válidas. Um disparo aceito consome uma carga e soma energia ao Juiz.',
            },
            {
                titulo: '4. Coleta Segura & Torre do Salve',
                regras: [
                    'Nasce e renasce com 0 água e 0 poderes e circula ativamente pelos quarteirões interiores buscando garrafinhas e cards (?), nunca ficando travado nos 4 cantos mortos.',
                    'Evita correr para itens onde o Caçador foi visto recentemente por perto e arrisca a Torre do Salve quando a vida cai e a rota é vantajosa.',
                ],
                logicaValidacao: 'ignora coletável se distCacador < 13m | torre: vida < (48 + coragem*22 + desespero*15) && distTorre < 28m && distTorre < distCacador + 8m | descanso: estamina <= 14% fora de perigo.',
            },
        ],
        custoBeneficio: [
            'Velocidade Padrão Única: bots e clones obedecem exatamente a velocidade configurada no motor do jogo.',
            'Coleta Real de Água & Poderes: todos os bots nascem e renascem com 0 água e 0 poderes e consomem itens reais do mapa com VFX.',
            'Andar vs. Correr: respeita exatamente os 10s por gota de água e os 10s livres sem água, economizando fôlego.',
        ],
        vetorEmocional: [
            {
                nome: 'Ansiedade / Pressão (stress)',
                efeito: 'Sobe quando perde vida ou está perto de capturar — faz aceitar riscos maiores e usar poderes mais cedo.',
            },
            {
                nome: 'Impaciência (impatience)',
                efeito: 'Sobe quando o Caçador fica muito tempo sem avistar ninguém — acelera a busca e amplia a varredura.',
            },
            {
                nome: 'Confiança / Ranking (confidence)',
                efeito: 'Conectada ao desempenho na sessão: líder joga mais estratégico para manter o topo; quem está atrás arrisca mais.',
            },
        ],
        personalidades: [
            { nome: 'BRUNO · Ousado', detalhes: 'Reação rápida (0,25s), alta coragem de risco e uso mais agressivo de poderes.' },
            { nome: 'MAYA · Estrategista', detalhes: 'Reação equilibrada (0,30s), maximiza cobertura de prédios e varredura inteligente do mapa.' },
            { nome: 'LEO · Cauteloso', detalhes: 'Reação ponderada (0,36s), economiza água/estamina ao máximo e prioriza rotas seguras.' },
        ],
    },

    rankingEFimDePartida: {
        principioSeparacao: '2 Modais Sequenciais separados: nunca misturar Caçador e Fugitivos no mesmo modal, e nunca chamar o Caçador de "Vencedor".',
        transicaoEntreModais: 'Modal 1 (Fugitivos) aparece primeiro; ao avançar, entra o Modal 2 (Caçadores) com transição suave.',
        modalFugitivos: {
            titulo: 'Modal 1 — Resultado dos Fugitivos',
            minimoFugitivosParaDestaque: 2,
            regraMinimoFugitivos: 'Só exibe o destaque de "Melhor Fugitivo" quando houver >= 2 Fugitivos na partida (em 1×1 exibe apenas o desempenho individual).',
            cardsTopo: [
                {
                    titulo: 'Melhor Fugitivo da Partida',
                    escopo: 'Desempenho nesta partida',
                },
                {
                    titulo: 'Melhor Fugitivo da Sessão',
                    escopo: 'Acumulado do dia na sala',
                },
            ],
            criteriosOrdenacao: [
                '1º Critério: menos capturas sofridas (0 Capturas = Invicto).',
                '1º Desempate: menor tempo sendo visto pelo Caçador (seconds_spotted).',
                '2º Desempate (se todos forem capturados): maior tempo sobrevivido (survival_seconds).',
                'Empate real: jogadores empatados em todos os critérios ocupam a mesma posição (Empate — ex.: 1º e 1º, próximo é 3º).',
            ],
            tags: [
                {
                    label: 'Sobreviveu / Invicto',
                    cor: 'Dourado / Amarelo',
                    condicao: 'Terminou a partida sem ser capturado (0 Capturas) e com completion_status = completed.',
                },
                {
                    label: 'Capturado',
                    cor: 'Vermelho',
                    condicao: 'Foi capturado ao menos uma vez durante a partida.',
                },
            ],
        },
        modalCacadores: {
            titulo: 'Modal 2 — Resultado dos Caçadores',
            minimoPartidasSessaoParaComparativo: 2,
            regraMinimoPartidas: 'Só exibe o comparativo de "Melhor Caçador" quando já existirem >= 2 partidas na sessão (com 1 partida não existe comparação entre caçadores).',
            criteriosOrdenacao: [
                '1º Critério: mais capturas realizadas (captures_count / média por partida como Caçador).',
                'Desempate: maior tempo mantendo fugitivos sob visualização (hunter_spotting_seconds).',
                'Empate real: caçadores empatados ocupam a mesma posição (Empate — ex.: 1º e 1º, próximo é 3º).',
            ],
            tags: [
                {
                    label: 'Capturou',
                    cor: 'Laranja / Dourado',
                    condicao: 'Realizou 1 ou mais capturas na partida.',
                },
                {
                    label: 'Sem Rastro',
                    cor: 'Cinza / Azul frio',
                    condicao: 'Terminou a partida com 0 capturas (nunca chamado de perdedor/vencedor).',
                },
            ],
        },
        botoesNavegacao: [
            {
                label: 'Nova Rodada',
                acao: 'Mantém o mesmo session_id da sequência atual e volta ao Lobby para a próxima rodada somando no placar.',
            },
            {
                label: 'Nova Sequência',
                acao: 'Salva o histórico anterior no banco de dados e gera um novo session_id para zerar visualmente o placar da nova série.',
            },
            {
                label: 'Sair da Sala',
                acao: 'Encerra a permanência na sala atual e volta para a tela inicial.',
            },
        ],
        regraBotoes: 'Controle explícito por session_id: permite jogar "melhor de 3" ou zerar a série quando mudar o grupo no mesmo dia, sem perder histórico no banco.',
        estadosDeBorda: [
            {
                campo: 'completion_status',
                valores: "'completed' | 'disconnected'",
                regra: 'Impede que um jogador desconectado no meio da partida receba o selo de Invicto (0 Capturas).',
            },
            {
                campo: 'end_reason',
                valores: "'time_up' | 'all_captured' | 'host_ended'",
                regra: 'Registra exatamente como a partida terminou (tempo esgotado, todos capturados ou encerrada pelo anfitrião).',
            },
            {
                campo: '0 sobreviventes',
                valores: 'survival_seconds (maior vence)',
                regra: 'Quando todos os fugitivos são capturados, o desempate de colocação usa o maior tempo sobrevivido na partida.',
            },
        ],
    },

    reconexaoECicloDeVida: {
        toleranciaLobbySegundos: 20,
        toleranciaCacadorOfflineSegundos: 30,
        expulsarFugitivoOffline: false,
        regras: [
            {
                onde: 'Abrir o App (PWA)',
                regra: 'Ao fechar e reabrir o aplicativo (ou recarregar), o jogo sempre abre limpo na Tela Inicial (#/) como um jogo nativo — nunca fica preso em uma tela de Lobby ou Cidade antiga.',
            },
            {
                onde: 'Lobby (antes da partida)',
                regra: 'Tolerância de 20 segundos ao apagar a tela ou minimizar. Se voltar em até 20s, continua no Lobby; passou de 20s, retorna limpo para a Tela Inicial.',
            },
            {
                onde: 'Partida — Fugitivo sem internet',
                regra: 'NUNCA é expulso por internet instável. O boneco fica parado no lugar piscando ícone de Wi-Fi e o jogador pode reconectar a qualquer momento até o fim da partida.',
            },
            {
                onde: 'Partida — Caçador sem internet',
                regra: 'Se o Caçador ficar offline por mais de 30 segundos, a partida encerra automaticamente (end_reason: host_ended) e todos retornam ao Lobby.',
            },
            {
                onde: 'Proteção de Tela Preta (WebGL)',
                regra: 'O motor 3D pausa automaticamente quando a tela apaga (visibilitychange), recupera o contexto GPU ao acordar (webglcontextlost) e recarrega limpo em caso de novo deploy na Vercel.',
            },
        ],
    },

    carregamentoESincronizacao: {
        limiteBarreiraProntidaoSegundos: 15,
        regras: [
            {
                titulo: 'Barra Real por Marcos (Milestones + Shimmer)',
                descricao: 'Mede etapas reais do motor 3D (18% Cidade → 46% Personagem/Animações → 74% Poderes/Bots/Luz → 92% Shaders GPU → 100% Pronto) com brilho animado suave, sem travar nem simular progresso falso.',
            },
            {
                titulo: 'Pré-cache Silencioso no Lobby (0% GPU)',
                descricao: 'Enquanto os jogadores aguardam no Lobby, texturas e scripts da Cidade são baixados em segundo plano para o cache HTTP (`fetch` de baixa prioridade), sem criar malhas 3D nem pesar a GPU do celular.',
            },
            {
                titulo: 'Barreira de Prontidão (player_loaded → match_go · 15s)',
                descricao: 'Cada celular avisa `player_loaded` ao terminar de carregar a fase. Assim que todos confirmam (ou ao atingir o limite de 15s), o Host envia `match_go` com `started_at` oficial para abrir a tela e iniciar o relógio de 07:00 juntos.',
            },
            {
                titulo: 'Portais de Reentrada Intermediários (Planejado · 25% / 50%)',
                descricao: 'Quem ultrapassar os 15s de carregamento ou oscilar na rede poderá entrar na partida em janelas intermediárias (25% e 50% do ciclo de 7 minutos) através de um portal de energia.',
            },
            {
                titulo: 'Nascimento Polarizado (Caçador na Ponta Oposta)',
                descricao: 'Os Fugitivos nascem no mesmo quadrante da cidade em cruzamentos separados (18m–25m entre si, nunca empilhados); o Caçador nasce obrigatoriamente no quadrante diametralmente oposto (~60m–75m, além dos 44m de visão).',
            },
        ],
    },

    supabaseBlueprint: {
        status: 'Contrato planejado. A Cidade atual roda com bots locais. O transporte online, a reconexão e a troca de anfitrião ainda serão integrados.',
        camadaTempoReal: 'Canal privado por sala e partida. Presence sinaliza disponibilidade. Broadcast transporta comandos, snapshots e eventos validados em uma cadência independente dos FPS.',
        camadaPersistencia: 'O Postgres guarda membros, dados da partida, capturas, checkpoints e resultados. As posições fluem pelo Realtime. Os serviços atuais preparam a estrutura de persistência local.',
        contratoOnline: [
            { titulo: 'Movimento online', regra: 'Entrada numerada, resposta local imediata, confirmação pelo anfitrião e reaplicação das entradas pendentes. Os participantes remotos são suavizados entre snapshots ordenados.' },
            { titulo: 'Autoridade e regras', regra: 'O anfitrião valida posições, colisões, captura, vida, inventário, poderes e energia do Juiz. Cada evento aceito tem ID e horário para evitar execução em duplicidade.' },
            { titulo: 'Poderes e relógio', regra: 'Eventos transitórios incluem início, fim e dados do efeito. Na Bomba de Fumaça, incluem o ator e o ponto de impacto. Quem voltar à partida recebe os efeitos ainda ativos e as recargas vigentes.' },
            { titulo: 'Estratégias dos bots', regra: 'A autoridade simula o catálogo, valida as manobras e publica os efeitos aceitos pelo mesmo fluxo de poderes. A troca de anfitrião recupera inventário, plano em curso, memória recente e os tempos de disparo. Clientes recebem as ações confirmadas, e o banco guarda somente checkpoints e eventos críticos.' },
            { titulo: 'Ausência e retomada', regra: 'Sem comandos por tempo suficiente, o jogador para e permanece capturável durante a tolerância. Ao voltar, recebe o estado completo da rodada e retoma sem reproduzir entradas vencidas.' },
            { titulo: 'Troca de anfitrião', regra: 'O backend confirma uma única autoridade e incrementa o epoch. Clientes descartam mensagens do anfitrião anterior. O relógio, a janela de ausência do Caçador e os eventos da partida são preservados.' },
            { titulo: 'Aceitação', regra: 'Testar dois celulares, atraso, perda, duplicação, mensagens fora de ordem, tela bloqueada e troca de anfitrião. O documento docs/BLUEPRINT_MULTIPLAYER.md detalha mensagens e critérios de verificação.' },
        ],
        tabelas: [
            {
                nome: 'profiles',
                proposito: 'Extensão de auth.users com apelido, personagem favorito e papel (admin/client no JWT).',
                rls: 'Usuário lê/edita o próprio perfil (sem alterar role); admin lê todos.',
                colunas: [
                    { nome: 'id', tipo: 'uuid (PK)', descricao: 'Referência a auth.users.id' },
                    { nome: 'display_name', tipo: 'text', descricao: 'Nome exibido no Lobby e Ranking' },
                    { nome: 'role', tipo: "text ('admin'|'client')", descricao: 'Sincronizada em raw_app_meta_data (JWT)' },
                    { nome: 'character_id', tipo: 'text', descricao: 'Personagem selecionado (ex.: lia)' },
                    { nome: 'colors_json', tipo: 'jsonb', descricao: 'Cores personalizadas de Blusa e Calça' },
                ],
            },
            {
                nome: 'servers',
                proposito: 'Servidores privados criados pelos jogadores (com código curto de convite).',
                rls: 'Qualquer autenticado busca por invite_code; apenas owner_id edita/exclui.',
                colunas: [
                    { nome: 'id', tipo: 'uuid (PK)', descricao: 'Identificador único do servidor' },
                    { nome: 'name', tipo: 'text', descricao: 'Nome da sala (ex.: Sala da Família)' },
                    { nome: 'invite_code', tipo: 'text (UNIQUE)', descricao: 'Código curto de busca (ex.: FAM-2026)' },
                    { nome: 'owner_id', tipo: 'uuid (FK)', descricao: 'Dono/anfitrião do servidor' },
                    { nome: 'created_at', tipo: 'timestamptz', descricao: 'Data de criação' },
                ],
            },
            {
                nome: 'server_members',
                proposito: 'Lista permanente de membros aprovados, pendentes ou removidos de cada servidor.',
                rls: 'Usuário cria próprio pedido pending; apenas owner_id aprova/remove; canal Realtime exige status=approved.',
                colunas: [
                    { nome: 'id', tipo: 'uuid (PK)', descricao: 'Identificador do vínculo' },
                    { nome: 'server_id', tipo: 'uuid (FK)', descricao: 'Servidor vinculado' },
                    { nome: 'user_id', tipo: 'uuid (FK)', descricao: 'Jogador membro' },
                    { nome: 'status', tipo: "text ('pending'|'approved'|'banned')", descricao: 'Estado da autorização' },
                    { nome: 'created_at', tipo: 'timestamptz', descricao: 'Data do pedido' },
                ],
            },
            {
                nome: 'matches',
                proposito: 'Registro histórico de cada partida jogada em um servidor (dia, horário e quem foi Caçador).',
                rls: 'Membros aprovados do server_id leem; Host/Juiz (ou Host migrado) registra ao iniciar/finalizar partida.',
                colunas: [
                    { nome: 'id', tipo: 'uuid (PK)', descricao: 'Identificador da partida (fixado no início para vincular eventos e checkpoints)' },
                    { nome: 'server_id', tipo: 'uuid (FK)', descricao: 'Servidor onde ocorreu a partida' },
                    { nome: 'session_id', tipo: 'uuid (INDEX)', descricao: 'Identificador explícito da Sequência de Rodadas (mantido em Nova Rodada; trocado em Nova Sequência sem apagar histórico)' },
                    { nome: 'map_id', tipo: 'text', descricao: 'Fase jogada (ex.: cidade)' },
                    { nome: 'hunter_user_id', tipo: 'uuid (FK)', descricao: 'Jogador sorteado como Caçador' },
                    { nome: 'session_date', tipo: 'date', descricao: 'Data de registro para auditoria/histórico' },
                    { nome: 'started_at', tipo: 'timestamptz', descricao: 'Horário de início' },
                    { nome: 'ended_at', tipo: 'timestamptz', descricao: 'Horário de término' },
                    { nome: 'duration_seconds', tipo: 'int', descricao: 'Duração total em segundos' },
                    { nome: 'end_reason', tipo: "text ('time_up'|'all_captured'|'host_ended')", descricao: 'Como a partida terminou' },
                ],
            },
            {
                nome: 'match_events',
                proposito: 'Log em tempo real de eventos críticos (cada captura) gravado no instante em que acontece, evitando perda de placar se o Host cair.',
                rls: 'Membros aprovados do server_id leem; Host/Juiz atual insere a cada captura confirmada.',
                colunas: [
                    { nome: 'id', tipo: 'uuid (PK)', descricao: 'Identificador do evento' },
                    { nome: 'match_id', tipo: 'uuid (FK)', descricao: 'Partida em andamento' },
                    { nome: 'server_id', tipo: 'uuid (FK)', descricao: 'Servidor da partida' },
                    { nome: 'event_type', tipo: "text ('capture'|'power_clones'|'power_time_slow')", descricao: 'Tipo do evento crítico (captura normal/por clone, ativação de Clones 15s ou Supervelocidade 3×)' },
                    { nome: 'hunter_id', tipo: 'uuid (FK)', descricao: 'Quem realizou a captura (inclusive quando capturado por um clone do Caçador)' },
                    { nome: 'fugitive_id', tipo: 'uuid (FK)', descricao: 'Quem foi capturado' },
                    { nome: 'by_touch', tipo: 'boolean', descricao: 'True se captura por toque direto; false se por visão' },
                    { nome: 'recorded_at', tipo: 'timestamptz', descricao: 'Timestamp oficial do evento' },
                ],
            },
            {
                nome: 'match_results',
                proposito: 'Estatísticas individuais de cada jogador em cada partida — atualizadas por UPSERT a cada captura, a cada checkpoint de 60s e no encerramento (base do Ranking e futura reconciliação offline via updated_at).',
                rls: 'Membros aprovados do server_id leem para montar o Ranking da sessão.',
                colunas: [
                    { nome: 'id', tipo: 'uuid (PK)', descricao: 'Identificador do resultado' },
                    { nome: 'match_id', tipo: 'uuid (FK)', descricao: 'Referência à partida' },
                    { nome: 'server_id', tipo: 'uuid (FK)', descricao: 'Servidor (facilita filtro/índice)' },
                    { nome: 'user_id', tipo: 'uuid (FK)', descricao: 'Jogador' },
                    { nome: 'role', tipo: "text ('cacador'|'fugitivo')", descricao: 'Papel naquela partida' },
                    { nome: 'captures_count', tipo: 'int', descricao: 'Quantos jogadores capturou como Caçador' },
                    { nome: 'deaths_count', tipo: 'int', descricao: 'Quantas vezes foi capturado' },
                    { nome: 'survived_undefeated', tipo: 'boolean', descricao: 'True se saiu Invicto (0 Capturas)' },
                    { nome: 'seconds_spotted', tipo: 'numeric', descricao: 'Total de segundos no campo de visão do Caçador (salvo nos checkpoints de 60s)' },
                    { nome: 'hunter_spotting_seconds', tipo: 'numeric', descricao: 'Tempo que o Caçador manteve fugitivos sob visualização (desempate de Caçadores)' },
                    { nome: 'survival_seconds', tipo: 'numeric', descricao: 'Tempo de sobrevivência do Fugitivo na partida (desempate se todos forem capturados)' },
                    { nome: 'completion_status', tipo: "text ('completed'|'disconnected')", descricao: 'Impede jogador desconectado de receber Invicto' },
                    { nome: 'powers_used_count', tipo: 'int', descricao: 'Quantidade de usos de poderes na partida' },
                    { nome: 'updated_at', tipo: 'timestamptz', descricao: 'Horário do último checkpoint/evento (base para futura reconciliação de cache offline do PWA)' },
                    { nome: 'created_at', tipo: 'timestamptz', descricao: 'Data e hora do registro inicial' },
                ],
            },
            {
                nome: 'session_leaders',
                proposito: 'Registra o Líder atual de cada servidor/sessão e sua sequência consecutiva (teto 2x), espelhando 1:1 o serviço sessionLeaderService.ts (troca imediata de regalias ao mudar de líder).',
                rls: 'Membros aprovados do server_id leem; Host/Juiz atualiza ao fim de cada rodada.',
                colunas: [
                    { nome: 'server_id', tipo: 'uuid (PK/FK)', descricao: 'Servidor / rede da sessão ativa' },
                    { nome: 'leader_user_id', tipo: 'uuid (FK)', descricao: 'Jogador que está no 1º lugar da rodada anterior' },
                    { nome: 'leader_display_name', tipo: 'text', descricao: 'Nome exibido na coroa e no Mural da Sessão' },
                    { nome: 'consecutive_wins', tipo: 'int', descricao: 'Vitórias seguidas na sessão (regalia trava no teto 2x)' },
                    { nome: 'perk_level', tipo: 'smallint (0|1|2)', descricao: '0 = normal (1 carga), 1 = Líder 1x (2 cargas + água cheia), 2 = Líder 2x+ (3 cargas + água cheia)' },
                    { nome: 'updated_at', tipo: 'timestamptz', descricao: 'Última atualização de liderança' },
                ],
            },
            {
                nome: 'session_medals',
                proposito: 'Histórico individual de Medalhas de Mérito da sessão (Mural "Meu Histórico da Sessão") — sem buffs permanentes entre redes/sessões.',
                rls: 'Cada jogador lê o próprio histórico na sessão; Host/Juiz insere ao encerrar a rodada.',
                colunas: [
                    { nome: 'id', tipo: 'uuid (PK)', descricao: 'Identificador do registro' },
                    { nome: 'server_id', tipo: 'uuid (FK)', descricao: 'Servidor / sessão' },
                    { nome: 'match_id', tipo: 'uuid (FK)', descricao: 'Rodada em que as medalhas foram conquistadas' },
                    { nome: 'user_id', tipo: 'uuid (FK)', descricao: 'Jogador dono das medalhas' },
                    { nome: 'medal_id', tipo: "text ('furtividade_ativa'|'fuga_restauracao'|'fuga_no_limite'|'coletor_ousado'|'visao_de_aguia'|'golpe_de_poder'|'emboscada_dimensional'|'sexto_sentido')", descricao: 'Tipo de medalha de mérito conquistada (4 de Fugitivo + 4 táticas de Caçador)' },
                    { nome: 'count', tipo: 'int', descricao: 'Quantidade conquistada na rodada' },
                    { nome: 'recorded_at', tipo: 'timestamptz', descricao: 'Timestamp de gravação' },
                ],
            },
        ] as TabelaBlueprint[],
    },
} as const;
