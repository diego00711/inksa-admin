// src/components/ClientesAgoraModal.jsx
//
// A LISTA POR TRÁS DOS CARTÕES "CLIENTES COM O APP ABERTO" E "ATIVOS HOJE".
//
// Os dois cartões diziam um NÚMERO e paravam ali. Em 18/11/2026, logo depois
// do primeiro push da rifa, o cartão marcou 1 — e a única pergunta que
// importava era QUEM: se fosse quem recebeu o aviso, o push tinha funcionado;
// se fosse outra pessoa, não. O número estava certo e escondia justamente o
// que decidia o passo seguinte.
//
// Mesma doença, mesmo remédio da janela de entregadores (17/09) e da tela de
// carrinhos parados.
//
// ## O QUE CADA COLUNA QUER DIZER
//
// `last_seen` é PRESENÇA, não um botão. O app do cliente bate no servidor
// enquanto está aberto — cliente não tem "ficar online" como o entregador
// tem. Então "há 2h" aqui NÃO é problema de ninguém: quer dizer que a pessoa
// fechou o app. É por isso que nada nesta janela fica vermelho.
//
// O corte de 5 minutos é o mesmo do cartão, e vem do mesmo SQL no backend. Se
// cada um tivesse a sua régua, um dia o cartão diria 3 e a lista mostraria 2.
import React, { useCallback, useEffect, useState } from 'react';
import {
  Loader2, X, RefreshCw, MessageCircle, ShoppingCart, Ticket, BellRing, Wifi,
} from 'lucide-react';
import authService from '../services/authService';
import { API_BASE_URL } from '../services/api';
import { brl } from '../utils/dinheiro';
import { mensagemDeErro } from '../utils/mensagemDeErro.js';

function duracao(min) {
  if (min == null) return null;
  if (min < 1) return 'agora';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
}

function horaDe(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

// Número guardado com ou sem o 55 do Brasil. Até 11 dígitos = DDD + número,
// falta o país; o wa.me exige ele.
function linkWhatsApp(telefone) {
  let d = String(telefone || '').replace(/\D/g, '');
  if (!d) return null;
  if (d.length <= 11) d = `55${d}`;
  return `https://wa.me/${d}`;
}

function Linha({ c, aberto }) {
  const wa = linkWhatsApp(c.telefone);
  // O caso que pede ação: montou carrinho e não fechou, com o app ainda na
  // mão. É o único momento em que uma mensagem chega na hora certa.
  const quente = c.itens_carrinho > 0 && c.pedidos_hoje === 0;

  return (
    <li className={`rounded-lg border p-4 ${quente ? 'border-amber-200 bg-amber-50/40' : 'border-stone-200'}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-stone-900">{c.nome}</p>
          <p className="text-xs text-stone-500">
            {aberto ? 'com o app aberto' : `última vez às ${horaDe(c.last_seen)}`}
            {!aberto && c.min_sem_sinal != null && ` · há ${duracao(c.min_sem_sinal)}`}
          </p>
        </div>
        {aberto && (
          <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-800">
            <Wifi className="h-3 w-3" /> agora
          </span>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        {c.pedidos_hoje > 0 ? (
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
            Pediu hoje
          </span>
        ) : c.pedidos > 0 ? (
          <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-700">
            {c.pedidos} {c.pedidos === 1 ? 'pedido' : 'pedidos'} no total
          </span>
        ) : (
          <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-600">
            Nunca pediu
          </span>
        )}

        {c.itens_carrinho > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
            <ShoppingCart className="h-3 w-3" />
            {c.itens_carrinho} {c.itens_carrinho === 1 ? 'item' : 'itens'}
            {c.valor_carrinho > 0 && ` · ${brl(c.valor_carrinho)}`}
          </span>
        )}

        {c.numeros > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-xs font-medium text-orange-800">
            <Ticket className="h-3 w-3" />
            {c.numeros} {c.numeros === 1 ? 'número' : 'números'}
          </span>
        )}

        {/* O elo que fecha a conta: esta pessoa abriu o app DEPOIS de receber
            o aviso de hoje. Sem isto a lista diz quem entrou e não diz por quê. */}
        {c.recebeu_aviso_hoje && (
          <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-800">
            <BellRing className="h-3 w-3" /> recebeu aviso hoje
          </span>
        )}

        {c.origem_campanha && (
          <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-medium text-orange-800">
            veio de {c.origem_campanha}
          </span>
        )}
      </div>

      {wa && (
        <a
          href={wa}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 hover:text-emerald-900"
        >
          <MessageCircle className="h-4 w-4" /> Chamar no WhatsApp
        </a>
      )}
    </li>
  );
}

export default function ClientesAgoraModal({ onClose }) {
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro('');
    try {
      const r = await fetch(`${API_BASE_URL}/api/admin/clientes/agora`, {
        headers: { Authorization: `Bearer ${authService.getToken()}` },
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j?.message || j?.error || 'Não foi possível carregar.');
      setDados(j.data);
    } catch (e) {
      setErro(mensagemDeErro(e, 'Não foi possível carregar quem está no app.'));
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => { carregar(); }, [carregar]);

  useEffect(() => {
    const aoApertar = (ev) => { if (ev.key === 'Escape') onClose(); };
    window.addEventListener('keydown', aoApertar);
    return () => window.removeEventListener('keydown', aoApertar);
  }, [onClose]);

  const agora = dados?.agora || [];
  const antes = dados?.antes || [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
      onClick={(ev) => { if (ev.target === ev.currentTarget) onClose(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="clientes-agora-titulo"
        className="flex w-full max-w-2xl flex-col rounded-lg bg-white shadow-xl max-h-[90vh]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-stone-100 p-5">
          <div>
            <h2 id="clientes-agora-titulo" className="text-lg font-semibold text-stone-900">
              Quem abriu o app hoje
            </h2>
            {dados && (
              <p className="text-xs text-stone-500 mt-0.5">
                {dados.total_hoje} no dia · {dados.pediram_hoje} pediram ·{' '}
                {dados.com_carrinho} com carrinho montado
              </p>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={carregar}
              disabled={carregando}
              aria-label="Atualizar"
              className="rounded p-1.5 text-stone-400 hover:text-stone-600 disabled:opacity-40"
            >
              <RefreshCw className={`h-5 w-5 ${carregando ? 'animate-spin' : ''}`} />
            </button>
            <button onClick={onClose} aria-label="Fechar" className="rounded p-1.5 text-stone-400 hover:text-stone-600">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-5 space-y-5">
          {carregando && !dados && (
            <div className="flex items-center gap-2 py-6 text-sm text-stone-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
            </div>
          )}

          {erro && <p className="text-sm text-red-600">{erro}</p>}

          {dados && (
            <>
              <section>
                <h3 className="text-sm font-semibold text-stone-900 mb-2">
                  Com o app aberto ({agora.length})
                </h3>
                <p className="text-xs text-stone-500 mb-3">
                  Deram sinal nos últimos 5 minutos — é o número do cartão.
                </p>
                {agora.length === 0 ? (
                  <p className="text-sm text-stone-500">Ninguém com o app aberto neste minuto.</p>
                ) : (
                  <ul className="space-y-2">
                    {agora.map((c) => <Linha key={c.id} c={c} aberto />)}
                  </ul>
                )}
              </section>

              <section>
                <h3 className="text-sm font-semibold text-stone-900 mb-2">
                  Mais cedo hoje ({antes.length})
                </h3>
                <p className="text-xs text-stone-500 mb-3">
                  Abriram o app hoje e já fecharam. Fechar o app é normal — aqui
                  não é sinal de problema, é só o fim da visita.
                </p>
                {antes.length === 0 ? (
                  <p className="text-sm text-stone-500">Ninguém mais passou por aqui hoje.</p>
                ) : (
                  <ul className="space-y-2">
                    {antes.map((c) => <Linha key={c.id} c={c} aberto={false} />)}
                  </ul>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
