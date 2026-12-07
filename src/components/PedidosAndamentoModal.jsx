// src/components/PedidosAndamentoModal.jsx
//
// A LISTA POR TRÁS DO CARTÃO "PEDIDOS EM ANDAMENTO".
//
// Era o último número sem saída do painel, e o pior deles pra ficar sem: "3 em
// andamento" não distingue a operação rodando de três clientes esperando há
// quarenta minutos. O cartão ficava igual nos dois casos.
//
// ## DOIS RELÓGIOS, NÃO UM
//
// `minutos` é desde que o pedido entrou — é o que o CLIENTE sente, e é o
// número que vira reclamação.
//
// `minutos_no_status` é desde a última mudança — é ONDE ele empacou, e é o
// número que diz com quem falar. Pedido de 40 minutos que mudou de status
// agora está andando; pedido de 40 minutos parado em 'pending' há 38 nunca foi
// aceito por ninguém.
//
// O backend compara o segundo relógio com o teto DAQUELE estágio (10 min sem
// ninguém aceitar é grave, 40 min preparando é normal) e manda `travado`.
// Aqui em cima os travados vêm primeiro e pintados — quem abre esta lista
// está procurando exatamente eles.
//
// ## O QUE ESTA TELA NÃO FAZ
//
// Não tem botão. Pedido em voo não se arquiva (é o único lugar onde alguém
// olha pra ele enquanto o cliente espera) e cancelar daqui seria uma decisão
// de dinheiro tomada no meio de uma lista. Quem precisa agir vai pra tela do
// pedido; isto aqui é o radar.
import React, { useCallback, useEffect, useState } from 'react';
import {
  Store, User, Bike, Clock, AlertTriangle, CheckCircle2, Truck, Banknote,
} from 'lucide-react';
import authService from '../services/authService';
import { API_BASE_URL } from '../services/api';
import { brl } from '../utils/dinheiro';
import { numeroPedido } from '../utils/pedidoNumero';
import { mensagemDeErro } from '../utils/mensagemDeErro.js';
import ModalEscuro, { Secao, Linha, Pastilha, Dado } from './ModalEscuro';

// Aqui NÃO mora a lista de status — ela vem do backend, derivada do mapa do
// painel do restaurante. Isto é só a TRADUÇÃO para a pergunta desta tela, que é
// outra: a loja quer saber "em que fase está", o admin quer saber "onde empacou".
// Por isso "Pendente" virou "Ninguém aceitou ainda". Mesma fila, leitura de
// triagem.
//
// Status que não estiver aqui cai em `status_label`, a palavra que a própria
// loja lê ("Saiu para Entrega"), e nunca mais no código cru em inglês. Tinha
// `ready_for_pickup` e `on_the_way` nesta lista: dois status inventados, que
// não existem no sistema. Rótulo não é lugar de declarar status.
const ROTULO = {
  pending: 'Ninguém aceitou ainda',
  awaiting_payment: 'Aguardando o pagamento',
  accepted: 'Aceito, não começou',
  preparing: 'Preparando',
  ready: 'Pronto no balcão',
  accepted_by_delivery: 'Entregador aceitou',
  delivering: 'Na rua',
};

// Minutos viram algo que se lê sem contar nos dedos.
function tempo(min) {
  if (min == null) return '—';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
}

function LinhaPedido({ p }) {
  return (
    <Linha tom={p.travado ? 'vermelho' : 'neutro'}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 font-semibold tabular-nums text-stone-50">
          {numeroPedido(p)} · {brl(p.total_amount)}
        </p>
        <Pastilha tom={p.travado ? 'vermelho' : 'marca'} icone={p.travado ? AlertTriangle : Clock}>
          {ROTULO[p.status] || p.status_label || p.status}
        </Pastilha>
      </div>

      {/* Os dois relógios, lado a lado e rotulados. Sem rótulo, dois números
          de minutos na mesma linha só confundem. */}
      <div className="mt-2.5 flex flex-wrap items-baseline gap-x-5 gap-y-1">
        <span>
          <span className={`text-lg font-semibold tabular-nums ${p.travado ? 'text-red-300' : 'text-stone-100'}`}>
            {tempo(p.minutos_no_status)}
          </span>
          <span className="ml-1.5 text-[11px] uppercase tracking-wide text-stone-500">
            parado aqui
          </span>
        </span>
        <span>
          <span className="text-sm font-medium tabular-nums text-stone-300">{tempo(p.minutos)}</span>
          <span className="ml-1.5 text-[11px] uppercase tracking-wide text-stone-500">
            desde que entrou
          </span>
        </span>
      </div>

      {p.travado && (
        <p className="mt-2 text-xs leading-relaxed text-red-300/90">
          Passou do normal para este estágio ({p.teto} min). O cliente está
          esperando e ninguém foi avisado.
        </p>
      )}

      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <Dado icone={Store}>{p.loja}</Dado>
        <Dado icone={User}>{p.cliente}</Dado>
        <Dado icone={p.entrega_propria ? Bike : Truck}>
          {p.entrega_propria ? 'entrega própria' : (p.entregador || 'sem entregador')}
        </Dado>
        <Dado icone={Banknote}>{p.payment_method}</Dado>
      </p>
    </Linha>
  );
}

export default function PedidosAndamentoModal({ onClose }) {
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro('');
    try {
      const r = await fetch(`${API_BASE_URL}/api/admin/pedidos/andamento`, {
        headers: { Authorization: `Bearer ${authService.getToken()}` },
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j?.message || j?.error || 'Não foi possível carregar.');
      setDados(j.data);
    } catch (e) {
      setErro(mensagemDeErro(e, 'Não foi possível carregar os pedidos em andamento.'));
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => { carregar(); }, [carregar]);

  const pedidos = dados?.pedidos || [];
  const travados = pedidos.filter((p) => p.travado);
  const andando = pedidos.filter((p) => !p.travado);

  return (
    <ModalEscuro
      titulo="Pedidos em andamento"
      subtitulo={dados
        ? (dados.total === 0
            ? 'Nenhum pedido em voo neste minuto.'
            : `${dados.total} em voo${dados.travados > 0 ? ` · ${dados.travados} passou do tempo` : ' · todos no tempo'}`)
        : undefined}
      aoFechar={onClose}
      aoAtualizar={carregar}
      carregando={carregando}
      vazio={!dados}
      erro={erro}
    >
      {dados && pedidos.length === 0 && (
        <div className="flex items-center gap-3 rounded-xl bg-white/[0.02] px-4 py-5 ring-1 ring-white/5">
          <CheckCircle2 className="h-6 w-6 shrink-0 text-stone-500" />
          <div>
            <p className="font-semibold text-stone-200">Nada em voo</p>
            <p className="text-sm text-stone-400">
              Nenhum pedido esperando aceite, preparo ou entrega agora.
            </p>
          </div>
        </div>
      )}

      {travados.length > 0 && (
        <Secao
          titulo="Passaram do tempo" qtd={travados.length} icone={AlertTriangle}
          explica="Estão parados no mesmo estágio além do que é normal para ele. É aqui que o cliente desiste."
        >
          <ul className="space-y-2">
            {travados.map((p) => <LinhaPedido key={p.id} p={p} />)}
          </ul>
        </Secao>
      )}

      {andando.length > 0 && (
        <Secao
          titulo="Andando no tempo" qtd={andando.length} icone={Clock}
          explica="Dentro do normal para o estágio em que estão. Só acompanhar."
        >
          <ul className="space-y-2">
            {andando.map((p) => <LinhaPedido key={p.id} p={p} />)}
          </ul>
        </Secao>
      )}
    </ModalEscuro>
  );
}
