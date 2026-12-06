// src/pages/DashboardPage.jsx
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Loader2, DollarSign, BarChart3, Users, Clock, XOctagon, Store, Truck,
  AlertTriangle, CheckCircle2, Wallet, HandCoins, LifeBuoy, PackageX,
  MapPinOff, DoorOpen, TrendingUp, ArrowRight, RefreshCw, ShoppingCart, Wifi,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line,
} from 'recharts';
import { getOverview } from '../services/analytics';
import { useAuth } from '../context/AuthContext';
import { brl } from '../utils/dinheiro';
import { mensagemDeErro } from '../utils/mensagemDeErro.js';
import EntregadoresAgoraModal from '../components/EntregadoresAgoraModal';
import ClientesAgoraModal from '../components/ClientesAgoraModal';
import PedidosFinalizadosModal from '../components/PedidosFinalizadosModal';
import LojasAgoraModal from '../components/LojasAgoraModal';

// A MARCA E O ACENTO, O RESTO E ESTADO.
//
// `marca` (#F97316) e a laranja do Inksa -- a mesma do logo e da barra
// lateral. Antes o conteudo inteiro era azul: a tela tinha a marca de um lado
// e a cor de outro, como se fossem dois produtos.
//
// Verde / ambar / vermelho NAO sao decoracao, sao ESTADO. Nao viram laranja
// nunca: um alerta tem que continuar parecendo um alerta.
const COLORS = {
  marca: '#F97316', marcaClara: '#FDBA74',
  green: '#16A34A', amber: '#F59E0B', red: '#DC2626',
  sky: '#0EA5E9', gray: '#78716C', purple: '#8B5CF6',
  // mantido so pra nao quebrar leitura antiga de COLORS.blue em algum canto
  blue: '#2563EB',
};


/* ------------------------------------------------------------------ *
 * Painel de pendências — a parte que o dashboard não tinha.
 * KPI é retrovisor: conta o que já aconteceu. Isto aqui é a fila de
 * trabalho, e cada item leva direto pra tela onde se resolve.
 * ------------------------------------------------------------------ */
const TONS = {
  red:   { caixa: 'bg-red-50 ring-red-200 hover:bg-red-100',         icone: 'text-red-600',    valor: 'text-red-700' },
  amber: { caixa: 'bg-amber-50 ring-amber-200 hover:bg-amber-100',   icone: 'text-amber-600',  valor: 'text-amber-700' },
  blue:  { caixa: 'bg-stone-50 ring-stone-200 hover:bg-stone-100',   icone: 'text-stone-600',  valor: 'text-stone-800' },
};

const PainelPendencias = ({ op }) => {
  const itens = [
    {
      chave: 'semCoord', tom: 'red', icone: MapPinOff, para: '/prontidao',
      qtd: op.entregadoresSemCoordenada,
      titulo: 'Entregador online sem localização',
      detalhe: 'Está online mas o motor não enxerga — não recebe pedido nenhum.',
    },
    {
      chave: 'incompletos', tom: 'red', icone: Truck, para: '/prontidao',
      qtd: op.entregadoresIncompletos,
      titulo: 'Entregador online com cadastro incompleto',
      detalhe: 'Falta CPF, veículo, placa ou CNH — o despacho pula ele.',
    },
    {
      // O sinal mais precoce de que o checkout quebrou. Cliente que monta o
      // carrinho e desiste NÃO abre ticket nem liga — ele só some. Foi assim
      // com o bug do frete: invisível até alguém testar na mão.
      chave: 'carrinhos', tom: 'amber', icone: ShoppingCart, para: '/carrinhos',
      qtd: op.carrinhosParados, valor: op.carrinhosValor,
      titulo: 'parado(s) em carrinho há mais de 15 min',
      detalhe: 'Montaram o pedido e não finalizaram — dá pra lembrar cada um.',
    },
    {
      chave: 'ocorrencias', tom: 'red', icone: PackageX, para: '/ocorrencias',
      qtd: op.ocorrenciasAbertas,
      titulo: 'Ocorrência aberta',
      detalhe: 'Tem cliente esperando uma decisão sua.',
    },
    {
      chave: 'parceiros', tom: 'amber', icone: Store, para: '/restaurantes',
      qtd: op.parceirosPendentes,
      titulo: 'Parceiro aguardando aprovação',
      detalhe: 'Cadastrou e está parado até você liberar.',
    },
    {
      chave: 'repasses', tom: 'amber', icone: Wallet, para: '/financeiro/payouts',
      qtd: op.repassesPendentes, valor: op.repassesValor,
      titulo: 'Repasse pendente',
      detalhe: 'Dinheiro de parceiro esperando pagamento.',
    },
    {
      chave: 'tickets', tom: 'blue', icone: LifeBuoy, para: '/suporte',
      qtd: op.ticketsAbertos,
      titulo: 'Ticket de suporte aberto',
      detalhe: 'Alguém pediu ajuda e ainda não foi respondido.',
    },
    {
      chave: 'dividas', tom: 'blue', icone: HandCoins, para: '/financeiro/dividas',
      qtd: (op.dividaParceiros || 0) + (op.dividaEntregadores || 0) > 0 ? 1 : 0,
      valor: (op.dividaParceiros || 0) + (op.dividaEntregadores || 0),
      titulo: 'Comissão a receber',
      detalhe: 'De pedidos em dinheiro, ainda não acertados.',
    },
  ].filter((i) => Number(i.qtd) > 0);

  if (!itens.length) {
    return (
      <div className="flex items-center gap-3 rounded-xl bg-green-50 px-5 py-4 ring-1 ring-green-200">
        <CheckCircle2 className="h-6 w-6 text-green-600 shrink-0" />
        <div>
          <p className="font-semibold text-green-800">Nada pendente</p>
          <p className="text-sm text-green-700">
            Sem ocorrência aberta, repasse a pagar ou parceiro esperando aprovação.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <AlertTriangle className="h-5 w-5 text-amber-500" />
        <h2 className="text-base font-bold uppercase tracking-wide text-stone-700">Precisa de você</h2>
        <span className="text-sm tabular-nums text-stone-400">({itens.length})</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {itens.map((i) => {
          const t = TONS[i.tom];
          const Icone = i.icone;
          return (
            <Link
              key={i.chave}
              to={i.para}
              className={`group flex items-start gap-3 rounded-xl p-4 ring-1 transition-colors ${t.caixa}`}
            >
              <Icone className={`h-5 w-5 mt-0.5 shrink-0 ${t.icone}`} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-stone-800">
                  <span className={`${t.valor} tabular-nums`}>
                    {i.valor != null ? brl(i.valor) : i.qtd}
                  </span>
                  {' · '}{i.titulo}{i.valor == null && i.qtd > 1 ? 's' : ''}
                </p>
                <p className="text-sm text-stone-600">{i.detalhe}</p>
              </div>
              <ArrowRight className="h-4 w-4 text-stone-400 mt-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
            </Link>
          );
        })}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */

// O unico bloco colorido da tela, e e a cor da marca. Era azul: o numero mais
// importante do painel vinha pintado com a cor de outra empresa.
const CardHero = ({ receita, comissao, margem }) => (
  <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 p-6 text-white shadow-lg shadow-orange-500/20">
    {/* Brilho de canto: da profundidade ao bloco chapado sem pedir imagem. */}
    <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
    <div className="relative flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-orange-50/90">Receita da Inksa</p>
        <p className="mt-1.5 break-words text-4xl font-bold tracking-tight tabular-nums">{brl(receita)}</p>
        <p className="mt-2 text-xs text-orange-50/80">
          O que fica com a plataforma — comissão + margem de frete
        </p>
      </div>
      <TrendingUp className="h-9 w-9 shrink-0 opacity-60" />
    </div>
    <div className="relative mt-5 grid grid-cols-2 gap-4 border-t border-white/25 pt-4 text-sm">
      <div>
        <p className="text-xs uppercase tracking-wide text-orange-50/80">Comissão</p>
        <p className="text-base font-semibold tabular-nums">{brl(comissao)}</p>
      </div>
      <div>
        <p className="text-xs uppercase tracking-wide text-orange-50/80">Margem de frete</p>
        <p className="text-base font-semibold tabular-nums">{brl(margem)}</p>
      </div>
    </div>
  </div>
);

// Com `onClick`, o card vira botão e ganha um "ver lista". Sem, continua sendo
// só um número — de propósito: card que parece clicável e não abre nada é
// pior que card parado.
const Kpi = ({ titulo, valor, icone: Icone, cor, dica, onClick, acao }) => {
  // O rotulo vira etiqueta (pequeno, caixa alta, espacado) e o NUMERO cresce.
  // Antes os dois brigavam no mesmo peso e a tela nao tinha hierarquia.
  // `tabular-nums` existe pra que os digitos nao dancem de cartao pra cartao.
  const corpo = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">{titulo}</p>
        <span className={`rounded-lg p-2 ${cor}`}><Icone className="h-4 w-4" /></span>
      </div>
      <p className="mt-2 break-words text-3xl font-bold tracking-tight tabular-nums text-stone-900">{valor}</p>
      {dica && <p className="mt-1 text-xs leading-snug text-stone-400">{dica}</p>}
      {onClick && (
        <p className="mt-2 text-xs font-semibold text-orange-600 group-hover:text-orange-700">
          {acao || 'Ver lista'} →
        </p>
      )}
    </>
  );
  if (!onClick) {
    return <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-stone-200/70">{corpo}</div>;
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className="group w-full rounded-xl bg-white p-5 text-left shadow-sm ring-1 ring-stone-200/70 transition hover:-translate-y-0.5 hover:shadow-md hover:ring-orange-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
    >
      {corpo}
    </button>
  );
};

const RevenueChart = ({ data }) => (
  <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-stone-200/70 sm:p-6">
    <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-stone-700">Volume vendido por dia</h3>
    {data?.length ? (
      <ResponsiveContainer width="100%" height={250}>
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f5f5f4" vertical={false} />
          <XAxis dataKey="formatted_date" tick={{ fontSize: 11, fill: '#78716c' }} tickLine={false} axisLine={false} />
          <YAxis tick={{ fontSize: 11, fill: '#78716c' }} tickLine={false} axisLine={false} width={44} />
          <Tooltip formatter={(v) => [brl(v), 'Vendido']} cursor={{ fill: '#fff7ed' }} />
          <Bar dataKey="daily_revenue" name="Vendido no dia" fill={COLORS.marca} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    ) : (
      <p className="py-16 text-center text-sm text-stone-400">Sem vendas no período.</p>
    )}
  </div>
);

// O VOCABULARIO DE STATUS MORA NUM LUGAR SO.
//
// Os rotulos em portugues viviam dentro da pizza, e a lista de pedidos
// recentes nao os enxergava: ela imprimia o status CRU do banco. Resultado,
// num painel inteiro em portugues: "Delivered". Agora as duas leem daqui --
// e quem inventar status novo acrescenta em UM lugar.
const STATUS_ROTULO = {
  pending: 'Pendente', accepted: 'Aceito', preparing: 'Preparando',
  ready: 'Pronto', ready_for_pickup: 'Pronto', accepted_by_delivery: 'Aceito',
  delivering: 'Em rota', on_the_way: 'Em rota',
  delivered: 'Entregue', completed: 'Concluído',
  cancelled: 'Cancelado', canceled: 'Cancelado',
  awaiting_payment: 'Aguardando pgto', delivery_failed: 'Falhou',
};

// Estado vira forma, nao so texto: a etiqueta tem cor e dá pra ler de longe.
const STATUS_TOM = {
  delivered: 'bg-green-100 text-green-700', completed: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-700', canceled: 'bg-red-100 text-red-700',
  delivery_failed: 'bg-red-100 text-red-700',
  pending: 'bg-amber-100 text-amber-700', awaiting_payment: 'bg-amber-100 text-amber-700',
};
const tomDoStatus = (s) => STATUS_TOM[s] || 'bg-stone-100 text-stone-600';
const rotuloDoStatus = (s) => STATUS_ROTULO[s] || (s || '-').replace(/_/g, ' ');

const OrdersStatusPie = ({ data }) => {
  const cores = {
    pendente: COLORS.amber, pending: COLORS.amber,
    concluido: COLORS.green, delivered: COLORS.green, completed: COLORS.green,
    cancelado: COLORS.red, cancelled: COLORS.red, canceled: COLORS.red,
    em_andamento: COLORS.marca, preparing: COLORS.marca, on_the_way: COLORS.sky,
    accepted_by_delivery: COLORS.sky, awaiting_payment: COLORS.purple,
  };
  const entries = Object.entries(data || {}).filter(([, c]) => Number(c) > 0);

  return (
    <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-stone-200/70 sm:p-6">
      <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-stone-700">Pedidos por status</h3>
      {entries.length ? (
        <ResponsiveContainer width="100%" height={240}>
          <PieChart>
            <Pie
              data={entries.map(([s, c]) => ({
                name: rotuloDoStatus(s),
                value: Number(c || 0),
                color: cores[s] || COLORS.gray,
              }))}
              innerRadius={50} outerRadius={85} dataKey="value" nameKey="name" paddingAngle={2}
            >
              {entries.map(([s]) => <Cell key={s} fill={cores[s] || COLORS.gray} />)}
            </Pie>
            <Tooltip formatter={(v) => [`${v} pedidos`, 'Total']} />
            <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          </PieChart>
        </ResponsiveContainer>
      ) : (
        <p className="py-16 text-center text-sm text-stone-400">Nenhum pedido ainda.</p>
      )}
    </div>
  );
};

const ClientsLineChart = ({ data }) => (
  <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-stone-200/70 sm:p-6">
    <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-stone-700">Clientes cadastrados</h3>
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f5f5f4" vertical={false} />
        <XAxis dataKey="formatted_date" tick={{ fontSize: 11, fill: '#78716c' }} tickLine={false} axisLine={false} />
        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#78716c' }} tickLine={false} axisLine={false} width={34} />
        <Tooltip formatter={(v) => [`${v} clientes`, 'Total']} />
        <Line type="monotone" dataKey="total_clients" name="Clientes" stroke={COLORS.green} strokeWidth={2.5} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  </div>
);

const RecentOrdersList = ({ orders }) => (
  <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-stone-200/70 sm:p-6">
    <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-stone-700">Pedidos recentes</h3>
    {orders?.length ? (
      <div className="divide-y divide-stone-100">
        {orders.slice(0, 8).map((o) => (
          <div key={o.id} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-stone-800">{o.client_name || '-'}</p>
              <p className="truncate text-sm text-stone-500">{o.restaurant_name || '-'}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className="font-bold tabular-nums text-stone-900">{brl(o.total_amount)}</p>
              {/* Quanto ESTE pedido deixou pra Inksa. O valor total é quase
                  todo do parceiro; sem isto o número engana. */}
              {o.platform_commission > 0 && (
                <p className="text-xs font-medium tabular-nums text-green-600">
                  +{brl(o.platform_commission)} pra Inksa
                </p>
              )}
              <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${tomDoStatus(o.status)}`}>
                {rotuloDoStatus(o.status)}
              </span>
            </div>
          </div>
        ))}
      </div>
    ) : (
      <p className="py-8 text-center text-sm text-stone-400">Nenhum pedido recente.</p>
    )}
  </div>
);

/* ------------------------------------------------------------------ */

export function DashboardPage() {
  const { user } = useAuth();
  const [dados, setDados] = useState(null);
  const [period, setPeriod] = useState('week');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);
  // Janela "Entregadores agora", aberta pelo card de aptos.
  const [verEntregadores, setVerEntregadores] = useState(false);
  const [verClientes, setVerClientes] = useState(false);
  const [verPedidos, setVerPedidos] = useState(false);
  const [verLojas, setVerLojas] = useState(false);

  const makeRange = (p) => {
    const end = new Date();
    const start = new Date();
    if (p === 'month') start.setMonth(end.getMonth() - 1);
    else start.setDate(end.getDate() - 7);
    // Data LOCAL (Brasil), não toISOString (UTC): às 22h de SP o UTC já é o dia
    // seguinte, e o período saía deslocado 1 dia (zerava/torcia o gráfico).
    const fmt = (d) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { from: fmt(start), to: fmt(end) };
  };

  const carregar = React.useCallback(async () => {
    setError(null);
    const { from, to } = makeRange(period);
    try {
      const d = await getOverview({ from, to, limit: 20 });
      const k = d?.kpis || {};
      setDados({
        kpis: k,
        chartData: d?.chartData || [],
        clientsGrowth: d?.clientsGrowth || d?.chartData || [],
        ordersStatus: d?.ordersStatus || {},
        recentOrders: d?.recentOrders || [],
        operacao: d?.operacao || {},
      });
    } catch (err) {
      console.error(err);
      setError(mensagemDeErro(err, 'Erro ao buscar os dados do dashboard.'));
      // Zeros, nunca número inventado: dashboard que mente é pior que vazio.
      setDados({ kpis: {}, chartData: [], clientsGrowth: [], ordersStatus: {}, recentOrders: [], operacao: {} });
    }
  }, [period]);

  useEffect(() => {
    let vivo = true;
    (async () => { setIsLoading(true); await carregar(); if (vivo) setIsLoading(false); })();
    return () => { vivo = false; };
  }, [carregar]);

  const atualizar = async () => {
    setIsRefreshing(true);
    await carregar();
    setIsRefreshing(false);
  };

  if (isLoading) {
    return <div className="flex justify-center items-center h-full py-24"><Loader2 className="h-8 w-8 animate-spin text-orange-500" /></div>;
  }

  const k = dados.kpis;
  const op = dados.operacao;

  const adminName =
    user?.name || user?.full_name ||
    (user?.email ? user.email.split('@')[0] : null) || 'Admin';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-stone-900 sm:text-3xl">{greeting}, {adminName}!</h1>
          <p className="text-sm text-stone-500 sm:text-base">Como está a plataforma agora.</p>
        </div>
        <div className="flex items-center gap-2">
          {[{ value: 'week', label: 'Semana' }, { value: 'month', label: 'Mês' }].map((opt) => (
            <button
              key={opt.value}
              onClick={() => setPeriod(opt.value)}
              className={`rounded-lg border px-4 py-2 text-sm font-semibold transition-colors ${
                period === opt.value
                  ? 'border-orange-500 bg-orange-500 text-white shadow-sm'
                  : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
              }`}
            >
              {opt.label}
            </button>
          ))}
          <button
            onClick={atualizar}
            disabled={isRefreshing}
            className="rounded-lg border border-stone-200 bg-white p-2.5 text-stone-600 transition-colors hover:bg-stone-50 hover:text-orange-600 disabled:opacity-50"
            title="Atualizar"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200">
          ⚠️ Não foi possível conectar à API: {error}. Os números abaixo estão zerados até a conexão voltar.
        </div>
      )}

      <PainelPendencias op={op} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <CardHero
          receita={k.platformRevenue}
          comissao={k.platformCommission}
          margem={k.deliveryMargin}
        />
        <div className="lg:col-span-2 grid grid-cols-2 gap-4 sm:gap-6">
          {/* As pastilhas eram SETE cores pastel pra coisas que nao sao sete
              estados diferentes -- arco-iris sem significado. Agora tem regra:
              laranja = dinheiro, vermelho = problema, ambar = pede atencao,
              neutro = o resto. Cor que nao quer dizer nada vira ruido. */}
          <Kpi titulo="Volume vendido" valor={brl(k.totalRevenue)} icone={DollarSign}
               cor="bg-orange-50 text-orange-600" dica="Total pago pelos clientes (quase tudo é do parceiro)" />
          <Kpi titulo="Ticket médio" valor={brl(k.averageTicket)} icone={BarChart3}
               cor="bg-orange-50 text-orange-600" />
          <Kpi titulo="Pedidos hoje" valor={k.ordersToday ?? 0} icone={BarChart3}
               cor="bg-stone-100 text-stone-500" />
          <Kpi titulo="Novos clientes hoje" valor={k.newClientsToday ?? 0} icone={Users}
               cor="bg-stone-100 text-stone-500" />
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {/* "Online" engana: o que importa é quantos o motor de despacho
            realmente alcança. Mostrar os dois lado a lado expõe o buraco. */}
        <Kpi titulo="Entregadores aptos"
             valor={`${op.entregadoresAptos ?? 0} de ${op.entregadoresOnline ?? 0}`}
             icone={Truck}
             cor={(op.entregadoresOnline ?? 0) > (op.entregadoresAptos ?? 0)
               ? 'bg-amber-100 text-amber-600' : 'bg-stone-100 text-stone-500'}
             dica={(op.entregadoresOnline ?? 0) > (op.entregadoresAptos ?? 0)
               ? 'Os demais estão online mas não recebem pedido'
               : 'Todos os online recebem pedido'}
             onClick={() => setVerEntregadores(true)}
             acao="Quem, desde quando, último sinal" />
        {/* "1 de 17" e verdade e nao serve pra nada. A lista responde as tres
            perguntas que vinham atras e nao tinham resposta: quem esta aberta,
            quem fechou por horario automatico (onde o botao nao adianta) e
            quem tem o cardapio VAZIO -- que nao venderia nem aberta. */}
        <Kpi titulo="Lojas abertas agora" valor={`${op.lojasAbertas ?? 0} de ${op.lojasAprovadas ?? 0}`}
             icone={DoorOpen} cor="bg-stone-100 text-stone-500"
             onClick={() => setVerLojas(true)}
             acao="Quem, e por que fechou" />
        <Kpi titulo="Pedidos em andamento" valor={k.ordersInProgress ?? 0} icone={Clock}
             cor="bg-stone-100 text-stone-500" />
        {/* Clicável desde 06/12/2026. Antes era um número sem saída: o Diego
            arquivava o pedido e o cartão continuava mostrando o mesmo valor,
            porque o SQL contava os arquivados junto E a rota de arquivar
            negava acesso justamente ao admin. */}
        <Kpi titulo="Pedidos cancelados" valor={k.ordersCanceled ?? 0} icone={XOctagon}
             cor={(k.ordersCanceled ?? 0) > 0
               ? 'bg-red-100 text-red-600' : 'bg-stone-100 text-stone-500'}
             onClick={() => setVerPedidos(true)}
             acao="Ver e tirar do painel" />
      </div>

      {/* Clientes: "online" aqui é presença (app aberto), não um botão que ele
          aperta — cliente não tem esse conceito. O número que decide coisa é o
          do carrinho parado.

          ⚠️ OS DOIS ABREM A LISTA. Diziam só o número, e no dia do primeiro
          push da rifa (18/11/2026) o cartão marcou 1 — com a pergunta que
          importava, QUEM, sem resposta em lugar nenhum do painel. Se for quem
          recebeu o aviso, o push funcionou; se for outra pessoa, não. */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
        <Kpi titulo="Clientes com o app aberto" valor={op.clientesOnline ?? 0} icone={Wifi}
             cor="bg-stone-100 text-stone-500" dica="Nos últimos 5 minutos"
             onClick={() => setVerClientes(true)} acao="Ver quem é" />
        <Kpi titulo="Clientes ativos hoje" valor={op.clientesHoje ?? 0} icone={Users}
             cor="bg-stone-100 text-stone-500" dica="Abriram o app, pediram ou não"
             onClick={() => setVerClientes(true)} acao="Ver quem é" />
        <Kpi titulo="Parados no carrinho"
             valor={`${op.carrinhosParados ?? 0}${
               op.carrinhosValor > 0 ? ` · ${brl(op.carrinhosValor)}` : ''}`}
             icone={ShoppingCart}
             cor={(op.carrinhosParados ?? 0) > 0
               ? 'bg-amber-100 text-amber-600' : 'bg-stone-100 text-stone-500'}
             dica="Montaram o pedido e não finalizaram" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 space-y-6">
          <RevenueChart data={dados.chartData} />
          <ClientsLineChart data={dados.clientsGrowth} />
        </div>
        <div className="space-y-6">
          <OrdersStatusPie data={dados.ordersStatus} />
          <RecentOrdersList orders={dados.recentOrders} />
        </div>
      </div>

      {verEntregadores && <EntregadoresAgoraModal onClose={() => setVerEntregadores(false)} />}
      {verClientes && <ClientesAgoraModal onClose={() => setVerClientes(false)} />}
      {verLojas && <LojasAgoraModal onClose={() => setVerLojas(false)} />}
      {verPedidos && (
        <PedidosFinalizadosModal
          onClose={() => setVerPedidos(false)}
          onMudou={atualizar}
        />
      )}
    </div>
  );
}
