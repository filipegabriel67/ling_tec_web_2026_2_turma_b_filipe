/**
 * Define classes de erro de domínio/aplicação mapeadas para status HTTP adequados.
 * Camada: Utilitários / Transversal (Serviços -> Tratamento HTTP).
 */

/**
 * Erro base da aplicação para distinguir falhas previstas de regra/entrada de bugs inesperados.
 */
class AppError extends Error {
  /**
   * @param {string} message - Mensagem amigável para o cliente da API.
   * @param {number} statusCode - Código de status HTTP correspondente.
   * @param {string} code - Identificador simbólico do erro.
   */
  constructor(message, statusCode, code) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
  }
}

/** Erro 400 — dados inválidos ou malformados enviados pelo cliente. */
class ValidationError extends AppError {
  /** @param {string} message */
  constructor(message) {
    super(message, 400, 'VALIDATION_ERROR');
  }
}

/** Erro 401 — usuário não autenticado ou credenciais/token inválidos. */
class UnauthorizedError extends AppError {
  /** @param {string} [message='Autenticação obrigatória.'] */
  constructor(message = 'Autenticação obrigatória.') {
    super(message, 401, 'UNAUTHORIZED');
  }
}

/** Erro 403 — usuário autenticado, porém sem permissão para o recurso ou ação. */
class ForbiddenError extends AppError {
  /** @param {string} [message='Você não tem permissão para realizar esta ação.'] */
  constructor(message = 'Você não tem permissão para realizar esta ação.') {
    super(message, 403, 'FORBIDDEN');
  }
}

/** Erro 404 — recurso solicitado não existe. */
class NotFoundError extends AppError {
  /** @param {string} [message='Recurso não encontrado.'] */
  constructor(message = 'Recurso não encontrado.') {
    super(message, 404, 'NOT_FOUND');
  }
}

/** Erro 409 — operação viola uma regra de negócio ou estado atual (ex.: horário já reservado). */
class ConflictError extends AppError {
  /** @param {string} message */
  constructor(message) {
    super(message, 409, 'CONFLICT');
  }
}

module.exports = {
  AppError,
  ValidationError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError
};