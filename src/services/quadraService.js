/**
 * Regras de negócio, validações e montagem da grade de horários das quadras (17h às 22h).
 * Camada: Serviços (Regras de Negócio).
 */

const quadraData = require('../data/quadraData');
const { ValidationError, NotFoundError, ConflictError } = require('../utils/errors');

// Grade fixa de funcionamento da arena: blocos de 1 hora iniciando às 17:00 e encerrando às 22:00.
const HORARIOS_FUNCIONAMENTO = ['17:00', '18:00', '19:00', '20:00', '21:00'];
const REGEX_DATA_ISO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Valida se o ID de rota é um inteiro positivo válido.
 * @param {unknown} idBruto - Valor recebido de req.params.id.
 * @returns {number} ID numérico validado.
 * @throws {ValidationError} Se o ID não for inteiro positivo.
 */
function validarId(idBruto) {
  const id = Number(idBruto);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ValidationError('Identificador de quadra inválido.');
  }
  return id;
}

/**
 * Valida se a data está no formato YYYY-MM-DD e representa um dia real no calendário.
 * @param {unknown} dataBruta - String de data recebida na query.
 * @returns {string} Data validada no formato YYYY-MM-DD.
 * @throws {ValidationError} Se a data estiver ausente, malformada ou for inexistente (ex.: 2026-02-30).
 */
function validarDataISO(dataBruta) {
  if (typeof dataBruta !== 'string' || !REGEX_DATA_ISO.test(dataBruta.trim())) {
    throw new ValidationError('Informe uma data válida no formato YYYY-MM-DD.');
  }

  const dataLimpa = dataBruta.trim();
  const [ano, mes, dia] = dataLimpa.split('-').map(Number);
  const objetoData = new Date(ano, mes - 1, dia);

  // Confere se o JS não ajustou automaticamente um dia inválido (ex.: 31 de abril -> 1 de maio).
  if (
    objetoData.getFullYear() !== ano ||
    objetoData.getMonth() !== mes - 1 ||
    objetoData.getDate() !== dia
  ) {
    throw new ValidationError('A data informada não existe no calendário.');
  }

  return dataLimpa;
}

/**
 * Valida dados de criação ou atualização de quadra.
 * @param {{ nome: unknown, tipo_piso: unknown, ativa?: unknown }} entrada - Corpo da requisição.
 * @returns {{ nome: string, tipoPiso: string, ativa: number }} Dados normalizados.
 * @throws {ValidationError} Se algum campo tiver tipo ou tamanho inválido.
 */
function validarDadosQuadra(entrada) {
  if (!entrada || typeof entrada !== 'object') {
    throw new ValidationError('Dados da quadra inválidos.');
  }

  const { nome, tipo_piso: tipoPiso, ativa } = entrada;

  if (typeof nome !== 'string' || nome.trim().length < 3 || nome.trim().length > 60) {
    throw new ValidationError('O nome da quadra deve ter entre 3 e 60 caracteres.');
  }

  if (typeof tipoPiso !== 'string' || tipoPiso.trim().length < 3 || tipoPiso.trim().length > 60) {
    throw new ValidationError('O tipo de piso deve ter entre 3 e 60 caracteres.');
  }

  let ativaNormalizada = 1;
  if (ativa !== undefined) {
    if (typeof ativa !== 'boolean' && ativa !== 0 && ativa !== 1) {
      throw new ValidationError('O campo ativa deve ser booleano (true/false) ou 0/1.');
    }
    ativaNormalizada = ativa ? 1 : 0;
  }

  return {
    nome: nome.trim(),
    tipoPiso: tipoPiso.trim(),
    ativa: ativaNormalizada
  };
}

/**
 * Retorna a lista de quadras cadastradas na arena.
 * @param {boolean} [apenasAtivas=false] - Se true, omite quadras desativadas.
 * @returns {Array<{ id: number, nome: string, tipo_piso: string, ativa: boolean }>} Quadras formatadas.
 */
function listar(apenasAtivas = false) {
  const quadras = quadraData.listarQuadras(apenasAtivas);
  return quadras.map((quadra) => ({
    ...quadra,
    ativa: Boolean(quadra.ativa)
  }));
}

/**
 * Busca uma quadra por ID lançando 404 caso não exista.
 * @param {unknown} idBruto - ID da quadra.
 * @returns {{ id: number, nome: string, tipo_piso: string, ativa: boolean }} Quadra encontrada.
 * @throws {ValidationError} Se o ID for inválido.
 * @throws {NotFoundError} Se a quadra não existir.
 */
function buscarPorId(idBruto) {
  const id = validarId(idBruto);
  const quadra = quadraData.buscarPorId(id);
  if (!quadra) {
    throw new NotFoundError('Quadra não encontrada.');
  }
  return {
    ...quadra,
    ativa: Boolean(quadra.ativa)
  };
}

/**
 * Cadastra uma nova quadra garantindo unicidade do nome.
 * @param {object} entrada - Dados da quadra.
 * @returns {object} Quadra recém-criada.
 * @throws {ValidationError} Se os dados forem inválidos.
 * @throws {ConflictError} Se já houver quadra com o mesmo nome.
 */
function criar(entrada) {
  const dados = validarDadosQuadra(entrada);
  const existente = quadraData.buscarPorNome(dados.nome);
  if (existente) {
    throw new ConflictError('Já existe uma quadra cadastrada com este nome.');
  }

  const criada = quadraData.criarQuadra(dados);
  return {
    ...criada,
    ativa: Boolean(criada.ativa)
  };
}

/**
 * Atualiza uma quadra existente preservando unicidade de nome.
 * @param {unknown} idBruto - ID da quadra.
 * @param {object} entrada - Campos para atualização (parcial ou completa).
 * @returns {object} Quadra atualizada.
 * @throws {ValidationError} Se ID ou campos forem inválidos.
 * @throws {NotFoundError} Se a quadra não existir.
 * @throws {ConflictError} Se o novo nome colidir com outra quadra.
 */
function atualizar(idBruto, entrada) {
  const id = validarId(idBruto);
  const atual = quadraData.buscarPorId(id);
  if (!atual) {
    throw new NotFoundError('Quadra não encontrada.');
  }

  const mesclado = {
    nome: entrada?.nome !== undefined ? entrada.nome : atual.nome,
    tipo_piso: entrada?.tipo_piso !== undefined ? entrada.tipo_piso : atual.tipo_piso,
    ativa: entrada?.ativa !== undefined ? entrada.ativa : atual.ativa
  };

  const dados = validarDadosQuadra(mesclado);
  const outraComMesmoNome = quadraData.buscarPorNome(dados.nome);
  if (outraComMesmoNome && outraComMesmoNome.id !== id) {
    throw new ConflictError('Já existe outra quadra com este nome.');
  }

  const atualizada = quadraData.atualizarQuadra(id, dados);
  return {
    ...atualizada,
    ativa: Boolean(atualizada.ativa)
  };
}

/**
 * Monta a grade completa de disponibilidade (17h às 22h) das quadras ativas em uma data.
 * @param {unknown} dataBruta - Data no formato YYYY-MM-DD.
 * @returns {{ data: string, horarios_funcionamento: string[], resumo: { total_slots: number, disponiveis: number, ocupados: number }, quadras: Array<object> }} Grade de horários por quadra.
 * @throws {ValidationError} Se a data for inválida.
 */
function listarDisponibilidadePorData(dataBruta) {
  const data = validarDataISO(dataBruta);
  const quadrasAtivas = quadraData.listarQuadras(true).filter((q) => q.ativa === 1);
  const ocupados = quadraData.listarHorariosOcupadosNaData(data);

  // Set com chave composta "quadraId|horario" permite lookup O(1) ao montar a grade.
  const mapaOcupados = new Set(ocupados.map((item) => `${item.quadra_id}|${item.horario}`));

  const quadrasComGrade = quadrasAtivas.map((quadra) => {
    const slots = HORARIOS_FUNCIONAMENTO.map((horario) => {
      const ocupado = mapaOcupados.has(`${quadra.id}|${horario}`);
      const horaFim = `${String(Number(horario.slice(0, 2)) + 1).padStart(2, '0')}:00`;
      return {
        horario,
        intervalo: `${horario} - ${horaFim}`,
        disponivel: !ocupado
      };
    });

    return {
      id: quadra.id,
      nome: quadra.nome,
      tipo_piso: quadra.tipo_piso,
      slots
    };
  });

  // Agrega contadores globais da data usando reduce sobre os slots de todas as quadras.
  const resumo = quadrasComGrade.reduce(
    (acumulador, quadra) => {
      const livresNaQuadra = quadra.slots.filter((s) => s.disponivel).length;
      const ocupadosNaQuadra = quadra.slots.length - livresNaQuadra;
      return {
        total_slots: acumulador.total_slots + quadra.slots.length,
        disponiveis: acumulador.disponiveis + livresNaQuadra,
        ocupados: acumulador.ocupados + ocupadosNaQuadra
      };
    },
    { total_slots: 0, disponiveis: 0, ocupados: 0 }
  );

  return {
    data,
    horarios_funcionamento: HORARIOS_FUNCIONAMENTO,
    resumo,
    quadras: quadrasComGrade
  };
}

/**
 * Retorna o relatório consolidado de reservas por quadra (uso administrativo).
 * @returns {{ totais_arena: { quadras: number, reservas_ativas: number, reservas_canceladas: number }, por_quadra: Array<object> }} Relatório agregado.
 */
function obterRelatorioOcupacao() {
  const porQuadra = quadraData.gerarRelatorioOcupacao().map((item) => ({
    ...item,
    ativa: Boolean(item.ativa)
  }));

  const totaisArena = porQuadra.reduce(
    (acc, linha) => ({
      quadras: acc.quadras + 1,
      reservas_ativas: acc.reservas_ativas + linha.reservas_ativas,
      reservas_canceladas: acc.reservas_canceladas + linha.reservas_canceladas
    }),
    { quadras: 0, reservas_ativas: 0, reservas_canceladas: 0 }
  );

  return {
    totais_arena: totaisArena,
    por_quadra: porQuadra
  };
}

module.exports = {
  HORARIOS_FUNCIONAMENTO,
  validarDataISO,
  listar,
  buscarPorId,
  criar,
  atualizar,
  listarDisponibilidadePorData,
  obterRelatorioOcupacao
};