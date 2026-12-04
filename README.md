# ling_tec_web_2026_2_turma_b_filipe
 AP2 — Aplicação web completa
# Arena Beach Tennis — Sistema de Agendamento de Quadras

Aplicação web full stack para gerenciamento de reservas de uma arena de beach tennis com 3 quadras funcionando diariamente das 17h às 22h, desenvolvida em Node.js, Express, SQLite (`better-sqlite3`) e front-end em HTML, CSS e JavaScript puro. **Regra principal garantida pelo servidor e pelo banco de dados:** cada horário disponível (blocos de 1 hora entre `17:00` e `21:00`) de cada uma das 3 quadras não pode ser alugado por mais de uma pessoa simultaneamente.

---

## Atores e Casos de Uso

- **Visitante (não autenticado):**
  - Consultar a grade de disponibilidade das 3 quadras para qualquer data válida (`17h às 22h`).
  - Criar uma nova conta (`jogador`) ou fazer login.
- **Jogador (`papel: "jogador"`):**
  - Consultar disponibilidade de horários em tempo real.
  - Criar uma reserva em uma quadra ativa e horário livre.
  - Visualizar apenas as próprias reservas, remarcar/editar observação ou cancelar (liberando o horário).
- **Administrador (`papel: "admin"`):**
  - Todas as ações de reserva (inclusive visualizar, remarcar ou cancelar qualquer reserva da arena).
  - Cadastrar novas quadras e ativar/desativar quadras existentes.
  - Consultar o relatório consolidado de ocupação por quadra (`LEFT JOIN` + `COUNT`/`SUM` + `GROUP BY`).

---

## Como Instalar e Rodar (menos de 5 minutos)

Pré-requisitos: **Node.js 18+** e **npm**.

1. Clone o repositório e entre na pasta do projeto:
   ```bash
   git clone <URL_DO_REPOSITORIO>
   cd <PASTA_DO_PROJETO>
   ```
2. Instale as dependências:
   ```bash
   npm install
   ```
3. Crie o arquivo `.env` na raiz a partir do `.env.example` (no Windows PowerShell: `Copy-Item .env.example .env`) e preencha os valores (ver seção abaixo).
4. Popule o banco de dados SQLite com os usuários de teste, as 3 quadras e reservas de demonstração:
   ```bash
   npm run seed
   ```
5. Inicie o servidor:
   ```bash
   npm start
   ```
6. Acesse no navegador: `http://localhost:3000`

---

## Variáveis de Ambiente (`.env.example`)

O arquivo `.env` não é versionado. Para rodar localmente, utilize as chaves definidas em `.env.example`:

| Variável | Descrição | Exemplo para desenvolvimento local |
| :--- | :--- | :--- |
| `PORT` | Porta HTTP do servidor Express | `3000` |
| `NODE_ENV` | Ambiente de execução (`development` ou `production`) | `development` |
| `DB_PATH` | Caminho do arquivo do banco SQLite (ignorado no Git) | `./data/arena.db` |
| `JWT_SECRET` | Chave secreta para assinatura de tokens JWT (mín. 16 chars) | `chave_secreta_local_arena_beach_tennis` |
| `JWT_EXPIRES_IN` | Tempo de expiração do token JWT | `2h` |
| `CORS_ORIGIN` | Origem permitida pelo CORS | `http://localhost:3000` |

---

## Usuários de Teste (`npm run seed`)

| Papel | Nome | E-mail | Senha |
| :--- | :--- | :--- | :--- |
| `admin` | Gestor da Arena | `admin@arena.com` | `Admin@123` |
| `jogador` | Ana Silva | `ana@arena.com` | `Jogador@123` |
| `jogador` | Carlos Souza | `carlos@arena.com` | `Jogador@123` |

---

## Contrato da API

Todas as respostas de erro seguem o formato `{ "erro": "mensagem", "codigo": "CODIGO_ERRO" }`.

| Método | Rota | Status possíveis | Papel exigido |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | `200` | Público |
| `POST` | `/api/auth/register` | `201`, `400`, `409` | Público (cria sempre como `jogador`) |
| `POST` | `/api/auth/login` | `200`, `400`, `401`, `429` | Público (com rate limit) |
| `GET` | `/api/auth/me` | `200`, `401` | Autenticado (`jogador` ou `admin`) |
| `GET` | `/api/quadras` | `200` | Público |
| `GET` | `/api/quadras/disponibilidade?data=YYYY-MM-DD` | `200`, `400` | Público |
| `GET` | `/api/quadras/relatorio` | `200`, `401`, `403` | `admin` |
| `GET` | `/api/quadras/:id` | `200`, `400`, `404` | Público |
| `POST` | `/api/quadras` | `201`, `400`, `401`, `403`, `409` | `admin` |
| `PATCH` | `/api/quadras/:id` | `200`, `400`, `401`, `403`, `404`, `409` | `admin` |
| `GET` | `/api/reservas` | `200`, `400`, `401` | Autenticado (`jogador` vê só as suas; `admin` vê todas) |
| `GET` | `/api/reservas/:id` | `200`, `400`, `401`, `403`, `404` | Dono da reserva ou `admin` |
| `POST` | `/api/reservas` | `201`, `400`, `401`, `404`, `409` | Autenticado (`jogador` ou `admin`) |
| `PATCH` | `/api/reservas/:id` | `200`, `400`, `401`, `403`, `404`, `409` | Dono da reserva ou `admin` |
| `DELETE` | `/api/reservas/:id` | `204`, `400`, `401`, `403`, `404`, `409` | Dono da reserva ou `admin` |

---

## Modelo de Dados (`src/database/schema.js`)

O banco SQLite é configurado com `PRAGMA foreign_keys = ON` em `src/database/connection.js` e possui três tabelas relacionadas:

1. **`usuarios`**
   - `id` (`INTEGER PRIMARY KEY AUTOINCREMENT`)
   - `nome` (`TEXT NOT NULL`)
   - `email` (`TEXT NOT NULL UNIQUE`) — impede contas duplicadas com o mesmo e-mail.
   - `senha_hash` (`TEXT NOT NULL`)
   - `papel` (`TEXT NOT NULL CHECK (papel IN ('jogador', 'admin'))`) — restringe papéis válidos no banco.
   - `criado_em` (`TEXT NOT NULL`)
2. **`quadras`**
   - `id` (`INTEGER PRIMARY KEY AUTOINCREMENT`)
   - `nome` (`TEXT NOT NULL UNIQUE`) — impede duas quadras com o mesmo nome.
   - `tipo_piso` (`TEXT NOT NULL`)
   - `ativa` (`INTEGER NOT NULL DEFAULT 1 CHECK (ativa IN (0, 1))`)
3. **`reservas`**
   - `id` (`INTEGER PRIMARY KEY AUTOINCREMENT`)
   - `usuario_id` (`INTEGER NOT NULL`, `FOREIGN KEY -> usuarios(id) ON DELETE CASCADE`)
   - `quadra_id` (`INTEGER NOT NULL`, `FOREIGN KEY -> quadras(id) ON DELETE RESTRICT`)
   - `data` (`TEXT NOT NULL`)
   - `horario` (`TEXT NOT NULL CHECK (horario IN ('17:00', '18:00', '19:00', '20:00', '21:00'))`) — garante a janela operacional de 17h às 22h no próprio banco.
   - `status` (`TEXT NOT NULL DEFAULT 'ativa' CHECK (status IN ('ativa', 'cancelada'))`)
   - `observacao` (`TEXT NOT NULL DEFAULT ''`)
   - `criado_em` (`TEXT NOT NULL`)
   - **Restrição principal (`idx_reservas_slot_unico`):** `CREATE UNIQUE INDEX idx_reservas_slot_unico ON reservas (quadra_id, data, horario) WHERE status = 'ativa'` — garante atomicamente no banco que uma quadra não tenha duas reservas ativas no mesmo dia e horário (mesmo sob requisições simultâneas), liberando o horário quando cancelado.

---

## Arquitetura e Regras de Negócio

O back-end separa estritamente as camadas em `src/routes/` (HTTP) → `src/services/` (regras e validações) → `src/data/` (SQL parametrizado), sem SQL em rotas ou serviços:

1. **Unicidade de horário por quadra e data (`409`):** verificada antes de criar/remarcar em `src/services/reservaService.js` (`garantirDisponibilidadeSlot`), reforçada por `idx_reservas_slot_unico` em `src/database/schema.js` e traduzida em `409` por `src/middlewares/errorHandler.js`.
2. **Faixa de funcionamento 17h–22h e bloqueio de passado (`400`):** validada no servidor em `src/services/reservaService.js` (`validarEntradaReserva`) e `src/services/quadraService.js` (`validarDataISO`).
3. **Bloqueio de reserva em quadra desativada (`409`):** verificada em `src/services/reservaService.js` (`garantirDisponibilidadeSlot`).
4. **Proibição de alterar ou cancelar reserva já cancelada (`409`):** verificada em `src/services/reservaService.js` (`atualizar` e `cancelar`).
5. **Unicidade de e-mail de usuário e nome de quadra (`409`):** verificada em `src/services/authService.js` e `src/services/quadraService.js`.

---

## Medidas de Segurança Adotadas

- Senhas armazenadas exclusivamente como hash `bcrypt` com salt — `src/services/authService.js` e `src/database/seed.js`
- Autenticação stateless via JWT assinado com expiração configurável e falha rápida se `JWT_SECRET` ausente — `src/middlewares/authMiddleware.js`, `src/services/authService.js` e `src/config/env.js`
- Autorização baseada em papéis (`jogador` vs `admin`) retornando `403` quando insuficiente — `src/middlewares/authMiddleware.js` e `src/routes/quadraRoutes.js`
- Prevenção de escalação de privilégio fixando `papel = 'jogador'` no cadastro público — `src/services/authService.js`
- Proteção contra IDOR conferindo se a reserva pertence ao usuário do JWT (ou `admin`) antes de ler, remarcar ou cancelar — `src/services/reservaService.js`
- Consultas SQL 100% parametrizadas com placeholders `?` contra SQL Injection — `src/data/usuarioData.js`, `src/data/quadraData.js`, `src/data/reservaData.js` e `src/database/seed.js`
- Cabeçalhos HTTP de proteção (incluindo CSP estrita sem scripts inline) via `helmet` — `src/app.js` e `public/index.html`
- CORS restrito à origem do `.env` e limite de corpo JSON (`100kb`) — `src/app.js`
- Rate limiting no endpoint `POST /api/auth/login` contra ataques de força bruta (`429`) — `src/middlewares/rateLimiter.js` e `src/routes/authRoutes.js`
- Prevenção de XSS no front-end inserindo dados da API exclusivamente via `textContent` e `createElement` — `public/js/dom.js`, `public/js/agenda.js`, `public/js/reservas.js`, `public/js/admin.js` e `public/js/auth.js`
- Tratamento centralizado de erros sem expor stack trace em produção — `src/middlewares/errorHandler.js`
- Log de requisições sem registrar cabeçalho `Authorization` nem corpo com senhas — `src/middlewares/requestLogger.js`

---

## Limitações Conhecidas e O Que Ficou de Fora

- As reservas operam em blocos fixos de 1 hora (`17:00` a `21:00`, cobrindo 17h–22h), sem suporte a fracionamento de 30 minutos ou horários fora dessa janela.
- O cancelamento marca a reserva com `status = 'cancelada'` para preservar histórico no relatório administrativo em vez de removê-la fisicamente do banco.
- O token JWT é armazenado em `localStorage` no front-end por simplicidade didática, sem fluxo de *refresh token* ou *blacklist* de revogação no servidor.
- Não há integração com gateway de pagamento, envio de e-mails de confirmação ou suíte de testes automatizados (a validação foi feita ponta a ponta via API e interface web).