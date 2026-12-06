// src/components/PedidosFinalizadosModal.jsx
//
// A LISTA POR TRÁS DO CARTÃO "PEDIDOS CANCELADOS".
//
// O cartão dizia 3 e não tinha para onde ir. Pior: o Diego ia no pedido,
// arquivava, voltava — e o cartão continuava dizendo 3. Duas coisas somadas:
//
//   1. o SQL dos KPIs no backend não filtrava `archived_at`, então contava o
//      que já estava arquivado;
//   2. a rota de arquivar (`DELETE /orders/<id>`) só atendia `client` e
//      `restaurant`. O admin caía no "Acesso negado" — o dono da plataforma
//      era a única pessoa que não conseguia tirar um pedido da vista.
//
// ## ARQUIVAR NÃO É APAGAR, E ISSO É DE PROPÓSITO
//
// Arquivar liga `orders.archived_at` e NÃO toca no `status`. O pedido some do
// painel e continua inteiro no financeiro — ~20 queries de repasse e
// relatório filtram `status='delivered'`, e já houve o dia em que arquivar um
// pedido zerou o financeiro porque o status virava 'archived'. Não repetir.
//
// Apagar de verdade é outra conversa: `payout_items` e `cash_payment_records`
// travam o DELETE por FK, e `points_history` / `xp_events` viram órfãos sem
// ninguém perceber. Isso é faxina de banco, com backup, não botão de painel.
//
// Por isso tudo aqui é reversível: o que foi arquivado aparece embaixo e
// volta com um clique.
import React, { useCallback, useEffect, useState } from 'react';
import {
  Loader2, X, RefreshCw, Archive, Undo2, Store, User, CalendarDays,
} from 'lucide-react';
import authService from '../services/authService';
import { API_BASE_URL } from '../services/api';
import { brl } from '../utils/dinheiro';
import { numeroPedido } from '../utils/pedidoNumero';
import { mensagemDeErro } from '../utils/mensagemDeErro.js';

function dataDe(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
}

function Linha({ p, arquivado, ocupado, onAlternar }) {
  return (
    <li className={`rounded-lg border p-4 ${arquivado ? 'border-stone-200 bg-stone-50' : 'border-red-200 bg-red-50/40'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold tabular-nums text-stone-900">
            {numeroPedido(p)} · {brl(p.total_amount)}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600">
            <span className="inline-flex items-center gap-1">
              <Store className="h-3.5 w-3.5 text-stone-400" />{p.loja}
            </span>
            <span className="inline-flex items-center gap-1">
              <User className="h-3.5 w-3.5 text-stone-400" />{p.cliente}
            </span>
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5 text-stone-400" />{dataDe(p.created_at)}
            </span>
          </p>
          {arquivado && (
            <p className="mt-1 text-xs text-stone-400">
              fora da vista desde {dataDe(p.archived_at)}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => onAlternar(p, !arquivado)}
          disabled={ocupado}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition disabled:opacity-40 ${
            arquivado
              ? 'border-stone-300 bg-white text-stone-700 hover:bg-stone-100'
              : 'border-red-300 bg-white text-red-700 hover:bg-red-100'
          }`}
        >
          {ocupado
            ? <Loader2 className="h-4 w-4 animate-spin" />
            : arquivado ? <Undo2 className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
          {arquivado ? 'Trazer de volta' : 'Arquivar'}
        </button>
      </div>
    </li>
  );
}

export default function PedidosFinalizadosModal({ onClose, onMudou, status = 'cancelled' }) {
  const [aba, setAba] = useState(status);
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro('');
    try {
      const r = await fetch(`${API_BASE_URL}/api/admin/pedidos/finalizados?status=${aba}`, {
        headers: { Authorization: `Bearer ${authService.getToken()}` },
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j?.message || j?.error || 'Não foi possível carregar.');
      setDados(j.data);
    } catch (e) {
      setErro(mensagemDeErro(e, 'Não foi possível carregar os pedidos.'));
    } finally {
      setCarregando(false);
    }
  }, [aba]);

  useEffect(() => { carregar(); }, [carregar]);

  useEffect(() => {
    const aoApertar = (ev) => { if (ev.key === 'Escape') onClose(); };
    window.addEventListener('keydown', aoApertar);
    return () => window.removeEventListener('keydown', aoApertar);
  }, [onClose]);

  const alternar = async (pedido, arquivar) => {
    setOcupado(pedido.id);
    setErro('');
    try {
      const r = await fetch(`${API_BASE_URL}/api/admin/pedidos/${pedido.id}/arquivar`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authService.getToken()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ arquivar }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j?.message || j?.error || 'Não foi possível arquivar.');
      await carregar();
      // O cartão do painel conta só o que está na vista — sem isto ele ficaria
      // mentindo até o próximo F5, que é exatamente o defeito que estou curando.
      onMudou?.();
    } catch (e) {
      setErro(mensagemDeErro(e, 'Não foi possível mudar este pedido.'));
    } finally {
      setOcupado(null);
    }
  };

  const naVista = dados?.na_vista || [];
  const arquivados = dados?.arquivados || [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
      onClick={(ev) => { if (ev.target === ev.currentTarget) onClose(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pedidos-finalizados-titulo"
        className="flex w-full max-w-2xl flex-col rounded-lg bg-white shadow-xl max-h-[90vh]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-stone-100 p-5">
          <div>
            <h2 id="pedidos-finalizados-titulo" className="text-lg font-semibold text-stone-900">
              Pedidos finalizados
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              Arquivar tira do painel e mantém no financeiro. Dá para desfazer.
            </p>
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

        <div className="flex gap-2 border-b border-stone-100 px-5 py-3">
          {[{ v: 'cancelled', r: 'Cancelados' }, { v: 'delivered', r: 'Entregues' }].map((o) => (
            <button
              key={o.v}
              type="button"
              onClick={() => setAba(o.v)}
              className={`rounded-lg border px-3 py-1.5 text-sm font-semibold transition ${
                aba === o.v
                  ? 'border-orange-500 bg-orange-500 text-white'
                  : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
              }`}
            >
              {o.r}
            </button>
          ))}
        </div>

        <div className="space-y-5 overflow-y-auto p-5">
          {carregando && !dados && (
            <div className="flex items-center gap-2 py-6 text-sm text-stone-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
            </div>
          )}

          {erro && <p className="text-sm text-red-600">{erro}</p>}

          {dados && (
            <>
              <section>
                <h3 className="mb-2 text-sm font-semibold text-stone-900">
                  No painel ({naVista.length})
                </h3>
                <p className="mb-3 text-xs text-stone-500">
                  É este número que o cartão do painel mostra.
                </p>
                {naVista.length === 0 ? (
                  <p className="text-sm text-stone-500">
                    Nenhum {aba === 'delivered' ? 'entregue' : 'cancelado'} na vista. O cartão está zerado.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {naVista.map((p) => (
                      <Linha key={p.id} p={p} arquivado={false}
                             ocupado={ocupado === p.id} onAlternar={alternar} />
                    ))}
                  </ul>
                )}
              </section>

              {arquivados.length > 0 && (
                <section>
                  <h3 className="mb-2 text-sm font-semibold text-stone-900">
                    Arquivados ({arquivados.length})
                  </h3>
                  <p className="mb-3 text-xs text-stone-500">
                    Fora do painel, mas inteiros no banco e no financeiro.
                  </p>
                  <ul className="space-y-2">
                    {arquivados.map((p) => (
                      <Linha key={p.id} p={p} arquivado
                             ocupado={ocupado === p.id} onAlternar={alternar} />
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
