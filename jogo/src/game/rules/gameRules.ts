/**
 * Fonte Única da Verdade — Regras de Jogo & Blueprint do HIDEFALL.
 *
 * A Página Visual de Regras (/regras) lê diretamente deste arquivo,
 * garantindo que o que você vê documentado na tela seja sempre 100% fiel
 * às constantes reais usadas pelo motor do jogo e pelo futuro Supabase.
 */

export interface RegraPoder {
    id: 'adrenalina' | 'invisibilidade' | 'raio_x';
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
        versaoBlueprint: '1.0',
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
        regraRenascimento: 'Ao ser capturado, solta fumaça no local, entra em 10s de Limbo com câmera espectador elevada ("VOCÊ FOI CAPTURADO!") e renasce como Fugitivo na ponta mais distante do Caçador com Torre ciana + 3s de proteção.',
        regraPartidaContinua: 'A partida NÃO encerra por capturas: roda os 14 minutos completos (1 Dia + 1 Noite) somando todas as capturas para o Ranking.',
        feedbackVisualVisto: 'Brilho/vinheta vermelha pulsando nas bordas da tela enquanto perde vida.',
        feedbackVisualRegenerando: 'Brilho suave verde/dourado quando completa 3s protegido e a vida volta a subir.',
    },

    estaminaEHidratacao: {
        cargasMaximasAgua: 3,
        segundosCorridaLivreAntesDeConsumir: 10,
        regraCorridaLivre: 'Regra fixa de 10s correndo livre antes de iniciar o consumo — vale tanto para começar a gastar Água quanto para começar a gastar Estamina (quando estiver sem água).',
        ordemConsumo: '1º consome a Água Corporal (até 3 gotas); quando zera (ou se estiver sem água), aguarda os 10s fixos e passa a consumir a Estamina.',
        duracaoAguaPorGotaSegundos: 3.5,
        duracaoEstaminaCheiaSegundos: 6.0,
        limiarCansacoPct: 30,
        limiarExaustaoPct: 0,
        niveisEstamina: [
            {
                nivel: 'Corrida Livre & Normal (>30%)',
                regra: '10s livres de corrida sem gastar nada. Andar ou ficar parado SEMPRE descansa e recarrega a estamina.',
            },
            {
                nivel: 'Cansado (1%–30%)',
                regra: 'A corrida desacelera suavemente para avisar que o fôlego está acabando. Andar já recarrega a estamina.',
            },
            {
                nivel: 'Recuperando Fôlego (Opção A — 0% → 100%)',
                regra: 'Ao zerar, mesmo segurando correr o personagem anda normalmente e a barra vai recarregando andando (+22%/s) até 100%, quando destrava a corrida e zera os 10s livres. Parar 1,5s puxando o ar acelera fortemente a recarga (+44%/s parado / +34%/s andando).',
            },
        ],
        efeitoCansaco: 'Entre 1% e 30%, a corrida desacelera levemente, mas andar já recupera estamina.',
        efeitoExaustao: 'Ao zerar (0%), entra em Recuperando Fôlego: continua andando e recarregando até 100% (ou 1,5s parado acelera a recarga).',
        recuperacaoRapidaDelaySegundos: 0.8,
        recuperacaoExaustoDelaySegundos: 1.5,
        aguaColetavelVisivel: 'Garrafinha azul com luz azul no chão. Gole de Fôlego: além de +1 gota (até 3), restaura 100% da estamina na hora e tira do estado ofegante!',
    },

    poderes: {
        duracaoPadraoSegundos: 10,
        cargasPadrao: 3,
        bloqueioDuploCliqueEnquantoAtivo: true,
        hudDescricao: '3 bolinhas (slots independentes) em arco ao redor do pulo, cada uma com 1 linha fina dividida em 3 arcos (3 usos de 10s). Só preenche slot vazio; com os 3 cheios, passa direto.',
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
        ] as RegraPoder[],
    },

    juizOnisciente: {
        ondeRoda: 'No celular Host/Juiz da sala (dono do servidor no Supabase Realtime; no modo teste roda localmente).',
        cicloJustoCacador: 'Fila sem repetição (Bag Randomizer): todos da sala são Caçador 1 vez antes de alguém repetir.',
        roletagemIndividual: 'Cada jogador mantém histórico próprio de poderes sorteados para evitar repetições indesejadas.',
        manipulacaoDinamica: [
            'Evita repetir o mesmo poder atual ao coletar um card misterioso.',
            'Regula a distância da Torre do Salve: mais acessível para quem joga ativo; mais distante para quem fica parado/camperando.',
            'Posiciona garrafinhas de Água estrategicamente para equilibrar perseguições sem favorecer quem fica parado.',
            'Na Noite (ciclo de 7 min): sorteia o tema de perigo (Abdução Alienígena, Zumbis ou A Morte).',
        ],
    },

    inteligenciaBots: {
        arquitetura: 'Utility AI (Custo × Benefício) + Mapa Mental (Heatmap de 25 cruzamentos reais) + Vetor Emocional, rodando a ~3 Hz (leve para celular).',
        fairPlayZeroTrapaca: 'O bot NÃO lê a posição do jogador através de paredes nem quando invisível. Enxerga apenas no cone frontal (110°), até 44m (2 quadras) normal ou 22m (1 quadra) com Visão Raio-X ligada.',
        tempoReacaoHumano: '0,25s a 0,36s antes de reagir a um novo avistamento (simula reflexo humano real).',
        mapaMental: 'Cada esquina da cidade guarda calor (0.0 acabou de visitar -> 1.0 faz tempo sem passar). O Caçador varre áreas quentes sem girar em círculos e investiga a Última Posição Conhecida (Last Known Position) quando perde alguém atrás de uma esquina.',
        custoBeneficio: [
            'Andar vs. Correr: respeita exatamente os 6s fixos de corrida livre e os 3 níveis de estamina (descansa andando nos níveis 1 e 2; para atrás de prédio se cair no nível 3 exausto).',
            'Uso de Poderes: só gasta carga de Adrenalina, Raio-X ou Invisibilidade quando o ganho tático supera o custo da carga.',
            'Cobertura Real & Torre do Salve: Fugitivos escolhem cruzamentos que colocam um prédio entre eles e o Caçador, ou arriscam a Torre quando a vida cai abaixo de 58%.',
        ],
        vetorEmocional: [
            {
                nome: 'Ansiedade / Pressão (stress)',
                efeito: 'Sobe quando perde vida ou está perto de capturar — faz aceitar riscos maiores e usar poderes mais cedo.',
            },
            {
                nome: 'Impaciência (impatience)',
                efeito: 'Sobe quando o Caçador fica muito tempo sem avistar ninguém — acelera a busca e ativa Raio-X mais cedo.',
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
        camadaTempoReal: 'Supabase Realtime (Presence + Broadcast) no canal privado servidor:<id>. Não grava posição no Postgres.',
        camadaPersistencia: 'Camada /services desacoplada (hoje localStorage, na produção troca cirúrgica para @supabase/supabase-js).',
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
                rls: 'Membros aprovados do server_id leem; Host/Juiz registra ao finalizar partida.',
                colunas: [
                    { nome: 'id', tipo: 'uuid (PK)', descricao: 'Identificador da partida' },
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
                nome: 'match_results',
                proposito: 'Estatísticas individuais de cada jogador em cada partida (base do Ranking da sessão).',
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
                    { nome: 'seconds_spotted', tipo: 'numeric', descricao: 'Total de segundos no campo de visão do Caçador' },
                    { nome: 'hunter_spotting_seconds', tipo: 'numeric', descricao: 'Tempo que o Caçador manteve fugitivos sob visualização (desempate de Caçadores)' },
                    { nome: 'survival_seconds', tipo: 'numeric', descricao: 'Tempo de sobrevivência do Fugitivo na partida (desempate se todos forem capturados)' },
                    { nome: 'completion_status', tipo: "text ('completed'|'disconnected')", descricao: 'Impede jogador desconectado de receber Invicto' },
                    { nome: 'powers_used_count', tipo: 'int', descricao: 'Quantidade de usos de poderes na partida' },
                    { nome: 'created_at', tipo: 'timestamptz', descricao: 'Data e hora do registro' },
                ],
            },
        ] as TabelaBlueprint[],
    },
} as const;
