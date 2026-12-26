// Local: src/pages/LoginPage.jsx

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
// NOVO: Importar o nosso hook useAuth
import { useAuth } from '../context/AuthContext';
import { mensagemDeErro } from '../utils/mensagemDeErro.js';
import Versiculo from '../components/Versiculo';

export function LoginPage() {
  // NOVO: Obter a função de login do nosso contexto
  const { login } = useAuth();
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    console.log("Iniciando tentativa de login...");

    try {
      // ALTERADO: Usar a função 'login' do contexto em vez do AuthService diretamente
      await login(email, password);
      console.log("Login através do AuthContext bem-sucedido.");
      
      console.log("A tentar redirecionar para o dashboard...");
      navigate('/'); // Redireciona para o dashboard após o login
      console.log("Redirecionamento chamado.");

    } catch (err) {
      console.error("ERRO CAPTURADO no handleSubmit:", err);
      setError(mensagemDeErro(err, 'Não consegui entrar agora.',
        'Sem conexão. Tente entrar de novo quando o sinal voltar.'));
    } finally {
      setIsLoading(false);
    }
  };

  // O resto do seu componente JSX permanece exatamente o mesmo
  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-50">
      <div className="w-full max-w-md p-8 space-y-8 bg-white rounded-2xl shadow-md">
        <div className="text-center">
          <img src="/inksa-marca.png" alt="Inksa Logo" className="h-16 w-auto mx-auto mb-4" />
          <h1 className="text-3xl font-bold text-gray-800">Painel de Admin</h1>
          <p className="mt-2 text-gray-600">Bem-vindo(a). Por favor, faça login.</p>
        </div>
        <form className="space-y-6" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700">Email</label>
            <input id="email" name="email" type="email" placeholder="seu@email.com" autoCapitalize="none" autoCorrect="off" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 mt-1 text-base border border-gray-300 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-orange-400" />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700">Senha</label>
            <input id="password" name="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full px-3 py-2 mt-1 text-base border border-gray-300 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-orange-400" />
          </div>
          {error && <p className="text-sm text-red-600 text-center">{error}</p>}
          <div>
            <button type="submit" disabled={isLoading} className="w-full px-4 py-2 font-semibold text-white bg-gray-800 rounded-xl hover:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-900 disabled:bg-gray-400 min-h-[44px]">
              {isLoading ? 'A entrar...' : 'Entrar'}
            </button>
          </div>
        </form>

        <Versiculo />
      </div>
    </div>
  );
}