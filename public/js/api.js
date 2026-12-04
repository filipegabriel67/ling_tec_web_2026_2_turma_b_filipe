/**
 * Centraliza chamadas fetch para a API REST, gerenciamento de sessão JWT e tratamento de erros.
 * Camada: Front-end (Comunicação HTTP).
 */

const CHAVE_TOKEN = 'arena_bt_token';
const CHAVE_USUARIO = 'arena_bt_usuario';

/**
 * Obtém o token JWT salvo no navegador.
 * @returns {string | null} Token JWT ou null.
 */
export function obterToken() {
  return localStorage.getItem(CHAVE_TOKEN);
}

/**
 * Obtém os dados do usuário autenticado salvos localmente.
 * @returns {{ id: number, nome: string, email: string, papel: string } | null} Usuário ou null.
 */
export function obterUsuarioSalvo() {
  const bruto = localStorage.getItem(CHAVE_USUARIO);
  if (!bruto) {
    return null;
  }
  try {
    return JSON.parse(bruto);
  } catch (_erro) {
    return null;
  }
}

/**
 * Armazena token e perfil do usuário no localStorage após login/cadastro.
 * @param {string} token - JWT emitido pela API.
 * @param {object} usuario - Dados públicos do usuário.
 * @returns {void}
 */
export function salvarSessao(token, usuario) {
  localStorage.setItem(CHAVE_TOKEN, token);
  localStorage.setItem(CHAVE_USUARIO, JSON.stringify(usuario));
}

/**
 * Remove token e dados locais do usuário ao sair ou quando a sessão expira.
 * @returns {void}
 */
export function limparSessao() {
  localStorage.removeItem(CHAVE_TOKEN);
  localStorage.removeItem(CHAVE_USUARIO);
}

/**
 * Executa uma requisição HTTP via fetch tratando JSON, status 204 e erros padronizados da API.
 * @param {string} caminho - Caminho da API (ex.: '/api/quadras').
 * @param {{ method?: string, body?: object }} [opcoes={}] - Configurações da requisição.
 * @returns {Promise<any>} Corpo JSON decodificado ou null em respostas 204.
 * @throws {Error & { status?: number }} Erro com mensagem amigável retornada pelo servidor.
 */
export async function requisitarAPI(caminho, opcoes = {}) {
  const headers = {};
  const token = obterToken();

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let bodySerializado;
  if (opcoes.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    bodySerializado = JSON.stringify(opcoes.body);
  }

  let resposta;
  try {
    resposta = await fetch(caminho, {
      method: opcoes.method || 'GET',
      headers,
      body: bodySerializado
    });
  } catch (_erroRede) {
    throw new Error('Não foi possível conectar ao servidor. Verifique se a API está ativa.');
  }

  // Respostas 204 No Content (ex.: DELETE /api/reservas/:id) não possuem corpo JSON.
  if (resposta.status === 204) {
    return null;
  }

  let dados = null;
  try {
    dados = await resposta.json();
  } catch (_erroJson) {
    dados = null;
  }

  if (!resposta.ok) {
    const mensagem = dados?.erro || `Erro inesperado na requisição (HTTP ${resposta.status}).`;
    const erro = new Error(mensagem);
    erro.status = resposta.status;
    throw erro;
  }

  return dados;
}