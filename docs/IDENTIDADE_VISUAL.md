# Manual de Identidade Visual — HIDEFALL

> **Regra de Ouro:** Nunca gerar uma nova arte de tela ou novo ícone de poder sem passar as **imagens-âncora oficiais** abaixo como referência visual direta (`ImagePaths`).

## 1. Paleta Oficial
- **Fundo Crepúsculo / Noturno:** `#0b1021` → `#0d162c` → `#17213b`
- **Dourado Principal (Ações / 1º Lugar / Torre do Salve):** `#ffe58f` → `#f5c451` → `#c9871d`
- **Ciano-Elétrico (Fugitivo / Energia / HUD Secundário):** `#38bdf8` / `#22d3ee`
- **Prata Metálico (2º Lugar):** `#ffffff` → `#cbd5e1` → `#64748b`
- **Bronze Metálico (3º Lugar):** `#f5cca3` → `#b87333` → `#6b3a17`
- **Vermelho Rubi (Caçador / Capturado):** `#ef4444` / `#dc2626` sobre `#450a0a`

## 2. Padrão Oficial dos Cards de Poderes
Todos os ícones de poderes em `lia-preview/movimento/efeitos/icones/*.webp` (256×256px) seguem obrigatoriamente:
- **Moldura externa metálica chanfrada grossa** com **gemas/diamantes luminosos** nos 4 pontos cardeais e nos 4 cantos.
- **Pintura digital estilizada com volume 3D** sobre fundo azul-marinho escuro.
- **Cor tema exclusiva por poder:**
  1. **Adrenalina** (`adrenalina.webp`): Dourado / Âmbar (`#f59e0b`) — 10s
  2. **Invisibilidade** (`invisibilidade.webp`): Ciano / Azul-Gelo (`#38bdf8`) — 10s
  3. **Visão Raio-X** (`raio_x.webp`): Roxo / Violeta (`#a78bfa`) — 10s
  4. **Clones** (`clones.webp`): Verde-Esmeralda / Ciano Místico (`#10b981`) — 15s
  5. **Supervelocidade** (`supervelocidade.webp`): Azul-Elétrico + Dourado Temporal (`#06b6d4`) — 10s

## 3. Telas-Âncora Oficiais
- **Tela Inicial (`HomeScreen`):** `/app/img/hidefall-home-bg.webp` + logo serifada dourada + botões pílula translúcidos (`.hf-pill` e `.hf-pill-gold`).
- **Lobby (`LobbyScreen`):** `/app/img/hidefall-lobby-bg.webp` + feixes animados + personagens em escala 50% (formação dinâmica 1–10 jogadores).
- **Resultado (`ResultScreen`):** Pódio Ouro/Prata/Bronze com filetes laterais, brilho diagonal dourado no 1º lugar, badges `INVICTO` (dourado sólido) e `CAPTURADO` (vermelho rubi) + ícones WebP recortados em `jogo/public/img/icones/`.
- **Botão Voltar (`BotaoVoltar`):** Seta dupla dourada aninhada sem borda circular, com brilho radial quente suave.
- **Modal Padrão Reutilizável (`HidefallModal`):** Moldura dupla azul-marinho (`#0b1021` → `#17213b`) com filetes e cantos chanfrados dourados (`#f5c451` / `#ffe58f`), aba opcional `HIDEFALL` no topo — usado em todos os modais do sistema (Opções, Instalar PWA, Criar Rede, Membros, Configurações da Fase e Confirmação de Saída).
- **Ícones HUD Oficiais (WebP com transparência):** `jogo/public/img/icones/engrenagem-config.webp` e `jogo/public/img/icones/porta-sair.webp` (nunca usar ícones genéricos baixados).
