/**
 * Aplica as regras de negócio de agendamento, validação de entrada e proteção anti-IDOR.
 * Camada: Serviços (Regras de Negócio e Autorização).
 */

const reservaData = require('../data/reservaData');
const quadraData = require('../data/quadraData');
const { HORARIOS_FUNCIONAMENTO, validarDataISO } = require('./quadraService');
const {
  ValidationError,
  ForbiddenError,
  NotFoundError,
  ConflictError
} = require('../utils/errors');

/**
 * Valida o identificador numérico da reserva recebido na URL.
 * @param {unknown} idBruto - Parâmetro :id da rota.
 * @returns {number} ID inteiro positivo.
 * @throws {ValidationError} Se o ID for inválido.
 */
function validarIdReserva(idBruto) {
  const id = Number(idBruto);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ValidationError('Identificador de reserva inválido.');
  }
  return id;
}

/**
 * Garante que o usuário autenticado é dono da reserva ou possui papel admin (defesa anti-IDOR).
 * @param {{ usuario_id: number }} reserva - Registro da reserva consultado no banco.
 * @param {{ id: number, papel: string }} usuarioAutenticado - Usuário extraído do token JWT.
 * @returns {void}
 * @throws {ForbiddenError} Se um jogador tentar acessar ou modificar reserva de outro jogador.
 */
function verificarDonoOuAdmin(reserva, usuarioAutenticado) {
  // Segurança (anti-IDOR): nunca confiamos apenas no fato de o usuário saber o :id na URL;
  // conferimos no servidor se a reserva pertence a ele ou se ele tem papel administrativo.
  const ehDono = reserva.usuario_id === usuarioAutenticado.id;
  const ehAdmin = usuarioAutenticado.papel === 'admin';

  if (!ehDono && !ehAdmin) {
    throw new ForbiddenError('Você não tem permissão para acessar ou alterar a reserva de outro usuário.');
  }
}

/**
 * Valida quadra_id, data, horário de funcionamento (17h-22h) e observação da reserva.
 * @param {{ quadra_id: unknown, data: unknown, horario: unknown, observacao?: unknown }} entrada - Dados enviados.
 * @returns {{ quadraId: number, data: string, horario: string, observacao: string }} Dados validados.
 * @throws {ValidationError} Se algum campo estiver fora do tipo, formato ou faixa permitida.
 */
function validarEntradaReserva(entrada) {
  if (!entrada || typeof entrada !== 'object') {
    throw new ValidationError('Dados da reserva inválidos.');
  }

  const quadraId = Number(entrada.quadra_id);
  if (!Number.isInteger(quadraId) || quadraId <= 0) {
    throw new ValidationError('Informe um identificador de quadra válido.');
  }

  const data = validarDataISO(entrada.data);

  // REGRA DE NEGÓCIO (faixa de funcionamento): somente slots entre 17:00 e 21:00 (17h até 22h).
  if (typeof entrada.horario !== 'string' || !HORARIOS_FUNCIONAMENTO.includes(entrada.horario.trim())) {
    throw new ValidationError(
      `Horário inválido. A arena funciona de 17h às 22h (${HORARIOS_FUNCIONAMENTO.join(', ')}).`
    );
  }
  const horario = entrada.horario.trim();

  // REGRA DE NEGÓCIO (integridade temporal): não permite reservar horário que já começou ou passou.
  const [ano, mes, dia] = data.split('-').map(Number);
  const horaInicio = Number(horario.slice(0, 2));
  const inicioReserva = new Date(ano, mes - 1, dia, horaInicio, 0, 0, 0);
  if (inicioReserva.getTime() <= Date.now()) {
    throw new ValidationError('Não é possível agendar ou remarcar para uma data/horário que já passou.');
  }

  let observacao = '';
  if (entrada.observacao !== undefined) {
    if (typeof entrada.observacao !== 'string' || entrada.observacao.trim().length > 200) {
      throw new ValidationError('A observação deve ser um texto de até 200 caracteres.');
    }
    observacao = entrada.observacao.trim();
  }

  return { quadraId, data, horario, observacao };
}

/**
 * Verifica se a quadra existe, está ativa e se o horário desejado não possui reserva ativa.
 * @param {{ quadraId: number, data: string, horario: string }} slot - Quadra, data e hora solicitados.
 * @param {number | null} [ignorarReservaId=null] - ID da reserva atual em caso de remarcação.
 * @returns {void}
 * @throws {NotFoundError} Se a quadra não existir.
 * @throws {ConflictError} Se a quadra estiver inativa ou o horário já estiver alugado.
 */
function garantirDisponibilidadeSlot({ quadraId, data, horario }, ignorarReservaId = null) {
  const quadra = quadraData.buscarPorId(quadraId);
  if (!quadra) {
    throw new NotFoundError('Quadra informada não encontrada.');
  }

  // REGRA DE NEGÓCIO (quadra ativa): quadra desativada para manutenção não aceita agendamentos.
  if (quadra.ativa !== 1) {
    throw new ConflictError(`A ${quadra.nome} está temporariamente desativada para reservas.`);
  }

  // REGRA DE NEGÓCIO PRINCIPAL (unicidade de horário por quadra):
  // cada horário de 17h às 22h em cada uma das quadras só pode ser alugado por uma pessoa.
  // Além desta checagem de negócio, o índice UNIQUE no SQLite garante atomicidade em concorrência.
  const conflito = reservaData.buscarConflitoAtivo(quadraId, data, horario, ignorarReservaId);
  if (conflito) {
    throw new ConflictError(
      `A ${quadra.nome} já está reservada em ${data} às ${horario}. Escolha outro horário ou quadra.`
    );
  }
}

/**
 * Lista reservas visíveis ao usuário (apenas as próprias para jogador; todas para admin).
 * @param {{ id: number, papel: string }} usuarioAutenticado - Usuário do JWT.
 * @param {{ data?: unknown, status?: unknown }} [query={}] - Filtros opcionais da URL.
 * @returns {{ resumo: { total: number, ativas: number, canceladas: number }, reservas: Array<object> }} Reservas e resumo.
 * @throws {ValidationError} Se algum filtro da query for inválido.
 */
function listar(usuarioAutenticado, query = {}) {
  const filtros = {};

  // Segurança (isolamento de dados): jogador sempre é filtrado pelo próprio ID do JWT.
  if (usuarioAutenticado.papel !== 'admin') {
    filtros.usuarioId = usuarioAutenticado.id;
  }

  if (query.data !== undefined && query.data !== '') {
    filtros.data = validarDataISO(query.data);
  }

  if (query.status !== undefined && query.status !== '') {
    if (query.status !== 'ativa' && query.status !== 'cancelada') {
      throw new ValidationError("Filtro status deve ser 'ativa' ou 'cancelada'.");
    }
    filtros.status = query.status;
  }

  const reservas = reservaData.listarReservas(filtros);

  const resumo = reservas.reduce(
    (acc, item) => ({
      total: acc.total + 1,
      ativas: acc.ativas + (item.status === 'ativa' ? 1 : 0),
      canceladas: acc.canceladas + (item.status === 'cancelada' ? 1 : 0)
    }),
    { total: 0, ativas: 0, canceladas: 0 }
  );

  return { resumo, reservas };
}

/**
 * Retorna os detalhes de uma reserva garantindo autorização de acesso (anti-IDOR).
 * @param {unknown} idBruto - ID da reserva.
 * @param {{ id: number, papel: string }} usuarioAutenticado - Usuário do JWT.
 * @returns {object} Reserva detalhada.
 * @throws {ValidationError} Se o ID for inválido.
 * @throws {NotFoundError} Se a reserva não existir.
 * @throws {ForbiddenError} Se a reserva pertencer a outro usuário.
 */
function buscarPorId(idBruto, usuarioAutenticado) {
  const id = validarIdReserva(idBruto);
  const reserva = reservaData.buscarPorId(id);
  if (!reserva) {
    throw new NotFoundError('Reserva não encontrada.');
  }

  verificarDonoOuAdmin(reserva, usuarioAutenticado);
  return reserva;
}

/**
 * Cria uma nova reserva associada exclusivamente ao usuário autenticado no JWT.
 * @param {object} entrada - Dados da reserva (quadra_id, data, horario, observacao).
 * @param {{ id: number, papel: string }} usuarioAutenticado - Usuário do JWT.
 * @returns {object} Reserva criada.
 * @throws {ValidationError} Se os dados estiverem inválidos ou no passado.
 * @throws {NotFoundError} Se a quadra não existir.
 * @throws {ConflictError} Se a quadra estiver inativa ou o horário já estiver ocupado.
 */
function criar(entrada, usuarioAutenticado) {
  const { quadraId, data, horario, observacao } = validarEntradaReserva(entrada);

  garantirDisponibilidadeSlot({ quadraId, data, horario });

  // Segurança: usuarioId vem sempre do token JWT verificado, ignorando qualquer usuario_id no corpo.
  return reservaData.criarReserva({
    usuarioId: usuarioAutenticado.id,
    quadraId,
    data,
    horario,
    observacao
  });
}

/**
 * Atualiza/remarca uma reserva ativa existente com verificação anti-IDOR e de conflito.
 * @param {unknown} idBruto - ID da reserva.
 * @param {object} entrada - Campos a alterar (quadra_id, data, horario, observacao).
 * @param {{ id: number, papel: string }} usuarioAutenticado - Usuário do JWT.
 * @returns {object} Reserva atualizada.
 * @throws {ValidationError} Se ID ou novos dados forem inválidos.
 * @throws {NotFoundError} Se reserva ou quadra não existir.
 * @throws {ForbiddenError} Se outro jogador tentar alterar a reserva.
 * @throws {ConflictError} Se a reserva já estiver cancelada ou o novo horário estiver ocupado.
 */
function atualizar(idBruto, entrada, usuarioAutenticado) {
  const id = validarIdReserva(idBruto);
  const atual = reservaData.buscarPorId(id);
  if (!atual) {
    throw new NotFoundError('Reserva não encontrada.');
  }

  verificarDonoOuAdmin(atual, usuarioAutenticado);

  if (atual.status === 'cancelada') {
    throw new ConflictError('Não é possível alterar uma reserva que já foi cancelada.');
  }

  const mesclado = {
    quadra_id: entrada?.quadra_id !== undefined ? entrada.quadra_id : atual.quadra_id,
    data: entrada?.data !== undefined ? entrada.data : atual.data,
    horario: entrada?.horario !== undefined ? entrada.horario : atual.horario,
    observacao: entrada?.observacao !== undefined ? entrada.observacao : atual.observacao
  };

  const dados = validarEntradaReserva(mesclado);
  garantirDisponibilidadeSlot(dados, id);

  return reservaData.atualizarReserva(id, dados);
}

/**
 * Cancela uma reserva ativa do usuário (ou pelo admin), liberando o horário na grade.
 * @param {unknown} idBruto - ID da reserva.
 * @param {{ id: number, papel: string }} usuarioAutenticado - Usuário do JWT.
 * @returns {void}
 * @throws {ValidationError} Se o ID for inválido.
 * @throws {NotFoundError} Se a reserva não existir.
 * @throws {ForbiddenError} Se outro jogador tentar cancelar a reserva.
 * @throws {ConflictError} Se a reserva já estiver cancelada.
 */
function cancelar(idBruto, usuarioAutenticado) {
  const id = validarIdReserva(idBruto);
  const reserva = reservaData.buscarPorId(id);
  if (!reserva) {
    throw new NotFoundError('Reserva não encontrada.');
  }

  verificarDonoOuAdmin(reserva, usuarioAutenticado);

  if (reserva.status === 'cancelada') {
    throw new ConflictError('Esta reserva já está cancelada.');
  }

  reservaData.cancelarReserva(id);
}

module.exports = {
  listar,
  buscarPorId,
  criar,
  atualizar,
  cancelar
};