// src/services/pedidos.js
//
// A tela de Pedidos. Até 30/12/2026 o detalhe de um pedido não existia em
// lugar nenhum do admin: a aba Transações do /relatorios mostra 8 colunas e a
// tabela `orders` tem 57. Para saber se um pedido saiu certo era preciso abrir
// o banco e escrever SQL à mão.
//
// São duas rotas de LEITURA. Arquivar e devolver à fila continuam onde sempre
// estiveram, cada uma com o seu próprio registro de auditoria.

import { API_BASE_URL as API_BASE } from './api';
import { apiFetch } from './apiClient';

function getAuthToken() {
  try {
    return localStorage.getItem('adminAuthToken') || '';
  } catch {
    return '';
  }
}

async function request(path, { params } = {}) {
  if (!API_BASE) {
    throw new Error('VITE_API_BASE_URL não configurado. Defina no .env.local');
  }

  const url = new URL(`${API_BASE}${path}`);
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
    });
  }

  const res = await apiFetch(url.toString(), {
    headers: {
      'Content-Type': 'application/json',
      ...(getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {}),
    },
  });

  // A mensagem do servidor é melhor que "falhou": ela diz 404 "Pedido não
  // encontrado" em vez de deixar a tela adivinhar.
  if (!res.ok) {
    let detalhe = '';
    try {
      const j = await res.json();
      detalhe = j?.message || j?.error || '';
    } catch {
      detalhe = '';
    }
    throw new Error(detalhe || `A consulta falhou (${res.status}).`);
  }

  const j = await res.json();
  return j?.data ?? j;
}

export const pedidosApi = {
  listar: (params) => request('/api/admin/pedidos', { params }),
  dossie: (id) => request(`/api/admin/pedidos/${id}`),
};
