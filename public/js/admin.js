/**
 * Painel administrativo para consultar relatório de ocupação (JOIN/COUNT) e gerenciar quadras.
 * Camada: Front-end (Administração).
 */

import { requisitarAPI } from './api.js';
import {
  criarElemento,
  mostrarAlertaGlobal,
  limparAlertaGlobal,
  renderizarEstadoTela
} from './dom.js';

/**
 * Inicializa o painel exclusivo de administradores.
 * @param {{ aoAlterarQuadras: () => void }} opcoes - Callback para atualizar grade após editar quadras.
 * @returns {{ atualizarUsuario: (usuario: object | null) => Promise<void>, recarregar: () => Promise<void> }} Controladores do painel.
 */
export function inicializarAdmin({ aoAlterarQuadras }) {
  const secao = document.getElementById('secao-admin');
  let usuarioAtual = null;
  let enviandoQuadra = false;

  const cabecalho = criarElemento('div', { classe: 'cabecalho-secao' });
  const titulos = document.createElement('div');
  titulos.appendChild(criarElemento('h2', { texto: 'Painel Administrativo — Ocupação e Quadras' }));
  titulos.appendChild(
    criarElemento('p', {
      classe: 'texto-apoio',
      texto: 'Relatório consolidado no banco (LEFT JOIN + COUNT/SUM) e gestão de quadras.'
    })
  );
  const btnAtualizar = criarElemento('button', {
    classe: 'btn btn-secundario',
    tipo: 'button',
    texto: 'Atualizar painel'
  });
  cabecalho.appendChild(titulos);
  cabecalho.appendChild(btnAtualizar);

  const resumoArena = criarElemento('div', { classe: 'resumo-pills oculto' });
  const containerEstado = criarElemento('div', { classe: 'estado-container' });
  const containerTabela = criarElemento('div', { classe: 'tabela-wrapper' });

  const divisor = criarElemento('hr', { classe: 'divisor-secao' });
  const tituloForm = criarElemento('h3', { texto: 'Cadastrar nova quadra' });
  const formNovaQuadra = criarElemento('form', { classe: 'grid-form-admin' });

  const grupoNome = criarElemento('div', { classe: 'campo-grupo' });
  const labelNome = criarElemento('label', { texto: 'Nome da quadra' });
  const inputNome = criarElemento('input', { tipo: 'text' });
  inputNome.required = true;
  inputNome.minLength = 3;
  inputNome.maxLength = 60;
  inputNome.placeholder = 'Ex.: Quadra 4 - Vento';
  grupoNome.appendChild(labelNome);
  grupoNome.appendChild(inputNome);

  const grupoPiso = criarElemento('div', { classe: 'campo-grupo' });
  const labelPiso = criarElemento('label', { texto: 'Tipo de piso' });
  const inputPiso = criarElemento('input', { tipo: 'text' });
  inputPiso.required = true;
  inputPiso.minLength = 3;
  inputPiso.maxLength = 60;
  inputPiso.placeholder = 'Ex.: Areia Fina Oficial';
  grupoPiso.appendChild(labelPiso);
  grupoPiso.appendChild(inputPiso);

  const btnCriarQuadra = criarElemento('button', {
    classe: 'btn btn-primario',
    tipo: 'submit',
    texto: 'Adicionar quadra'
  });

  formNovaQuadra.appendChild(grupoNome);
  formNovaQuadra.appendChild(grupoPiso);
  formNovaQuadra.appendChild(btnCriarQuadra);

  secao.replaceChildren(
    cabecalho,
    resumoArena,
    containerEstado,
    containerTabela,
    divisor,
    tituloForm,
    formNovaQuadra
  );

  async function alternarStatusQuadra(linha, botao) {
    botao.disabled = true;
    limparAlertaGlobal();
    try {
      await requisitarAPI(`/api/quadras/${linha.quadra_id}`, {
        method: 'PATCH',
        body: { ativa: !linha.ativa }
      });
      mostrarAlertaGlobal(
        'sucesso',
        `${linha.quadra_nome} foi ${linha.ativa ? 'desativada' : 'ativada'} com sucesso.`
      );
      await carregarPainel();
      aoAlterarQuadras();
    } catch (erro) {
      mostrarAlertaGlobal('erro', erro.message);
      botao.disabled = false;
    }
  }

  async function carregarPainel() {
    if (!usuarioAtual || usuarioAtual.papel !== 'admin') {
      return;
    }

    containerTabela.replaceChildren();
    resumoArena.replaceChildren();
    resumoArena.classList.add('oculto');

    // Estado 1: Carregando
    renderizarEstadoTela(containerEstado, {
      estado: 'carregando',
      mensagem: 'Carregando relatório administrativo...'
    });

    try {
      const relatorio = await requisitarAPI('/api/quadras/relatorio');

      // Estado 2: Vazio
      if (!relatorio.por_quadra || relatorio.por_quadra.length === 0) {
        renderizarEstadoTela(containerEstado, {
          estado: 'vazio',
          mensagem: 'Nenhuma quadra cadastrada na arena.'
        });
        return;
      }

      // Estado 4: Sucesso
      renderizarEstadoTela(containerEstado, { estado: 'sucesso' });

      resumoArena.classList.remove('oculto');
      resumoArena.appendChild(
        criarElemento('span', {
          classe: 'pill',
          texto: `Quadras: ${relatorio.totais_arena.quadras}`
        })
      );
      resumoArena.appendChild(
        criarElemento('span', {
          classe: 'pill',
          texto: `Reservas ativas: ${relatorio.totais_arena.reservas_ativas}`
        })
      );
      resumoArena.appendChild(
        criarElemento('span', {
          classe: 'pill',
          texto: `Canceladas: ${relatorio.totais_arena.reservas_canceladas}`
        })
      );

      const tabela = document.createElement('table');
      const thead = document.createElement('thead');
      const trCab = document.createElement('tr');
      ['Quadra', 'Piso', 'Status', 'Ativas', 'Canceladas', 'Total Histórico', 'Ação'].forEach(
        (col) => trCab.appendChild(criarElemento('th', { texto: col }))
      );
      thead.appendChild(trCab);

      const tbody = document.createElement('tbody');
      relatorio.por_quadra.forEach((linha) => {
        const tr = document.createElement('tr');
        tr.appendChild(criarElemento('td', { texto: linha.quadra_nome }));
        tr.appendChild(criarElemento('td', { texto: linha.tipo_piso }));

        const tdStatus = document.createElement('td');
        tdStatus.appendChild(
          criarElemento('span', {
            classe: `badge-status ${linha.ativa ? 'badge-ativa' : 'badge-cancelada'}`,
            texto: linha.ativa ? 'Ativa' : 'Inativa'
          })
        );
        tr.appendChild(tdStatus);

        tr.appendChild(criarElemento('td', { texto: String(linha.reservas_ativas) }));
        tr.appendChild(criarElemento('td', { texto: String(linha.reservas_canceladas) }));
        tr.appendChild(criarElemento('td', { texto: String(linha.total_registros) }));

        const tdAcao = document.createElement('td');
        const btnToggle = criarElemento('button', {
          classe: 'btn btn-secundario',
          tipo: 'button',
          texto: linha.ativa ? 'Desativar' : 'Ativar'
        });
        btnToggle.addEventListener('click', () => alternarStatusQuadra(linha, btnToggle));
        tdAcao.appendChild(btnToggle);
        tr.appendChild(tdAcao);

        tbody.appendChild(tr);
      });

      tabela.appendChild(thead);
      tabela.appendChild(tbody);
      containerTabela.appendChild(tabela);
    } catch (erro) {
      // Estado 3: Erro
      renderizarEstadoTela(containerEstado, {
        estado: 'erro',
        mensagem: erro.message,
        aoTentarNovamente: carregarPainel
      });
    }
  }

  formNovaQuadra.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    // Proteção contra clique duplo.
    if (enviandoQuadra) {
      return;
    }

    enviandoQuadra = true;
    btnCriarQuadra.disabled = true;
    btnCriarQuadra.textContent = 'Salvando...';
    limparAlertaGlobal();

    try {
      await requisitarAPI('/api/quadras', {
        method: 'POST',
        body: {
          nome: inputNome.value,
          tipo_piso: inputPiso.value
        }
      });

      formNovaQuadra.reset();
      mostrarAlertaGlobal('sucesso', 'Quadra cadastrada com sucesso!');
      await carregarPainel();
      aoAlterarQuadras();
    } catch (erro) {
      mostrarAlertaGlobal('erro', erro.message);
    } finally {
      enviandoQuadra = false;
      btnCriarQuadra.disabled = false;
      btnCriarQuadra.textContent = 'Adicionar quadra';
    }
  });

  btnAtualizar.addEventListener('click', carregarPainel);

  return {
    async atualizarUsuario(usuario) {
      usuarioAtual = usuario;
      // Nota de segurança: esconder a seção no front-end é apenas usabilidade (UX);
      // quem garante de fato a restrição de papel é o middleware exigirPapel('admin') no servidor.
      if (!usuario || usuario.papel !== 'admin') {
        secao.classList.add('oculto');
        return;
      }

      secao.classList.remove('oculto');
      await carregarPainel();
    },

    recarregar: carregarPainel
  };
}