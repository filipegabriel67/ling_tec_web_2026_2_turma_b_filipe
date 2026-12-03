/**
 * Popula o banco de dados com usuários de teste, as 3 quadras da arena e reservas iniciais.
 * Camada: Dados (Script de Seed).
 */

const bcrypt = require('bcrypt');
const { getConnection, closeConnection } = require('./connection');
const { createSchema } = require('./schema');

/**
 * Formata uma data deslocada em dias a partir de hoje no padrão ISO local YYYY-MM-DD.
 * @param {number} diasAFrente - Quantidade de dias a somar à data atual.
 * @returns {string} Data formatada em YYYY-MM-DD.
 */
function obterDataFutura(diasAFrente) {
  const data = new Date();
  data.setDate(data.getDate() + diasAFrente);
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

/**
 * Executa a criação do esquema e a inserção idempotente dos dados de demonstração.
 * @returns {Promise<void>}
 * @throws {Error} Caso ocorra falha ao gerar hashes ou gravar no banco.
 */
async function runSeed() {
  const db = getConnection();
  createSchema(db);

  // Segurança: mesmo em dados de seed, senhas são gravadas apenas como hash bcrypt (custo 10),
  // nunca em texto puro, mantendo consistência com o fluxo real de autenticação.
  const saltRounds = 10;
  const senhaAdminHash = await bcrypt.hash('Admin@123', saltRounds);
  const senhaJogadorHash = await bcrypt.hash('Jogador@123', saltRounds);

  // Consultas parametrizadas (?) impedem SQL Injection por padrão em toda a camada de dados.
  const inserirUsuario = db.prepare(`
    INSERT OR IGNORE INTO usuarios (nome, email, senha_hash, papel)
    VALUES (?, ?, ?, ?)
  `);

  const inserirQuadra = db.prepare(`
    INSERT OR IGNORE INTO quadras (nome, tipo_piso, ativa)
    VALUES (?, ?, ?)
  `);

  const buscarUsuarioPorEmail = db.prepare('SELECT id FROM usuarios WHERE email = ?');
  const buscarQuadraPorNome = db.prepare('SELECT id FROM quadras WHERE nome = ?');

  const inserirReserva = db.prepare(`
    INSERT OR IGNORE INTO reservas (usuario_id, quadra_id, data, horario, status, observacao)
    VALUES (?, ?, ?, ?, 'ativa', ?)
  `);

  // Transação atômica garante que todo o seed seja aplicado de forma consistente.
  const executarTransacao = db.transaction(() => {
    inserirUsuario.run('Gestor da Arena', 'admin@arena.com', senhaAdminHash, 'admin');
    inserirUsuario.run('Ana Silva', 'ana@arena.com', senhaJogadorHash, 'jogador');
    inserirUsuario.run('Carlos Souza', 'carlos@arena.com', senhaJogadorHash, 'jogador');

    // A arena possui exatamente 3 quadras de beach tennis.
    inserirQuadra.run('Quadra 1 - Sol', 'Areia Fina Oficial', 1);
    inserirQuadra.run('Quadra 2 - Mar', 'Areia Fina Oficial', 1);
    inserirQuadra.run('Quadra 3 - Brisa', 'Areia Tratada Coberta', 1);

    const ana = buscarUsuarioPorEmail.get('ana@arena.com');
    const carlos = buscarUsuarioPorEmail.get('carlos@arena.com');
    const q1 = buscarQuadraPorNome.get('Quadra 1 - Sol');
    const q2 = buscarQuadraPorNome.get('Quadra 2 - Mar');

    const amanha = obterDataFutura(1);
    const depoisDeAmanha = obterDataFutura(2);

    if (ana && carlos && q1 && q2) {
      inserirReserva.run(ana.id, q1.id, amanha, '18:00', 'Jogo em dupla');
      inserirReserva.run(carlos.id, q1.id, amanha, '19:00', 'Treino de saque');
      inserirReserva.run(ana.id, q2.id, depoisDeAmanha, '20:00', 'Partida amistosa');
    }
  });

  executarTransacao();
  console.log('Seed executado com sucesso! Banco pronto em:', db.name);
}

runSeed()
  .catch((erro) => {
    console.error('Erro ao executar seed:', erro.message);
    process.exitCode = 1;
  })
  .finally(() => {
    closeConnection();
  });