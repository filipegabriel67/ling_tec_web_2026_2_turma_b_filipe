/**
 * Orquestra os módulos do front-end (autenticação, grade, reservas e painel administrativo).
 * Camada: Front-end (Inicialização).
 */

import { inicializarAuth } from './auth.js';
import { inicializarAgenda } from './agenda.js';
import { inicializarReservas } from './reservas.js';
import { inicializarAdmin } from './admin.js';
import { mostrarAlertaGlobal } from './dom.js';

let usuarioAtual = null;

const agenda = inicializarAgenda({
  aoSelecionarHorario: (slot) => {
    if (!usuarioAtual) {
      mostrarAlertaGlobal('erro', 'Faça login ou crie uma conta acima para reservar um horário.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    reservas.prepararNovaReserva(slot);
  }
});

const admin = inicializarAdmin({
  aoAlterarQuadras: () => {
    agenda.recarregar();
  }
});

const reservas = inicializarReservas({
  aoAlterarReservas: () => {
    agenda.recarregar();
    admin.recarregar();
  }
});

inicializarAuth({
  aoMudarSessao: async (usuario) => {
    usuarioAtual = usuario;
    await Promise.all([
      agenda.recarregar(),
      reservas.atualizarUsuario(usuario),
      admin.atualizarUsuario(usuario)
    ]);
  }
});