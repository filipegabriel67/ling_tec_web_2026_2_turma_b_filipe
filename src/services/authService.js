/**
 * Implementa validação de entrada, hash de senha com bcrypt e emissão de tokens JWT.
 * Camada: Serviços (Regras de Negócio e Segurança).
 */

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const usuarioData = require('../data/usuarioData');
const {
  ValidationError,
  UnauthorizedError,
  ConflictError,
  NotFoundError
} = require('../utils/errors');

const SALT_ROUNDS = 10;
const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Valida formato, tipo e faixa dos dados de entrada para cadastro de usuário.
 * @param {{ nome: unknown, email: unknown, senha: unknown }} entrada - Corpo bruto da requisição.
 * @returns {{ nome: string, email: string, senha: string }} Dados sanitizados e validados.
 * @throws {ValidationError} Se algum campo estiver ausente, com tipo incorreto ou fora da faixa.
 */
function validarDadosCadastro(entrada) {
  if (!entrada || typeof entrada !== 'object') {
    throw new ValidationError('Dados de cadastro inválidos.');
  }

  const { nome, email, senha } = entrada;

  if (typeof nome !== 'string' || nome.trim().length < 2 || nome.trim().length > 80) {
    throw new ValidationError('O nome deve ser um texto entre 2 e 80 caracteres.');
  }

  if (typeof email !== 'string' || !REGEX_EMAIL.test(email.trim()) || email.trim().length > 120) {
    throw new ValidationError('Informe um e-mail válido com até 120 caracteres.');
  }

  if (typeof senha !== 'string' || senha.length < 6 || senha.length > 100) {
    throw new ValidationError('A senha deve ter entre 6 e 100 caracteres.');
  }

  return {
    nome: nome.trim(),
    email: email.trim().toLowerCase(),
    senha
  };
}

/**
 * Valida os campos de login antes de consultar o banco ou rodar bcrypt.
 * @param {{ email: unknown, senha: unknown }} entrada - Credenciais enviadas pelo cliente.
 * @returns {{ email: string, senha: string }} Credenciais normalizadas.
 * @throws {ValidationError} Se e-mail ou senha não forem strings válidas.
 */
function validarDadosLogin(entrada) {
  if (!entrada || typeof entrada !== 'object') {
    throw new ValidationError('Dados de login inválidos.');
  }

  const { email, senha } = entrada;

  if (typeof email !== 'string' || !REGEX_EMAIL.test(email.trim())) {
    throw new ValidationError('Informe um e-mail válido.');
  }

  if (typeof senha !== 'string' || senha.length === 0 || senha.length > 100) {
    throw new ValidationError('Informe a senha.');
  }

  return {
    email: email.trim().toLowerCase(),
    senha
  };
}

/**
 * Cadastra um novo usuário com papel padrão 'jogador' e senha protegida por bcrypt.
 * @param {{ nome: unknown, email: unknown, senha: unknown }} entrada - Dados de cadastro.
 * @returns {Promise<{ usuario: object, token: string }>} Usuário criado (sem senha) e token JWT.
 * @throws {ValidationError} Se os dados forem inválidos.
 * @throws {ConflictError} Se o e-mail já estiver cadastrado.
 */
async function registrar(entrada) {
  const { nome, email, senha } = validarDadosCadastro(entrada);

  const existente = usuarioData.buscarPorEmail(email);
  if (existente) {
    throw new ConflictError('Já existe uma conta cadastrada com este e-mail.');
  }

  // Segurança: senha nunca é armazenada em texto puro; bcrypt gera salt aleatório por usuário.
  const senhaHash = await bcrypt.hash(senha, SALT_ROUNDS);

  // Segurança (prevenção de escalação de privilégio): o cadastro público sempre fixa
  // o papel como 'jogador', ignorando qualquer campo 'papel' enviado pelo cliente.
  const usuario = usuarioData.criarUsuario({
    nome,
    email,
    senhaHash,
    papel: 'jogador'
  });

  const token = gerarToken(usuario);
  return { usuario, token };
}

/**
 * Autentica um usuário existente e emite um token JWT contendo id e papel.
 * @param {{ email: unknown, senha: unknown }} entrada - E-mail e senha do usuário.
 * @returns {Promise<{ usuario: object, token: string }>} Dados públicos do usuário e token JWT.
 * @throws {ValidationError} Se o formato dos campos for inválido.
 * @throws {UnauthorizedError} Se e-mail ou senha não conferirem.
 */
async function autenticar(entrada) {
  const { email, senha } = validarDadosLogin(entrada);
  const usuario = usuarioData.buscarPorEmail(email);

  // Segurança: retornamos exatamente a mesma mensagem genérica para e-mail inexistente
  // e senha errada, evitando enumeração de contas cadastradas no sistema.
  if (!usuario) {
    throw new UnauthorizedError('E-mail ou senha inválidos.');
  }

  const senhaConfere = await bcrypt.compare(senha, usuario.senha_hash);
  if (!senhaConfere) {
    throw new UnauthorizedError('E-mail ou senha inválidos.');
  }

  const usuarioPublico = {
    id: usuario.id,
    nome: usuario.nome,
    email: usuario.email,
    papel: usuario.papel,
    criado_em: usuario.criado_em
  };

  const token = gerarToken(usuarioPublico);
  return { usuario: usuarioPublico, token };
}

/**
 * Obtém o perfil atualizado do usuário autenticado pelo ID do token.
 * @param {number} usuarioId - ID extraído do JWT verificado.
 * @returns {{ id: number, nome: string, email: string, papel: string, criado_em: string }} Perfil público.
 * @throws {NotFoundError} Se o usuário não existir mais no banco.
 */
function obterPerfil(usuarioId) {
  const usuario = usuarioData.buscarPorId(usuarioId);
  if (!usuario) {
    throw new NotFoundError('Usuário autenticado não encontrado.');
  }
  return usuario;
}

/**
 * Gera um JWT assinado com tempo de expiração configurado.
 * @param {{ id: number, nome: string, email: string, papel: string }} usuario - Dados do usuário.
 * @returns {string} Token JWT assinado.
 */
function gerarToken(usuario) {
  // Segurança: colocamos apenas informações não sensíveis no payload (JWT é assinado, não criptografado).
  return jwt.sign(
    {
      sub: usuario.id,
      nome: usuario.nome,
      papel: usuario.papel
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

module.exports = {
  registrar,
  autenticar,
  obterPerfil
};