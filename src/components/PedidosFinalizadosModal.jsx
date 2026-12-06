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
  Loader2, Archive, Undo2, Store, User, CalendarDays, Eye, EyeOff,
} from 'lucide-react';
import authService from '../services/authService';
import { API_BASE_URL } from '../services/api';
import { brl } from '../utils/dinheiro';
import { numeroPedido } from '../utils/pedidoNumero';
import { mensagemDeErro } from '../utils/mensagemDeErro.js';
import ModalEscuro, { Secao, Linha, Dado } from './ModalEscuro';

function dataDe(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
}

function LinhaPedido({ p, arquivado, ocupado, onAlternar }) {
  return (
    <Linha tom={arquivado ? 'neutro' : 'vermelho'}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold tabular-nums text-stone-50">
            {numeroPedido(p)} · {brl(p.total_amount)}
          </p>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <Dado icone={Store}>{p.loja}</Dado>
            <Dado icone={User}>{p.cliente}</Dado>
            <Dado icone={CalendarDays}>{dataDe(p.created_at)}</Dado>
          </p>
          {arquivado && (
            <p className="mt-1.5 text-xs text-stone-600">
              fora da vista desde {dataDe(p.archived_at)}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => onAlternar(p, !arquivado)}
          disabled={ocupado}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold ring-1 transition disabled:opacity-40 ${
            arquivado
              ? 'bg-white/5 text-stone-200 ring-white/15 hover:bg-white/10'
              : 'bg-red-500/10 text-red-300 ring-red-500/30 hover:bg-red-500/20'
          }`}
        >
          {ocupado
            ? <Loader2 className="h-4 w-4 animate-spin" />
            : arquivado ? <Undo2 className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
          {arquivado ? 'Trazer de volta' : 'Arquivar'}
        </button>
      </div>
    </Linha>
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
    <ModalEscuro
      titulo="Pedidos finalizados"
      subtitulo="Arquivar tira do painel e mantém no financeiro. Dá para desfazer."
      aoFechar={onClose}
      aoAtualizar={carregar}
      carregando={carregando}
      vazio={!dados}
      erro={erro}
    >
      <div className="flex items-center gap-1 rounded-xl bg-white/5 p-1 ring-1 ring-white/10">
        {[{ v: 'cancelled', r: 'Cancelados' }, { v: 'delivered', r: 'Entregues' }].map((o) => (
          <button
            key={o.v}
            type="button"
            onClick={() => setAba(o.v)}
            className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
              aba === o.v
                ? 'bg-orange-500 text-white shadow-sm shadow-orange-900/40'
                : 'text-stone-400 hover:bg-white/5 hover:text-stone-100'
            }`}
          >
            {o.r}
          </button>
        ))}
      </div>

      {dados && (
        <>
          <Secao
            titulo="No painel" qtd={naVista.length} icone={Eye}
            explica="É este número que o cartão do painel mostra."
          >
            {naVista.length === 0 ? (
              <p className="text-sm text-stone-500">
                Nenhum {aba === 'delivered' ? 'entregue' : 'cancelado'} na vista. O cartão está zerado.
              </p>
            ) : (
              <ul className="space-y-2">
                {naVista.map((p) => (
                  <LinhaPedido key={p.id} p={p} arquivado={false}
                               ocupado={ocupado === p.id} onAlternar={alternar} />
                ))}
              </ul>
            )}
          </Secao>

          {arquivados.length > 0 && (
            <Secao
              titulo="Arquivados" qtd={arquivados.length} icone={EyeOff}
              explica="Fora do painel, mas inteiros no banco e no financeiro."
            >
              <ul className="space-y-2">
                {arquivados.map((p) => (
                  <LinhaPedido key={p.id} p={p} arquivado
                               ocupado={ocupado === p.id} onAlternar={alternar} />
                ))}
              </ul>
            </Secao>
          )}
        </>
      )}
    </ModalEscuro>
  );
}
