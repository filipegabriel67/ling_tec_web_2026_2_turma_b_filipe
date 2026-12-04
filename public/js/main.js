/**
 * Orquestra os módulos do front-end (autenticação e grade de horários).
 * Camada: Front-end (Inicialização).
 */

import { inicializarAuth } from './auth.js';
import { inicializarAgenda } from './agenda.js';
import { mostrarAlertaGlobal } from './dom.js';

let usuarioAtual = null;

const agenda = inicializarAgenda({
  aoSelecionarHorario: (slot) => {
    if (!usuarioAtual) {
      mostrarAlertaGlobal('erro', 'Faça login ou crie uma conta acima para reservar um horário.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // Na Etapa 7 conectaremos este clique diretamente ao formulário de criação de reserva.
    mostrarAlertaGlobal(
      'sucesso',
      `Horário selecionado: ${slot.quadraNome} em ${slot.data} às ${slot.horario}.`
    );
  }
});

inicializarAuth({
  aoMudarSessao: (usuario) => {
    usuarioAtual = usuario;
    agenda.recarregar();
  }
});