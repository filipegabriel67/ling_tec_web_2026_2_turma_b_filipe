/**
 * Renderiza a grade de disponibilidade das 3 quadras (17h às 22h) com os 4 estados de tela.
 * Camada: Front-end (Grade de Horários).
 */

import { requisitarAPI } from './api.js';
import { criarElemento, renderizarEstadoTela } from './dom.js';

/**
 * Retorna a data de amanhã formatada em YYYY-MM-DD para iniciar a agenda em um dia útil futuro.
 * @returns {string} Data YYYY-MM-DD.
 */
function obterDataPadrao() {
  const data = new Date();
  data.setDate(data.getDate() + 1);
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

/**
 * Inicializa o controlador da grade de horários e carrega a disponibilidade inicial.
 * @param {{ aoSelecionarHorario: (slotSelecionado: { quadraId: number, quadraNome: string, data: string, horario: string }) => void }} opcoes - Callbacks de interação.
 * @returns {{ recarregar: () => Promise<void> }} Método público para atualizar a grade após reservas.
 */
export function inicializarAgenda({ aoSelecionarHorario }) {
  const inputData = document.getElementById('agenda-data');
  const btnAtualizar = document.getElementById('btn-atualizar-agenda');
  const containerEstado = document.getElementById('agenda-estado');
  const containerResumo = document.getElementById('agenda-resumo');
  const containerQuadras = document.getElementById('agenda-quadras');

  inputData.value = obterDataPadrao();

  async function carregarGrade() {
    const dataSelecionada = inputData.value;
    containerQuadras.replaceChildren();
    containerResumo.replaceChildren();
    containerResumo.classList.add('oculto');

    // Estado 1: Carregando
    renderizarEstadoTela(containerEstado, {
      estado: 'carregando',
      mensagem: 'Carregando horários disponíveis...'
    });

    try {
      const dados = await requisitarAPI(
        `/api/quadras/disponibilidade?data=${encodeURIComponent(dataSelecionada)}`
      );

      // Estado 2: Vazio (nenhuma quadra ativa no momento)
      if (!dados.quadras || dados.quadras.length === 0) {
        renderizarEstadoTela(containerEstado, {
          estado: 'vazio',
          mensagem: 'Nenhuma quadra ativa encontrada para esta data.'
        });
        return;
      }

      // Estado 4: Sucesso
      renderizarEstadoTela(containerEstado, { estado: 'sucesso' });

      containerResumo.classList.remove('oculto');
      containerResumo.appendChild(
        criarElemento('span', { classe: 'pill', texto: `Total de horários: ${dados.resumo.total_slots}` })
      );
      containerResumo.appendChild(
        criarElemento('span', { classe: 'pill', texto: `Livres: ${dados.resumo.disponiveis}` })
      );
      containerResumo.appendChild(
        criarElemento('span', { classe: 'pill', texto: `Ocupados: ${dados.resumo.ocupados}` })
      );

      dados.quadras.forEach((quadra) => {
        const card = criarElemento('article', { classe: 'card-quadra' });
        const titulo = criarElemento('h3', { texto: quadra.nome });
        const piso = criarElemento('p', { classe: 'piso-quadra', texto: `Piso: ${quadra.tipo_piso}` });
        const listaSlots = criarElemento('div', { classe: 'lista-slots' });

        quadra.slots.forEach((slot) => {
          const btnSlot = criarElemento('button', {
            tipo: 'button',
            classe: `slot-btn ${slot.disponivel ? 'slot-livre' : 'slot-ocupado'}`
          });

          const spanHorario = criarElemento('span', { texto: slot.intervalo });
          const spanStatus = criarElemento('span', {
            texto: slot.disponivel ? 'Livre — Reservar' : 'Ocupado'
          });

          btnSlot.appendChild(spanHorario);
          btnSlot.appendChild(spanStatus);

          if (!slot.disponivel) {
            btnSlot.disabled = true;
          } else {
            btnSlot.addEventListener('click', () => {
              aoSelecionarHorario({
                quadraId: quadra.id,
                quadraNome: quadra.nome,
                data: dados.data,
                horario: slot.horario
              });
            });
          }

          listaSlots.appendChild(btnSlot);
        });

        card.appendChild(titulo);
        card.appendChild(piso);
        card.appendChild(listaSlots);
        containerQuadras.appendChild(card);
      });
    } catch (erro) {
      // Estado 3: Erro (com botão de tentar novamente)
      renderizarEstadoTela(containerEstado, {
        estado: 'erro',
        mensagem: erro.message,
        aoTentarNovamente: carregarGrade
      });
    }
  }

  inputData.addEventListener('change', carregarGrade);
  btnAtualizar.addEventListener('click', carregarGrade);

  carregarGrade();

  return {
    recarregar: carregarGrade
  };
}