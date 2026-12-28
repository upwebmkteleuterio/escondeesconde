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
        protecaoExigida: 'Apenas paredes de prédios bloqueiam a visão (árvores e postes não protegem).',
        tempoEscondidoParaRegenerarSegundos: 3,
        regeneracaoPorSegundoPct: 9,
        toqueDiretoCapturaInstantanea: true,
        feedbackVisualVisto: 'Brilho/vinheta vermelha pulsando nas bordas da tela enquanto perde vida.',
        feedbackVisualRegenerando: 'Brilho suave verde/dourado quando completa 3s protegido e a vida volta a subir.',
    },

    estaminaEHidratacao: {
        cargasMaximasAgua: 3,
        segundosCorridaLivreAntesDeConsumir: 2.5,
        ordemConsumo: '1º consome a Água Corporal (até 3 gotas); quando zera, começa a consumir a Estamina.',
        duracaoAguaPorGotaSegundos: 3.5,
        duracaoEstaminaCheiaSegundos: 6.0,
        limiarCansacoPct: 30,
        efeitoCansaco: 'Abaixo de 30%, a corrida desacelera e entra na animação de corrida forçada/cansada.',
        efeitoExaustao: 'Em 0%, segurar correr faz o personagem andar pesado tentando correr (sem disparar).',
        recuperacaoRapidaDelaySegundos: 1.2,
        recuperacaoExaustoDelaySegundos: 3.0,
        aguaColetavelVisivel: 'Item visível no mapa (garrafinha azul brilhante), diferente do card misterioso de poder.',
    },

    poderes: {
        duracaoPadraoSegundos: 10,
        cargasPadrao: 3,
        bloqueioDuploCliqueEnquantoAtivo: true,
        hudDescricao: 'Botão circular no canto com 3 arcos em volta (1 arco = 1 uso). O arco descarrega suavemente ao longo dos 10s.',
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
                    { nome: 'map_id', tipo: 'text', descricao: 'Fase jogada (ex.: cidade)' },
                    { nome: 'hunter_user_id', tipo: 'uuid (FK)', descricao: 'Jogador sorteado como Caçador' },
                    { nome: 'session_date', tipo: 'date', descricao: 'Dia da sessão (agrupa ranking do dia)' },
                    { nome: 'started_at', tipo: 'timestamptz', descricao: 'Horário de início' },
                    { nome: 'ended_at', tipo: 'timestamptz', descricao: 'Horário de término' },
                    { nome: 'duration_seconds', tipo: 'int', descricao: 'Duração total em segundos' },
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
                    { nome: 'powers_used_count', tipo: 'int', descricao: 'Quantidade de usos de poderes na partida' },
                    { nome: 'created_at', tipo: 'timestamptz', descricao: 'Data e hora do registro' },
                ],
            },
        ] as TabelaBlueprint[],
    },
} as const;
