/**
 * Gerencia criação, listagem, remarcação e cancelamento de reservas no front-end.
 * Camada: Front-end (Reservas do Usuário).
 */

import { requisitarAPI } from './api.js';
import {
  criarElemento,
  mostrarAlertaGlobal,
  limparAlertaGlobal,
  renderizarEstadoTela
} from './dom.js';

const HORARIOS_FUNCIONAMENTO = ['17:00', '18:00', '19:00', '20:00', '21:00'];

/**
 * Inicializa a seção de reservas do usuário autenticado (ou visão geral para admin).
 * @param {{ aoAlterarReservas: () => void }} opcoes - Callback para atualizar grade/relatório após mudanças.
 * @returns {{ atualizarUsuario: (usuario: object | null) => Promise<void>, prepararNovaReserva: (slot: object) => void, recarregar: () => Promise<void> }} Controladores da seção.
 */
export function inicializarReservas({ aoAlterarReservas }) {
  const secao = document.getElementById('secao-minhas-reservas');
  let usuarioAtual = null;
  let slotSelecionado = null;
  let reservaEmEdicao = null;
  let enviandoAcao = false;

  // Estrutura base montada com DOM seguro (sem innerHTML).
  const cabecalho = criarElemento('div', { classe: 'cabecalho-secao' });
  const titulos = document.createElement('div');
  const tituloSecao = criarElemento('h2', { texto: 'Minhas Reservas' });
  const subtituloSecao = criarElemento('p', {
    classe: 'texto-apoio',
    texto: 'Clique em um horário livre acima para agendar ou gerencie suas reservas abaixo.'
  });
  titulos.appendChild(tituloSecao);
  titulos.appendChild(subtituloSecao);

  const btnRecarregar = criarElemento('button', {
    classe: 'btn btn-secundario',
    tipo: 'button',
    texto: 'Atualizar lista'
  });
  cabecalho.appendChild(titulos);
  cabecalho.appendChild(btnRecarregar);

  const painelConfirmacao = criarElemento('div', { classe: 'painel-acao oculto' });
  const painelEdicao = criarElemento('div', { classe: 'painel-acao oculto' });
  const resumoPills = criarElemento('div', { classe: 'resumo-pills oculto' });
  const containerEstado = criarElemento('div', { classe: 'estado-container' });
  const containerTabela = criarElemento('div', { classe: 'tabela-wrapper' });

  secao.replaceChildren(
    cabecalho,
    painelConfirmacao,
    painelEdicao,
    resumoPills,
    containerEstado,
    containerTabela
  );

  function renderizarPainelConfirmacao() {
    painelConfirmacao.replaceChildren();
    if (!slotSelecionado) {
      painelConfirmacao.classList.add('oculto');
      return;
    }

    painelConfirmacao.classList.remove('oculto');
    const titulo = criarElemento('h3', { texto: 'Confirmar novo agendamento' });
    const resumo = criarElemento('p', {
      texto: `${slotSelecionado.quadraNome} • Data: ${slotSelecionado.data} • Horário: ${slotSelecionado.horario}`
    });

    const form = criarElemento('form', { classe: 'formulario' });
    const labelObs = criarElemento('label', { texto: 'Observação (opcional)' });
    labelObs.htmlFor = 'nova-reserva-obs';

    const inputObs = criarElemento('input', { tipo: 'text' });
    inputObs.id = 'nova-reserva-obs';
    inputObs.maxLength = 200;
    inputObs.placeholder = 'Ex.: Jogo em dupla mista';

    const linhaBotoes = criarElemento('div', { classe: 'linha-botoes' });
    const btnConfirmar = criarElemento('button', {
      classe: 'btn btn-primario',
      tipo: 'submit',
      texto: 'Confirmar reserva'
    });
    const btnCancelarPainel = criarElemento('button', {
      classe: 'btn btn-secundario',
      tipo: 'button',
      texto: 'Cancelar'
    });

    btnCancelarPainel.addEventListener('click', () => {
      slotSelecionado = null;
      renderizarPainelConfirmacao();
    });

    form.addEventListener('submit', async (evento) => {
      evento.preventDefault();
      // Proteção contra clique duplo: impede enviar duas requisições POST idênticas.
      if (enviandoAcao || !slotSelecionado) {
        return;
      }

      enviandoAcao = true;
      btnConfirmar.disabled = true;
      btnConfirmar.textContent = 'Reservando...';
      limparAlertaGlobal();

      try {
        await requisitarAPI('/api/reservas', {
          method: 'POST',
          body: {
            quadra_id: slotSelecionado.quadraId,
            data: slotSelecionado.data,
            horario: slotSelecionado.horario,
            observacao: inputObs.value
          }
        });

        mostrarAlertaGlobal(
          'sucesso',
          `Reserva confirmada na ${slotSelecionado.quadraNome} em ${slotSelecionado.data} às ${slotSelecionado.horario}!`
        );
        slotSelecionado = null;
        renderizarPainelConfirmacao();
        await carregarReservas();
        aoAlterarReservas();
      } catch (erro) {
        mostrarAlertaGlobal('erro', erro.message);
      } finally {
        enviandoAcao = false;
        btnConfirmar.disabled = false;
        btnConfirmar.textContent = 'Confirmar reserva';
      }
    });

    linhaBotoes.appendChild(btnConfirmar);
    linhaBotoes.appendChild(btnCancelarPainel);
    form.appendChild(labelObs);
    form.appendChild(inputObs);
    form.appendChild(linhaBotoes);

    painelConfirmacao.appendChild(titulo);
    painelConfirmacao.appendChild(resumo);
    painelConfirmacao.appendChild(form);
  }

  async function renderizarPainelEdicao() {
    painelEdicao.replaceChildren();
    if (!reservaEmEdicao) {
      painelEdicao.classList.add('oculto');
      return;
    }

    painelEdicao.classList.remove('oculto');
    const titulo = criarElemento('h3', {
      texto: `Remarcar / Editar Reserva #${reservaEmEdicao.id}`
    });

    let quadrasAtivas = [];
    try {
      const dadosQuadras = await requisitarAPI('/api/quadras?ativas=true');
      quadrasAtivas = dadosQuadras.quadras || [];
    } catch (_erro) {
      quadrasAtivas = [{ id: reservaEmEdicao.quadra_id, nome: reservaEmEdicao.quadra_nome }];
    }

    const form = criarElemento('form', { classe: 'formulario' });
    const grid = criarElemento('div', { classe: 'grid-form-admin' });

    // Campo Quadra
    const grupoQuadra = criarElemento('div', { classe: 'campo-grupo' });
    const labelQuadra = criarElemento('label', { texto: 'Quadra' });
    const selectQuadra = document.createElement('select');
    quadrasAtivas.forEach((q) => {
      const opt = criarElemento('option', { texto: q.nome });
      opt.value = String(q.id);
      if (q.id === reservaEmEdicao.quadra_id) {
        opt.selected = true;
      }
      selectQuadra.appendChild(opt);
    });
    grupoQuadra.appendChild(labelQuadra);
    grupoQuadra.appendChild(selectQuadra);

    // Campo Data
    const grupoData = criarElemento('div', { classe: 'campo-grupo' });
    const labelData = criarElemento('label', { texto: 'Data' });
    const inputData = criarElemento('input', { tipo: 'date' });
    inputData.required = true;
    inputData.value = reservaEmEdicao.data;
    grupoData.appendChild(labelData);
    grupoData.appendChild(inputData);

    // Campo Horário
    const grupoHorario = criarElemento('div', { classe: 'campo-grupo' });
    const labelHorario = criarElemento('label', { texto: 'Horário (17h–22h)' });
    const selectHorario = document.createElement('select');
    HORARIOS_FUNCIONAMENTO.forEach((h) => {
      const opt = criarElemento('option', { texto: h });
      opt.value = h;
      if (h === reservaEmEdicao.horario) {
        opt.selected = true;
      }
      selectHorario.appendChild(opt);
    });
    grupoHorario.appendChild(labelHorario);
    grupoHorario.appendChild(selectHorario);

    // Campo Observação
    const grupoObs = criarElemento('div', { classe: 'campo-grupo' });
    const labelObs = criarElemento('label', { texto: 'Observação' });
    const inputObs = criarElemento('input', { tipo: 'text' });
    inputObs.maxLength = 200;
    inputObs.value = reservaEmEdicao.observacao || '';
    grupoObs.appendChild(labelObs);
    grupoObs.appendChild(inputObs);

    grid.appendChild(grupoQuadra);
    grid.appendChild(grupoData);
    grid.appendChild(grupoHorario);
    grid.appendChild(grupoObs);

    const linhaBotoes = criarElemento('div', { classe: 'linha-botoes' });
    const btnSalvar = criarElemento('button', {
      classe: 'btn btn-primario',
      tipo: 'submit',
      texto: 'Salvar alterações'
    });
    const btnFechar = criarElemento('button', {
      classe: 'btn btn-secundario',
      tipo: 'button',
      texto: 'Fechar'
    });

    btnFechar.addEventListener('click', () => {
      reservaEmEdicao = null;
      renderizarPainelEdicao();
    });

    form.addEventListener('submit', async (evento) => {
      evento.preventDefault();
      if (enviandoAcao || !reservaEmEdicao) {
        return;
      }

      enviandoAcao = true;
      btnSalvar.disabled = true;
      btnSalvar.textContent = 'Salvando...';
      limparAlertaGlobal();

      try {
        await requisitarAPI(`/api/reservas/${reservaEmEdicao.id}`, {
          method: 'PATCH',
          body: {
            quadra_id: Number(selectQuadra.value),
            data: inputData.value,
            horario: selectHorario.value,
            observacao: inputObs.value
          }
        });

        mostrarAlertaGlobal('sucesso', `Reserva #${reservaEmEdicao.id} atualizada com sucesso.`);
        reservaEmEdicao = null;
        renderizarPainelEdicao();
        await carregarReservas();
        aoAlterarReservas();
      } catch (erro) {
        mostrarAlertaGlobal('erro', erro.message);
      } finally {
        enviandoAcao = false;
        btnSalvar.disabled = false;
        btnSalvar.textContent = 'Salvar alterações';
      }
    });

    linhaBotoes.appendChild(btnSalvar);
    linhaBotoes.appendChild(btnFechar);
    form.appendChild(grid);
    form.appendChild(linhaBotoes);

    painelEdicao.appendChild(titulo);
    painelEdicao.appendChild(form);
  }

  async function cancelarReserva(reserva, botao) {
    if (enviandoAcao) {
      return;
    }

    enviandoAcao = true;
    botao.disabled = true;
    botao.textContent = 'Cancelando...';
    limparAlertaGlobal();

    try {
      await requisitarAPI(`/api/reservas/${reserva.id}`, { method: 'DELETE' });
      mostrarAlertaGlobal('sucesso', `Reserva #${reserva.id} cancelada e horário liberado.`);
      await carregarReservas();
      aoAlterarReservas();
    } catch (erro) {
      mostrarAlertaGlobal('erro', erro.message);
      botao.disabled = false;
      botao.textContent = 'Cancelar';
    } finally {
      enviandoAcao = false;
    }
  }

  async function carregarReservas() {
    if (!usuarioAtual) {
      return;
    }

    containerTabela.replaceChildren();
    resumoPills.replaceChildren();
    resumoPills.classList.add('oculto');

    // Estado 1: Carregando
    renderizarEstadoTela(containerEstado, {
      estado: 'carregando',
      mensagem: 'Carregando reservas...'
    });

    try {
      const dados = await requisitarAPI('/api/reservas');

      // Estado 2: Vazio
      if (!dados.reservas || dados.reservas.length === 0) {
        renderizarEstadoTela(containerEstado, {
          estado: 'vazio',
          mensagem: 'Nenhuma reserva encontrada até o momento.'
        });
        return;
      }

      // Estado 4: Sucesso
      renderizarEstadoTela(containerEstado, { estado: 'sucesso' });

      resumoPills.classList.remove('oculto');
      resumoPills.appendChild(
        criarElemento('span', { classe: 'pill', texto: `Total: ${dados.resumo.total}` })
      );
      resumoPills.appendChild(
        criarElemento('span', { classe: 'pill', texto: `Ativas: ${dados.resumo.ativas}` })
      );
      resumoPills.appendChild(
        criarElemento('span', { classe: 'pill', texto: `Canceladas: ${dados.resumo.canceladas}` })
      );

      const tabela = document.createElement('table');
      const thead = document.createElement('thead');
      const trCab = document.createElement('tr');

      const colunas =
        usuarioAtual.papel === 'admin'
          ? ['ID', 'Jogador', 'Quadra', 'Data', 'Horário', 'Status', 'Observação', 'Ações']
          : ['ID', 'Quadra', 'Data', 'Horário', 'Status', 'Observação', 'Ações'];

      colunas.forEach((col) => trCab.appendChild(criarElemento('th', { texto: col })));
      thead.appendChild(trCab);

      const tbody = document.createElement('tbody');
      dados.reservas.forEach((reserva) => {
        const tr = document.createElement('tr');
        tr.appendChild(criarElemento('td', { texto: `#${reserva.id}` }));

        if (usuarioAtual.papel === 'admin') {
          tr.appendChild(criarElemento('td', { texto: reserva.usuario_nome }));
        }

        // Segurança: todo dado retornado pela API é inserido via textContent (nunca innerHTML).
        tr.appendChild(criarElemento('td', { texto: reserva.quadra_nome }));
        tr.appendChild(criarElemento('td', { texto: reserva.data }));
        tr.appendChild(criarElemento('td', { texto: reserva.horario }));

        const tdStatus = document.createElement('td');
        tdStatus.appendChild(
          criarElemento('span', {
            classe: `badge-status ${reserva.status === 'ativa' ? 'badge-ativa' : 'badge-cancelada'}`,
            texto: reserva.status === 'ativa' ? 'Ativa' : 'Cancelada'
          })
        );
        tr.appendChild(tdStatus);

        tr.appendChild(criarElemento('td', { texto: reserva.observacao || '-' }));

        const tdAcoes = document.createElement('td');
        if (reserva.status === 'ativa') {
          const caixaAcoes = criarElemento('div', { classe: 'acoes-linha' });

          const btnEditar = criarElemento('button', {
            classe: 'btn btn-secundario',
            tipo: 'button',
            texto: 'Remarcar'
          });
          btnEditar.addEventListener('click', () => {
            reservaEmEdicao = reserva;
            renderizarPainelEdicao();
            painelEdicao.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          });

          const btnCancelar = criarElemento('button', {
            classe: 'btn btn-perigo',
            tipo: 'button',
            texto: 'Cancelar'
          });
          btnCancelar.addEventListener('click', () => cancelarReserva(reserva, btnCancelar));

          caixaAcoes.appendChild(btnEditar);
          caixaAcoes.appendChild(btnCancelar);
          tdAcoes.appendChild(caixaAcoes);
        } else {
          tdAcoes.appendChild(criarElemento('span', { texto: '-' }));
        }
        tr.appendChild(tdAcoes);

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
        aoTentarNovamente: carregarReservas
      });
    }
  }

  btnRecarregar.addEventListener('click', carregarReservas);

  return {
    async atualizarUsuario(usuario) {
      usuarioAtual = usuario;
      slotSelecionado = null;
      reservaEmEdicao = null;
      renderizarPainelConfirmacao();
      renderizarPainelEdicao();

      if (!usuario) {
        secao.classList.add('oculto');
        return;
      }

      tituloSecao.textContent =
        usuario.papel === 'admin' ? 'Todas as Reservas da Arena' : 'Minhas Reservas';
      secao.classList.remove('oculto');
      await carregarReservas();
    },

    prepararNovaReserva(slot) {
      slotSelecionado = slot;
      reservaEmEdicao = null;
      renderizarPainelEdicao();
      renderizarPainelConfirmacao();
      secao.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },

    recarregar: carregarReservas
  };
}