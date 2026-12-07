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
  WifiOff, RotateCcw, Siren,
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

function LinhaPedido({ p, aoDevolver, ocupado }) {
  const [confirmando, setConfirmando] = useState(false);

  const lojaAvisou = p.loja_parado_min != null;
  // Devolver só faz sentido ENQUANTO o entregador aceitou e ainda não retirou.
  // Depois que ele pega a comida, botão nenhum traz o pedido de volta.
  const podeDevolver = p.status === 'accepted_by_delivery' && !!p.entregador;
  const alerta = lojaAvisou || p.travado;

  return (
    <Linha tom={alerta ? 'vermelho' : 'neutro'}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 font-semibold tabular-nums text-stone-50">
          {numeroPedido(p)} · {brl(p.total_amount)}
        </p>
        <Pastilha tom={alerta ? 'vermelho' : 'marca'} icone={alerta ? AlertTriangle : Clock}>
          {ROTULO[p.status] || p.status_label || p.status}
        </Pastilha>
      </div>

      {/* O aviso da loja vem ANTES dos relógios, e de propósito: é o sinal mais
          forte da tela. No #1037 a Me Mimei soube em 8 min; o relógio só
          acusaria em 20. Quem está com a comida na mão não se engana. */}
      {lojaAvisou && (
        <p className="mt-2.5 flex items-start gap-2 rounded-lg bg-red-500/10 px-2.5 py-2 text-xs leading-relaxed text-red-200 ring-1 ring-red-500/25">
          <Siren className="mt-px h-4 w-4 shrink-0" />
          <span>
            <strong className="font-semibold">A loja avisou que este pedido está parado</strong>
            {' '}— há {tempo(p.loja_parado_min)}.
          </span>
        </p>
      )}

      {/* Os dois relógios, lado a lado e rotulados. Sem rótulo, dois números
          de minutos na mesma linha só confundem. */}
      <div className="mt-2.5 flex flex-wrap items-baseline gap-x-5 gap-y-1">
        <span>
          <span className={`text-lg font-semibold tabular-nums ${alerta ? 'text-red-300' : 'text-stone-100'}`}>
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

      {p.travado && !lojaAvisou && (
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
        {!p.entrega_propria && p.entregador && p.sem_sinal_min != null && (
          <Dado icone={WifiOff} tom={p.sem_sinal_min >= 15 ? 'text-amber-300' : 'text-stone-400'}>
            sem sinal há {tempo(p.sem_sinal_min)}
          </Dado>
        )}
        <Dado icone={Banknote}>{p.payment_method}</Dado>
      </p>

      {podeDevolver && (
        <div className="mt-3 border-t border-white/5 pt-2.5">
          {!confirmando ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* O AVISO IMPORTA MAIS QUE O BOTÃO. O heartbeat é um
                  setInterval de 2 min dentro do app e o Android suspende isso
                  com a tela apagada: entregador pilotando com o celular no
                  bolso FICA sem sinal e está trabalhando. Quem lê "sem sinal há
                  40 min" e clica sem pensar tira a corrida de quem está a dois
                  quarteirões da loja. */}
              <span className="text-[11px] leading-relaxed text-stone-500">
                Sem sinal não quer dizer que sumiu — o app para de avisar com a
                tela apagada. Ligue antes de tirar dele.
              </span>
              <button
                type="button"
                onClick={() => setConfirmando(true)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-stone-200 ring-1 ring-white/10 transition hover:bg-white/10"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Devolver pra fila
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] leading-relaxed text-red-200">
                Tira de <strong>{p.entregador}</strong> e avisa ele pra não ir na
                loja. Depois disso o pedido volta a aparecer pra todo mundo.
              </span>
              <span className="flex shrink-0 gap-2">
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => aoDevolver(p)}
                  className="rounded-lg bg-red-500/20 px-2.5 py-1.5 text-xs font-semibold text-red-200 ring-1 ring-red-500/30 transition hover:bg-red-500/30 disabled:opacity-50"
                >
                  {ocupado ? 'Devolvendo…' : 'Confirmar'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmando(false)}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-stone-400 transition hover:text-stone-200"
                >
                  Cancelar
                </button>
              </span>
            </div>
          )}
        </div>
      )}
    </Linha>
  );
}

export default function PedidosAndamentoModal({ onClose }) {
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [devolvendo, setDevolvendo] = useState(null);
  const [aviso, setAviso] = useState(null);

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

  const devolver = useCallback(async (p) => {
    setDevolvendo(p.id);
    setAviso(null);
    try {
      const r = await fetch(`${API_BASE_URL}/api/admin/pedidos/${p.id}/devolver-fila`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authService.getToken()}` },
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j?.message || j?.error || 'Não deu pra devolver.');

      const d = j.data || {};
      // O AVISO AO ENTREGADOR É O QUE IMPEDE DOIS NA LOJA. Se ele não chegou,
      // isso não é detalhe de rodapé: é uma ligação que alguém tem que fazer
      // agora. Por isso a falha fica na tela, não só no log.
      setAviso(d.avisado
        ? { ok: true, texto: `Pedido #${d.numero} voltou pra fila e ${d.entregador_anterior || 'o entregador'} foi avisado.` }
        : { ok: false, texto: `Pedido #${d.numero} voltou pra fila, mas o aviso NÃO chegou em ${d.entregador_anterior || 'o entregador'} (${d.aviso_erro || 'motivo desconhecido'}). Ligue pra ele antes que vá na loja.` });
      await carregar();
    } catch (e) {
      setAviso({ ok: false, texto: mensagemDeErro(e, 'Não deu pra devolver o pedido.') });
    } finally {
      setDevolvendo(null);
    }
  }, [carregar]);

  const pedidos = dados?.pedidos || [];
  // Ordem das seções = ordem de quem precisa de você primeiro. O aviso da loja
  // vem antes do relógio porque CHEGA antes: no #1037 foram 8 min contra 20.
  const sinalizados = pedidos.filter((p) => p.loja_parado_min != null);
  const travados = pedidos.filter((p) => p.loja_parado_min == null && p.travado);
  const andando = pedidos.filter((p) => p.loja_parado_min == null && !p.travado);

  const resumo = () => {
    if (!dados) return undefined;
    if (dados.total === 0) return 'Nenhum pedido em voo neste minuto.';
    const partes = [`${dados.total} em voo`];
    if (dados.sinalizados > 0) partes.push(`${dados.sinalizados} com aviso da loja`);
    if (dados.travados > 0) partes.push(`${dados.travados} passou do tempo`);
    if (partes.length === 1) partes.push('todos no tempo');
    return partes.join(' · ');
  };

  return (
    <ModalEscuro
      titulo="Pedidos em andamento"
      subtitulo={resumo()}
      aoFechar={onClose}
      aoAtualizar={carregar}
      carregando={carregando}
      vazio={!dados}
      erro={erro}
    >
      {aviso && (
        <div className={`rounded-xl px-3.5 py-3 text-sm leading-relaxed ring-1 ${
          aviso.ok
            ? 'bg-green-500/10 text-green-200 ring-green-500/25'
            : 'bg-red-500/10 text-red-200 ring-red-500/25'
        }`}>
          {aviso.texto}
        </div>
      )}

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

      {sinalizados.length > 0 && (
        <Secao
          titulo="A loja avisou" qtd={sinalizados.length} icone={Siren}
          explica="A loja apertou “meu pedido está parado”. É o aviso mais confiável desta tela — quem está com a comida na mão vê antes de qualquer relógio."
        >
          <ul className="space-y-2">
            {sinalizados.map((p) => (
              <LinhaPedido key={p.id} p={p} aoDevolver={devolver} ocupado={devolvendo === p.id} />
            ))}
          </ul>
        </Secao>
      )}

      {travados.length > 0 && (
        <Secao
          titulo="Passaram do tempo" qtd={travados.length} icone={AlertTriangle}
          explica="Estão parados no mesmo estágio além do que é normal para ele. É aqui que o cliente desiste."
        >
          <ul className="space-y-2">
            {travados.map((p) => (
              <LinhaPedido key={p.id} p={p} aoDevolver={devolver} ocupado={devolvendo === p.id} />
            ))}
          </ul>
        </Secao>
      )}

      {andando.length > 0 && (
        <Secao
          titulo="Andando no tempo" qtd={andando.length} icone={Clock}
          explica="Dentro do normal para o estágio em que estão. Só acompanhar."
        >
          <ul className="space-y-2">
            {andando.map((p) => (
              <LinhaPedido key={p.id} p={p} aoDevolver={devolver} ocupado={devolvendo === p.id} />
            ))}
          </ul>
        </Secao>
      )}
    </ModalEscuro>
  );
}
