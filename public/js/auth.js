/**
 * Gerencia formulários de login/cadastro, sessão JWT e proteção contra clique duplo.
 * Camada: Front-end (Autenticação).
 */

import { requisitarAPI, obterToken, salvarSessao, limparSessao } from './api.js';
import { mostrarAlertaGlobal, limparAlertaGlobal } from './dom.js';

/**
 * Inicializa eventos de login, cadastro, alternância de abas e restauração de sessão.
 * @param {{ aoMudarSessao: (usuario: object | null) => void }} callbacks - Callback disparado ao entrar/sair.
 * @returns {Promise<void>}
 */
export async function inicializarAuth({ aoMudarSessao }) {
  const secaoAuth = document.getElementById('secao-auth');
  const barraUsuario = document.getElementById('barra-usuario');
  const usuarioLogadoTexto = document.getElementById('usuario-logado-texto');
  const btnSair = document.getElementById('btn-sair');

  const tabLogin = document.getElementById('tab-login');
  const tabCadastro = document.getElementById('tab-cadastro');
  const formLogin = document.getElementById('form-login');
  const formCadastro = document.getElementById('form-cadastro');
  const btnLoginSubmit = document.getElementById('btn-login-submit');
  const btnCadastroSubmit = document.getElementById('btn-cadastro-submit');

  let enviandoLogin = false;
  let enviandoCadastro = false;

  function atualizarInterfaceSessao(usuario) {
    if (usuario) {
      secaoAuth.classList.add('oculto');
      barraUsuario.classList.remove('oculto');
      usuarioLogadoTexto.textContent = `${usuario.nome} (${usuario.papel})`;
    } else {
      secaoAuth.classList.remove('oculto');
      barraUsuario.classList.add('oculto');
      usuarioLogadoTexto.textContent = '';
    }
    aoMudarSessao(usuario);
  }

  tabLogin.addEventListener('click', () => {
    tabLogin.classList.add('ativa');
    tabCadastro.classList.remove('ativa');
    formLogin.classList.remove('oculto');
    formCadastro.classList.add('oculto');
    limparAlertaGlobal();
  });

  tabCadastro.addEventListener('click', () => {
    tabCadastro.classList.add('ativa');
    tabLogin.classList.remove('ativa');
    formCadastro.classList.remove('oculto');
    formLogin.classList.add('oculto');
    limparAlertaGlobal();
  });

  formLogin.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    // Proteção contra clique duplo: bloqueia novo envio enquanto a requisição está em andamento.
    if (enviandoLogin) {
      return;
    }

    enviandoLogin = true;
    btnLoginSubmit.disabled = true;
    btnLoginSubmit.textContent = 'Entrando...';
    limparAlertaGlobal();

    try {
      const email = document.getElementById('login-email').value;
      const senha = document.getElementById('login-senha').value;

      const dados = await requisitarAPI('/api/auth/login', {
        method: 'POST',
        body: { email, senha }
      });

      salvarSessao(dados.token, dados.usuario);
      formLogin.reset();
      mostrarAlertaGlobal('sucesso', `Bem-vindo(a), ${dados.usuario.nome}!`);
      atualizarInterfaceSessao(dados.usuario);
    } catch (erro) {
      mostrarAlertaGlobal('erro', erro.message);
    } finally {
      enviandoLogin = false;
      btnLoginSubmit.disabled = false;
      btnLoginSubmit.textContent = 'Entrar';
    }
  });

  formCadastro.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    // Proteção contra clique duplo no cadastro.
    if (enviandoCadastro) {
      return;
    }

    enviandoCadastro = true;
    btnCadastroSubmit.disabled = true;
    btnCadastroSubmit.textContent = 'Cadastrando...';
    limparAlertaGlobal();

    try {
      const nome = document.getElementById('cad-nome').value;
      const email = document.getElementById('cad-email').value;
      const senha = document.getElementById('cad-senha').value;

      const dados = await requisitarAPI('/api/auth/register', {
        method: 'POST',
        body: { nome, email, senha }
      });

      salvarSessao(dados.token, dados.usuario);
      formCadastro.reset();
      mostrarAlertaGlobal('sucesso', 'Conta criada com sucesso!');
      atualizarInterfaceSessao(dados.usuario);
    } catch (erro) {
      mostrarAlertaGlobal('erro', erro.message);
    } finally {
      enviandoCadastro = false;
      btnCadastroSubmit.disabled = false;
      btnCadastroSubmit.textContent = 'Cadastrar';
    }
  });

  btnSair.addEventListener('click', () => {
    limparSessao();
    mostrarAlertaGlobal('sucesso', 'Você saiu da sua conta.');
    atualizarInterfaceSessao(null);
  });

  // Se houver token salvo, valida no servidor via /api/auth/me antes de restaurar a sessão.
  if (obterToken()) {
    try {
      const dados = await requisitarAPI('/api/auth/me');
      salvarSessao(obterToken(), dados.usuario);
      atualizarInterfaceSessao(dados.usuario);
    } catch (_erro) {
      limparSessao();
      atualizarInterfaceSessao(null);
    }
  } else {
    atualizarInterfaceSessao(null);
  }
}