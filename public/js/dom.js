/**
 * Auxiliares de manipulação segura do DOM (textContent) e exibição dos 4 estados de tela.
 * Camada: Front-end (Apresentação / Utilitários de DOM).
 */

/**
 * Cria um elemento HTML definindo classes e texto de forma segura com textContent.
 * @param {string} tag - Nome da tag HTML.
 * @param {{ classe?: string, texto?: string, tipo?: string }} [opcoes={}] - Atributos iniciais.
 * @returns {HTMLElement} Elemento construído.
 */
export function criarElemento(tag, opcoes = {}) {
  const elemento = document.createElement(tag);
  if (opcoes.classe) {
    elemento.className = opcoes.classe;
  }
  if (opcoes.tipo) {
    elemento.type = opcoes.tipo;
  }
  if (opcoes.texto !== undefined) {
    // Segurança (prevenção de XSS): usar sempre textContent e nunca innerHTML
    // para impedir que qualquer texto vindo do usuário ou da API vire HTML executável.
    elemento.textContent = String(opcoes.texto);
  }
  return elemento;
}

/**
 * Exibe um alerta temporário no topo da página usando textContent.
 * @param {'sucesso' | 'erro'} tipo - Tipo visual do alerta.
 * @param {string} mensagem - Texto a exibir.
 * @returns {void}
 */
export function mostrarAlertaGlobal(tipo, mensagem) {
  const alerta = document.getElementById('alerta-global');
  alerta.className = `alerta ${tipo === 'sucesso' ? 'alerta-sucesso' : 'alerta-erro'}`;
  alerta.textContent = mensagem;
}

/**
 * Oculta o alerta global da tela.
 * @returns {void}
 */
export function limparAlertaGlobal() {
  const alerta = document.getElementById('alerta-global');
  alerta.className = 'alerta oculto';
  alerta.textContent = '';
}

/**
 * Renderiza os estados carregando, vazio, erro ou sucesso em um container de estado.
 * @param {HTMLElement} container - Elemento alvo da mensagem de estado.
 * @param {{ estado: 'carregando' | 'vazio' | 'erro' | 'sucesso', mensagem?: string, aoTentarNovamente?: Function }} config - Configuração do estado.
 * @returns {void}
 */
export function renderizarEstadoTela(container, { estado, mensagem = '', aoTentarNovamente }) {
  container.replaceChildren();

  if (estado === 'sucesso') {
    return;
  }

  const caixa = criarElemento('div', {
    classe: estado === 'erro' ? 'estado-box estado-erro' : 'estado-box',
    texto: mensagem
  });

  if (estado === 'erro' && typeof aoTentarNovamente === 'function') {
    const quebra = document.createElement('div');
    quebra.style.marginTop = '0.75rem';
    const btnTentar = criarElemento('button', {
      classe: 'btn btn-secundario',
      tipo: 'button',
      texto: 'Tentar novamente'
    });
    btnTentar.addEventListener('click', aoTentarNovamente);
    quebra.appendChild(btnTentar);
    caixa.appendChild(quebra);
  }

  container.appendChild(caixa);
}