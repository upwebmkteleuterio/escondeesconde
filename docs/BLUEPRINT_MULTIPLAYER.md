# HIDEFALL · Blueprint multiplayer

Este documento descreve o contrato planejado. A fase Cidade atual simula uma partida local com bots. A integração Supabase, a reconexão e a migração de anfitrião ainda serão implementadas. A tela **Regras do Jogo → Blueprint Supabase** contém o resumo para consulta durante o jogo.

## Simulação e três ritmos distintos

- O motor local usa passos de 1/60 s com acumulador em jogo/src/game/engine/relogioSimulacao.ts. O integrador de movimento aplica colisões a cada passo. Cada quadro recupera até oito passos. Ao ocultar a tela ou perder o contexto WebGL, a recuperação pendente é descartada.
- Cada celular renderiza na frequência disponível. Interpola a posição visual da Lia entre passos locais. No online, deverá interpolar os participantes remotos conforme os snapshots recebidos.
- A cadência de rede é configurável. Começar com cerca de 15 a 20 Hz para entradas e snapshots, ajustar com medições reais e enviar eventos críticos assim que forem validados. A frequência de rede é independente da taxa de renderização e da frequência fixa da simulação.
- O relógio oficial usa os prazos da partida. Recargas e expiração de poderes usam timestamps. A Supervelocidade aplica escala apenas à simulação e aos efeitos que a regra do poder prevê. A partida, o tempo de recarga e a própria movimentação de quem ativou continuam seguindo os relógios previstos pelo poder.

## Transporte, autoridade e persistência

1. Os jogadores entram em um canal privado da sala, identificado por servidor e partida. RLS autoriza somente membros aprovados. O identificador do jogador é confirmado pela sessão autenticada.
2. Presence sinaliza entrada, ausência e disponibilidade. Broadcast carrega entradas, snapshots e eventos. A indicação de Presence sozinha é insuficiente para decidir quem é o anfitrião ou quem pode escrever resultados.
3. O anfitrião é a autoridade da simulação. Recebe entradas numeradas por jogador, descarta duplicadas ou obsoletas, valida velocidade, colisão e elegibilidade de ações e publica snapshots. Captura, vida, visão, uso de poderes, inventário, energia do Juiz, medalhas e resultado são decididos pela autoridade.
4. O cliente aplica a própria entrada imediatamente. Quando recebe a posição confirmada e a última entrada processada, reaplica as entradas pendentes sobre o estado confirmado. Suaviza o erro visual pequeno e aplica de imediato correções que envolvam teletransporte, colisão relevante ou captura. Para remotos, guarda snapshots ordenados por passo e interpola. Se os dados pararem de chegar, limita a extrapolação e mantém a última posição plausível.
5. O Postgres guarda membros, metadados de sala e partida, eventos críticos definidos pelo projeto e checkpoints. Posições por quadro, partículas e snapshots contínuos circulam pelo Realtime. Capturas atualizam eventos e resultados de forma idempotente. Checkpoints periódicos preservam estatísticas e recuperação da sala. Resultados finais usam a autoridade ativa reconhecida no banco.

## Contrato de mensagens proposto

Todo evento carrega matchId e epoch de autoridade. Snapshots carregam tick do anfitrião. Eventos transitórios expiram pelo relógio oficial.

| Mensagem | Dados mínimos | Origem e destino |
| --- | --- | --- |
| player_loaded / match_go | Jogador pronto. No início confirmado, startedAt e tick inicial. | Jogador para anfitrião. Anfitrião para todos. |
| input | playerId, seq, direção, botões e ações. Ações discretas carregam actionId para deduplicação. | Jogador para anfitrião. |
| snapshot | hostTick, hostTime, estados por jogador e lastProcessedInputSeq por jogador. Inclui posição, orientação, velocidades relevantes, papel e estado de atividade. | Anfitrião para todos. |
| match_event | eventId, hostTick, tipo, autor, horário oficial e dados do evento. | Anfitrião para todos após validar. |
| resync_request / full_state | Pedido após reconexão. A resposta inclui relógio, posições, capturas, vida, inventário, recargas, efeitos ativos, energia do Juiz e tick confirmado. | Jogador para autoridade atual. Autoridade para jogador. |
| authority_changed | hostId confirmado, novo epoch e referência para recuperar o último estado aceito. | Mudança confirmada pelo backend e anunciada à sala. |

**Bomba de Fumaça.** O anfitrião deduplica cada disparo por `actionId` e valida o inventário de até três cargas, intervalo de 250 ms entre disparos aceitos, ponto de impacto e limite de três lançamentos em curso. Consome uma carga e registra a energia do Juiz por disparo aceito. A nuvem dura 6 segundos a partir do impacto, independentemente da janela para o próximo disparo. Cada evento confirmado inclui autor, `eventId`, posição inicial, ponto de impacto, instante do lançamento, início e fim da nuvem. O anfitrião aplica o bloqueio de visão pelo volume, preservando a captura por toque. Cada cliente desenha as nuvens e rastros localmente e controla a opacidade visual na sobreposição. O estado de reconexão inclui as nuvens ativas, os lançamentos ainda no ar, as cargas restantes e o instante do próximo disparo permitido.

**Arsenal de estratégias dos bots.** Só a autoridade da partida roda o catálogo e valida se a percepção, a rota, a carga e a janela do poder permitem a ação. Bots e humanos usam o mesmo evento confirmado de fumaça, com `actorId`, `actionId`, posição de impacto e relógio oficial. A fumaça de um bot consome uma carga e soma energia ao Juiz uma vez, após aceitação. O limite de três nuvens em curso é compartilhado. A IA usa 3 s como intervalo tático para economizar as cargas, dentro da mesma regra de disparo de 250 ms. Para troca de anfitrião, o checkpoint da simulação guarda inventário do bot, identificador e etapa da estratégia, pontos de rota, prazo, pistas recentes, histórico de manobras e disponibilidade dos poderes. Clientes reproduzem ações confirmadas pelo Realtime. Avaliações e mudanças internas de intenção não viram eventos persistentes a cada decisão.

**Audição do bot caçador.** No online, o anfitrião deriva a cadência dos passos da locomoção confirmada. Na fumaça, a IA avalia a última observação visual, o volume percebido da nuvem e pisadas próximas com até 650 ms, segundo a atenuação do áudio 3D. A pista recebida pela IA é apenas esquerda, centro ou direita. Esses sinais são transitórios e podem ser derivados da simulação local ou dos snapshots interpolados para tocar áudio remoto, sem eventos persistentes no Supabase. A fumaça afeta a percepção, sem mudar os critérios de captura.

## Desconexão, retorno e mudança de anfitrião

- Após uma tolerância curta sem entradas, o anfitrião aplica movimento neutro. O personagem fica visível na posição confirmada e permanece capturável durante a tolerância de reconexão. O HUD sinaliza a reconexão com uma mudança de estado estável.
- Ao recobrar o acesso, o cliente pede o estado completo a quem estiver no epoch atual, invalida entradas antigas e substitui a referência visual. Vida, captura e poderes seguem o estado confirmado pela partida. Recargas seguem os prazos oficiais mesmo com a tela bloqueada.
- Aplicar a regra existente de ausência do Caçador por mais de 30 s. O papel de Caçador é independente da função de anfitrião. A troca de anfitrião conserva o relógio e as regras da rodada, inclusive essa janela.
- A troca de anfitrião reivindica a posição de autoridade de forma atômica no backend e incrementa o epoch. Os clientes rejeitam snapshots e eventos do epoch anterior. O candidato restaura o estado aceito mais recente e os eventos confirmados posteriores antes de retomar a partida. Se a recuperação não for possível, encerra a partida usando a regra de ausência do anfitrião. O protótipo atual ainda não faz essa eleição nem transfere estado.

## Critérios de aceitação da integração

1. Repetir a mesma corrida em trecho livre a 60, 30, 15 e 10 FPS. Validar distância, parada em parede, subida, pulo e estamina. Um atraso longo deve respeitar o limite de recuperação.
2. Em dois celulares, testar atraso variável, mensagens fora de ordem, duplicadas e perdidas. Confirmar a suavidade remota, a ordem dos eventos e a ausência de captura ou carga em duplicidade.
3. Bloquear a tela, perder o Wi-Fi, voltar durante neblina ativa ou estando em limbo e conferir o estado recuperado, inclusive os prazos de poder e o relógio da partida.
4. Forçar a saída do anfitrião durante uma captura e durante um poder. Confirmar autoridade única, resultado recuperável, recargas corretas e rejeição de mensagens do host anterior.
5. Revisar a autorização do canal e das escritas no banco com contas distintas. Confirmar que presença, resultados gravados e dados da sala não ficam acessíveis a quem não tem autorização.
