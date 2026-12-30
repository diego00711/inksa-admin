import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import DateRangePicker from '../components/DateRangePicker';
import { financeApi } from '../services/finance';
import { getOverview } from '../services/analytics';
import {
  BarChart2, Download, Loader2, RefreshCcw, TrendingUp, List,
  DollarSign, ShoppingBag, Users, Receipt, XCircle, Clock, Store, Truck, Banknote,
} from 'lucide-react';
import { NotificationContext } from '../context/NotificationContext';
import { brl } from '../utils/dinheiro';
import { mensagemDeErro } from '../utils/mensagemDeErro.js';

const TABS = [
  { id: 'metricas',   label: 'Métricas',    icon: BarChart2,   subtitle: 'Indicadores do período' },
  { id: 'receita',    label: 'Receita',     icon: TrendingUp,  subtitle: 'Movimento por dia' },
  { id: 'transacoes', label: 'Transações',  icon: List,        subtitle: 'Pedidos do período' },
];

// Quantos pedidos a aba Transações traz. Acima disso a tela avisa que a lista
// está cortada, em vez de deixar o rodapé somar um número menor que a verdade.
const TETO_TRANSACOES = 200;

// Mapeamento de chaves técnicas -> labels amigáveis em PT-BR.
// ⚠️ Chave que não estiver aqui aparece com o nome técnico EM INGLÊS no
// cartão. Foi o que aconteceu com platformCommission / platformRevenue /
// deliveryMargin, que são justamente a receita de verdade da Inksa.
const FIELD_LABELS = {
  totalRevenue: 'Transacionado (GMV)',
  total_revenue: 'Transacionado (GMV)',
  ordersToday: 'Pedidos no período',
  orders_today: 'Pedidos no período',
  orders_count: 'Total de pedidos',
  averageTicket: 'Ticket Médio',
  average_ticket: 'Ticket Médio',
  newClientsToday: 'Novos Clientes',
  new_clients_today: 'Novos Clientes',
  new_clients: 'Novos Clientes',
  ordersInProgress: 'Em Andamento',
  orders_in_progress: 'Em Andamento',
  ordersCanceled: 'Cancelados',
  orders_canceled: 'Cancelados',
  restaurantsPending: 'Parceiros Pendentes',
  restaurants_pending: 'Parceiros Pendentes',
  activeDeliverymen: 'Entregadores Ativos',
  active_deliverymen: 'Entregadores Ativos',
  platformRevenue: 'Receita da Inksa',
  platformUnassigned: 'Diferença não atribuída',
  platformNet: 'Resultado real',
  platformNoSplitCount: 'Pedidos sem rateio',
  platformNoSplitAmount: 'Valor sem rateio',
  platformCommission: 'Comissão da plataforma',
  deliveryMargin: 'Margem do frete',
  // Receita por dia
  dia: 'Data',
  formatted_date: 'Dia',
  daily_revenue: 'Movimento do dia',
  total_clients: 'Clientes acumulados',
  // Transações
  id: 'ID',
  created_at: 'Data',
  customer_name: 'Cliente',
  client_name: 'Cliente',
  restaurant_name: 'Parceiro',
  amount: 'Valor',
  total: 'Valor',
  total_amount: 'Valor',
  platform_commission: 'Comissão',
  delivery_margin: 'Margem frete',
  status: 'Status',
  payment_method: 'Pagamento',
};

// Categorização: campos que são valores monetários
const MONEY_FIELDS = new Set([
  'totalRevenue', 'total_revenue', 'averageTicket', 'average_ticket',
  'daily_revenue', 'amount', 'total', 'total_amount', 'valor',
  'platformRevenue', 'platformCommission', 'deliveryMargin', 'platformUnassigned',
  'platformNet', 'platformNoSplitAmount',
  'platform_commission', 'delivery_margin',
]);

// Campos que são datas de verdade.
// ⚠️ `formatted_date` NÃO entra aqui: ele vem 'DD/MM' (rótulo de eixo), e
// `new Date("01/12")` no Chrome devolve 12 de JANEIRO de 2001. A tabela da
// aba Receita mostrou "12/01/2001" em todas as linhas até 08/12/2026 por
// causa disso. A data boa é o `dia`, em ISO.
const DATE_FIELDS = new Set(['dia', 'created_at', 'updated_at', 'date', 'data']);

// Ícone por chave
const ICON_FOR = {
  totalRevenue: DollarSign,
  total_revenue: DollarSign,
  averageTicket: Receipt,
  average_ticket: Receipt,
  ordersToday: ShoppingBag,
  orders_today: ShoppingBag,
  newClientsToday: Users,
  new_clients_today: Users,
  ordersInProgress: Clock,
  orders_in_progress: Clock,
  ordersCanceled: XCircle,
  orders_canceled: XCircle,
  restaurantsPending: Store,
  restaurants_pending: Store,
  activeDeliverymen: Truck,
  active_deliverymen: Truck,
  platformRevenue: DollarSign,
  platformCommission: Receipt,
  deliveryMargin: Truck,
};

// Cor por chave. Cor aqui é SEMÂNTICA, não enfeite: vermelho = o que deu
// errado, âmbar = o que espera alguém. O resto é neutro, pra não competir com
// a faixa de receita lá em cima.
const COLOR_FOR = {
  ordersCanceled: 'bg-red-600',
  orders_canceled: 'bg-red-600',
  restaurantsPending: 'bg-amber-600',
  restaurants_pending: 'bg-amber-600',
};

// Ordem deliberada. Sem isto a grade saía na ordem em que o backend monta o
// dicionário, e "Entregadores Ativos" vinha antes da receita.
const KPIS_PERIODO = ['ordersToday', 'averageTicket', 'newClientsToday', 'ordersCanceled'];
// Estado de AGORA: não dependem do período escolhido, e a tela diz isso.
const KPIS_AGORA = ['ordersInProgress', 'restaurantsPending', 'activeDeliverymen'];
// Mostrados na faixa de receita, não na grade.
const KPIS_NA_FAIXA = ['platformRevenue', 'platformCommission', 'deliveryMargin',
                       'platformUnassigned', 'platformNet', 'platformNoSplitCount',
                       'platformNoSplitAmount', 'totalRevenue'];

function doisDigitos(n) {
  return String(n).padStart(2, '0');
}

function isoLocal(d) {
  // ⚠️ NÃO usar toISOString(): ela converte pra UTC, então depois das 21h em
  // Lages o "hoje" já vira o dia seguinte e o período abre errado.
  return `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`;
}

function defaultRange() {
  const to = new Date();
  const from = new Date();
  from.setDate(to.getDate() - 7);
  return { from: isoLocal(from), to: isoLocal(to) };
}

function labelize(key) {
  if (FIELD_LABELS[key]) return FIELD_LABELS[key];
  return key
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/^./, (c) => c.toUpperCase());
}

function fmt(val) {
  if (val == null || val === '') return '—';
  if (typeof val === 'number') return val.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  return String(val);
}

function fmtMoney(val) {
  if (val == null || val === '') return '—';
  return brl(val);
}

function fmtDate(val) {
  if (!val) return '—';
  // 'YYYY-MM-DD' puro: `new Date('2026-12-01')` é meia-noite UTC, que em Lages
  // é 21h do dia 30. Era por isso que o cabeçalho mostrava um dia a menos que
  // o filtro. Monta na mão, sem passar pelo fuso.
  const so = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(val));
  if (so) return `${so[3]}/${so[2]}/${so[1]}`;
  try {
    const d = new Date(val);
    if (isNaN(d.getTime())) return String(val);
    return d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  } catch {
    return String(val);
  }
}

function fmtCell(key, value) {
  if (MONEY_FIELDS.has(key)) return fmtMoney(value);
  if (DATE_FIELDS.has(key)) return fmtDate(value);
  return fmt(value);
}

// Cores pra status comuns
function statusBadge(status) {
  const s = String(status || '').toLowerCase();
  const cls =
    s.includes('conclu') || s.includes('deliver') ? 'bg-emerald-100 text-emerald-700' :
    s.includes('cancel')   ? 'bg-red-100 text-red-700' :
    s.includes('andament') ? 'bg-blue-100 text-blue-700' :
    s.includes('pendent')  ? 'bg-amber-100 text-amber-700' :
    'bg-gray-100 text-gray-700';
  return <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${cls}`}>{status || '—'}</span>;
}

function KpiCard({ field, value, agora = false }) {
  const Icon = ICON_FOR[field] || BarChart2;
  // Cor de alerta SÓ quando há o que olhar. "Parceiros Pendentes: 0" num
  // cartão laranja é o alerta que ensina a pessoa a ignorar alerta.
  const color = (Number(value) > 0 && COLOR_FOR[field]) || 'bg-slate-700';
  const isMoney = MONEY_FIELDS.has(field);
  return (
    <div className={`p-4 sm:p-5 rounded-xl shadow-sm text-white ${color}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs sm:text-sm font-medium opacity-95 leading-tight">{labelize(field)}</p>
        <Icon className="w-5 h-5 opacity-80 shrink-0" />
      </div>
      <p className="text-2xl sm:text-3xl font-bold mt-2">
        {isMoney ? fmtMoney(value) : fmt(value)}
      </p>
      {agora && (
        <p className="text-[11px] uppercase tracking-wide opacity-75 mt-1">agora</p>
      )}
    </div>
  );
}

function MetricsPanel({ data }) {
  const extras = useMemo(() => {
    if (!data) return [];
    const conhecidos = new Set([...KPIS_PERIODO, ...KPIS_AGORA, ...KPIS_NA_FAIXA]);
    // Campo novo que o backend passe a mandar não some da tela: cai aqui.
    return Object.entries(data)
      .filter(([k, v]) => !conhecidos.has(k) && !k.startsWith('_'))
      .filter(([, v]) => typeof v !== 'object' || v === null);
  }, [data]);

  if (!data) return <EmptyState text="Nenhuma métrica disponível para este período." />;

  const comissao = Number(data.platformCommission || 0);
  const margem = Number(data.deliveryMargin || 0);
  const receita = Number(data.platformRevenue ?? comissao + margem);
  // O que o cliente pagou menos tudo que foi atribuído a alguém, SÓ nos
  // pedidos que tiveram rateio. Negativo = a plataforma bancou (desconto do
  // Clube, cupom da plataforma, frete grátis de indicação) e isso não tem
  // coluna no pedido — é custo real, entra no resultado.
  //
  // ⚠️ Pedido SEM rateio nenhum não entra aqui: ele não tem com o que ser
  // comparado. O caso real é dinheiro em entrega própria — a loja entregou e
  // recebeu em espécie, nada passou pela Inksa. Misturar os dois dava
  // "+R$ 19,28 não atribuído" all-time, que somado à receita inventaria
  // faturamento. Vem separado em platformNoSplit* e é mostrado como aviso.
  const naoAtribuido = Number(data.platformUnassigned || 0);
  const resultadoReal = Number(data.platformNet ?? receita + naoAtribuido);
  // 30/12/2026: AGORA EXISTE COLUNA. `orders.desconto_clube` guarda o que a
  // plataforma bancou de Clube (desconto de nível + frete grátis), então a
  // "diferença não atribuída" deixa de ser um mistério: dá pra dizer quanto
  // dela tem nome. `platformUnexplained` é o que sobra DEPOIS de descontar o
  // Clube -- se der ~0, não há split incompleto nenhum a investigar.
  // O ?? mantém a tela funcionando contra backend antigo (durante o deploy).
  const clube = Number(data.platformClubDiscount || 0);
  const semExplicacao = Number(data.platformUnexplained ?? naoAtribuido);
  const semRateio = Number(data.platformNoSplitCount || 0);
  const semRateioValor = Number(data.platformNoSplitAmount || 0);

  return (
    <div className="space-y-5">
      {/* A FAIXA DA RECEITA.
          O número grande aqui é o que a Inksa ganhou — comissão + margem do
          frete. O transacionado fica do lado, menor e rotulado, porque é o
          número que todo mundo confunde com faturamento. */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <div className="bg-slate-900 text-white p-5 sm:p-6">
            <p className="text-xs uppercase tracking-wider opacity-80">Receita da Inksa no período</p>
            <p className="text-3xl sm:text-4xl font-bold mt-1">{fmtMoney(receita)}</p>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
              <span className="opacity-90">Comissão da plataforma <strong>{fmtMoney(comissao)}</strong></span>
              <span className="opacity-90">Margem do frete <strong>{fmtMoney(margem)}</strong></span>
            </div>
            {Math.abs(naoAtribuido) >= 0.01 && (
              <div className="mt-3 pt-3 border-t border-white/20 text-sm">
                <p>
                  Diferença não atribuída <strong>{fmtMoney(naoAtribuido)}</strong>
                  {' '}&rarr; resultado real <strong>{fmtMoney(resultadoReal)}</strong>
                </p>
                {clube >= 0.01 && (
                  <p className="opacity-90 text-sm mt-2">
                    Desconto do Clube que bancamos <strong>{fmtMoney(-clube)}</strong>
                  </p>
                )}
                <p className="opacity-75 text-xs mt-1 leading-snug">
                  {Math.abs(semExplicacao) < 0.01 && clube >= 0.01
                    ? 'Toda a diferença é o Clube — desconto de nível e frete grátis, que saem do nosso bolso. Não há rateio incompleto a investigar.'
                    : semExplicacao < 0
                    ? 'A plataforma bancou essa diferença: além do Clube, cupom da plataforma ou frete grátis de indicação — esses dois ainda não têm coluna própria e saem da conta entre o que o cliente pagou e a soma dos repasses.'
                    : 'Sobrou valor sem dono nos repasses de pedidos que FORAM rateados. Isso é split incompleto — vale conferir pedido a pedido.'}
                </p>
              </div>
            )}
            {semRateio > 0 && (
              <div className="mt-3 pt-3 border-t border-white/20 text-sm">
                <p>
                  {semRateio === 1 ? '1 pedido sem rateio' : `${semRateio} pedidos sem rateio`}
                  {' '}<strong>{fmtMoney(semRateioValor)}</strong>, fora da conta acima
                </p>
                <p className="opacity-75 text-xs mt-1 leading-snug">
                  Nenhuma das quatro colunas de rateio foi gravada, então não há o que
                  comparar. Em geral é pagamento em espécie numa entrega própria: a loja
                  entregou e recebeu na mão, e o dinheiro não passou pela Inksa. Se não for
                  esse o caso, é rateio que faltou gravar.
                </p>
              </div>
            )}
          </div>
          <div className="p-5 sm:p-6">
            <p className="text-xs uppercase tracking-wider text-slate-400">Valor transacionado (GMV)</p>
            <p className="text-2xl sm:text-3xl font-bold mt-1 text-slate-800">{fmtMoney(data.totalRevenue)}</p>
            <p className="text-xs text-slate-500 mt-2 leading-snug">
              Isto <strong>não</strong> é faturamento: a maior parte vai pro restaurante
              e pro entregador. A receita a declarar é a faixa escura.
            </p>
          </div>
        </div>
      </div>

      {/* Contadores DO PERÍODO */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
        {KPIS_PERIODO.filter((k) => k in data).map((k) => (
          <KpiCard key={k} field={k} value={data[k]} />
        ))}
      </div>

      {/* Estado de AGORA — não obedece ao período, e a tela fala isso */}
      {KPIS_AGORA.some((k) => k in data) && (
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-400 mb-2">
            Agora — não depende do período escolhido
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {KPIS_AGORA.filter((k) => k in data).map((k) => (
              <KpiCard key={k} field={k} value={data[k]} agora />
            ))}
          </div>
        </div>
      )}

      {extras.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {extras.map(([k, v]) => <KpiCard key={k} field={k} value={v} />)}
        </div>
      )}
    </div>
  );
}

function RevenueTable({ data }) {
  const { total, diasComVenda } = useMemo(() => {
    if (!Array.isArray(data)) return { total: 0, diasComVenda: 0 };
    return {
      total: data.reduce((sum, r) => sum + Number(r.daily_revenue || 0), 0),
      // ⚠️ NÃO é data.length: a série vem de generate_series e traz TODO dia
      // do período, inclusive os zerados. "Dias com movimento: 8" num período
      // de 8 dias com 4 vendas era sempre o tamanho do período.
      diasComVenda: data.filter((r) => Number(r.daily_revenue || 0) > 0).length,
    };
  }, [data]);

  if (!Array.isArray(data) || data.length === 0) {
    return <EmptyState text="Nenhum dado de receita para o período." />;
  }

  // Colunas explícitas, na ordem de leitura. Antes era Object.keys da primeira
  // linha, que punha o valor antes da data.
  const cols = ['dia', 'daily_revenue', 'total_clients'].filter((c) => c in data[0]);

  return (
    <div className="space-y-3">
      <div className="bg-slate-900 text-white rounded-xl p-4 sm:p-5 flex items-center justify-between flex-wrap gap-3">
        <div>
          <p className="text-xs uppercase opacity-80 tracking-wider">Transacionado no período</p>
          <p className="text-2xl sm:text-3xl font-bold mt-1">{fmtMoney(total)}</p>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase opacity-80 tracking-wider">Dias com venda</p>
          <p className="text-2xl sm:text-3xl font-bold mt-1">
            {diasComVenda}<span className="text-base font-medium opacity-70"> de {data.length}</span>
          </p>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead className="bg-slate-50">
            <tr>
              {cols.map((col) => (
                <th key={col} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {labelize(col)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.map((row, i) => (
              <tr key={row.dia || i} className={`hover:bg-slate-50/60 ${Number(row.daily_revenue || 0) > 0 ? '' : 'text-slate-400'}`}>
                {cols.map((col) => (
                  <td key={col} className="px-4 py-3 whitespace-nowrap">
                    {fmtCell(col, row[col])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// Mesma lista que o export CSV usa pra tirar cancelado da conta.
function foiCancelado(status) {
  const s = String(status || '').toLowerCase();
  return s.includes('cancel') || s.includes('reject');
}

function TransactionsTable({ data }) {
  const totals = useMemo(() => {
    if (!Array.isArray(data)) return { sum: 0, count: 0, receita: 0, cancelados: 0 };
    // ⚠️ O dinheiro soma SÓ o que não foi cancelado, senão este cartão diz
    // R$ 585,89 enquanto as abas Métricas e Receita dizem R$ 505,88 na mesma
    // tela — a diferença são os dois cancelados. A LISTA mostra os oito; o
    // total é do que de fato aconteceu.
    const validos = data.filter((r) => !foiCancelado(r.status));
    const sum = validos.reduce((s, r) => s + Number(r.total_amount ?? r.amount ?? r.total ?? 0), 0);
    const receita = validos.reduce(
      (s, r) => s + Number(r.platform_commission || 0) + Number(r.delivery_margin || 0), 0);
    return { sum, count: data.length, receita, cancelados: data.length - validos.length };
  }, [data]);

  if (!Array.isArray(data) || data.length === 0) {
    return <EmptyState text="Nenhuma transação no período." />;
  }

  const cols = ['created_at', 'client_name', 'restaurant_name', 'total_amount',
                'status', 'payment_method', 'platform_commission', 'delivery_margin']
    .filter((c) => c in data[0]);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-slate-900 text-white rounded-xl p-4">
          <p className="text-xs uppercase opacity-80 tracking-wider">Receita da Inksa</p>
          <p className="text-xl sm:text-2xl font-bold mt-1">{fmtMoney(totals.receita)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs uppercase text-slate-400 tracking-wider">Transacionado</p>
          <p className="text-xl sm:text-2xl font-bold mt-1 text-slate-800">{fmtMoney(totals.sum)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs uppercase text-slate-400 tracking-wider">Pedidos</p>
          <p className="text-xl sm:text-2xl font-bold mt-1 text-slate-800">{totals.count}</p>
          {totals.cancelados > 0 && (
            <p className="text-xs text-slate-500 mt-0.5">
              {totals.cancelados} cancelado{totals.cancelados > 1 ? 's' : ''}, fora dos totais
            </p>
          )}
        </div>
      </div>

      {totals.count >= TETO_TRANSACOES && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <strong>A lista está cortada em {TETO_TRANSACOES} pedidos.</strong> Os totais aí em
          cima só somam o que está na tela — para o período inteiro, use a planilha.
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead className="bg-slate-50">
            <tr>
              {cols.map((col) => (
                <th key={col} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 whitespace-nowrap">
                  {labelize(col)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.map((row, i) => (
              <tr key={row.id || i} className="hover:bg-slate-50/60">
                {cols.map((col) => (
                  <td key={col} className="px-4 py-3 text-slate-700 whitespace-nowrap">
                    {col === 'status' ? statusBadge(row[col]) : fmtCell(col, row[col])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function EmptyState({ text }) {
  return (
    <div className="bg-white rounded-xl border border-slate-100 p-10 text-center text-sm text-slate-500">
      <BarChart2 className="w-10 h-10 text-slate-300 mx-auto mb-2" />
      {text}
    </div>
  );
}

export default function ReportsPage() {
  const { notify } = useContext(NotificationContext);
  const [activeTab, setActiveTab] = useState('metricas');
  const [range, setRange] = useState(defaultRange);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [downloading, setDownloading] = useState(false);

  // UMA chamada pras três abas.
  //
  // Antes cada aba chamava a sua rota, e as três montavam o MESMO payload no
  // backend inteiro só pra devolver uma fatia — trocar de aba refazia o
  // relatório todo. Com o app nos EUA e o banco em SP, a aba Transações
  // levava ~18s. Agora troca de aba não vai na rede.
  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getOverview({ ...range, limit: TETO_TRANSACOES,
                                      operacao: false, kpisPeriodo: true });
      setData(res);
    } catch (err) {
      setData(null);
      setError(mensagemDeErro(err, 'Falha ao carregar relatório'));
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => { loadData(); }, [loadData]);

  // `scope`: 'orders' = uma linha por pedido; 'resumo' = uma linha por parceiro.
  // `cancelados`: o padrão do backend é EXCLUIR. Pedido cancelado com valor
  // cheio na planilha vira receita que nunca existiu, e esse número vai parar
  // numa declaração.
  async function handleExport(scope = 'orders', cancelados = false) {
    try {
      setDownloading(scope);
      const blob = await financeApi.exportReportCSV({
        ...range, scope, ...(cancelados ? { cancelados: 1 } : {}),
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const sufixo = { resumo: 'resumo_parceiro', repasses: 'repasses_pix' }[scope] || 'pedidos';
      a.download = `inksa_${sufixo}_${range.from}_a_${range.to}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      notify('Planilha gerada!', 'success');
    } catch (e) {
      console.error(e);
      notify(mensagemDeErro(e, 'Falha ao gerar a planilha.'), 'error');
    } finally {
      setDownloading(false);
    }
  }

  const activeTabMeta = TABS.find((t) => t.id === activeTab);

  return (
    <div className="container mx-auto px-4 py-6 max-w-7xl space-y-5">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Relatórios</h1>
        <p className="text-sm text-slate-500 mt-1">
          {activeTabMeta?.subtitle} de <strong>{fmtDate(range.from)}</strong> a <strong>{fmtDate(range.to)}</strong>
        </p>
      </div>

      {/* Toolbar: período + exportar */}
      <div className="bg-white rounded-xl border border-slate-100 p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3">
        <DateRangePicker from={range.from} to={range.to} onChange={setRange} />
        <div className="sm:ml-auto flex gap-2">
          <button
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-white border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCcw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Atualizar</span>
          </button>
          <button
            /* ⚠️ Tem que ser uma arrow: `onClick={handleExport}` passa o EVENTO
               do React como `scope`, e ia `scope=[object Object]` na URL. */
            onClick={() => handleExport('orders')}
            disabled={!!downloading}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 sm:px-4 py-2 text-sm font-semibold text-white shadow hover:bg-indigo-700 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            {downloading ? 'Gerando…' : 'Exportar CSV'}
          </button>
        </div>
      </div>

      {/* ------------------------------------------------------------------
          RELATÓRIO PARA O CONTADOR.

          Existe separado do "Exportar CSV" de cima porque o leitor é outro:
          ali é você olhando a operação, aqui é a planilha que sai da empresa.
          Por isso o aviso sobre o que é receita fica NA TELA e também dentro
          do arquivo — o contador recebe o CSV, não esta página.
         ------------------------------------------------------------------ */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <Receipt className="h-5 w-5 text-slate-400 mt-0.5 shrink-0" />
          <div className="min-w-0">
            <h2 className="font-semibold text-slate-900">Planilha para o contador</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Período de <strong>{fmtDate(range.from)}</strong> a <strong>{fmtDate(range.to)}</strong>, escolhido
              no seletor acima. Pedidos cancelados ficam de fora.
            </p>
            <p className="text-sm text-slate-500 mt-1">
              <strong>Sem nome de cliente</strong> em nenhum dos arquivos. O entregador
              aparece só no resumo, agregado — uma linha por pessoa no período, porque autônomo
              tem implicação fiscal e o contador precisa do valor por pessoa. No pedido a pedido
              não vai nome nenhum.
            </p>
            <p className="text-sm text-slate-500 mt-1">
              O <strong>resumo por parceiro</strong> e os <strong>repasses</strong> levam
              chave PIX e CNPJ/CPF de quem recebeu. São dados do cadastro de hoje, não uma
              cópia do momento do pagamento — o que amarra cada PIX é a coluna{' '}
              <em>referência</em>, que é o id da transferência no provedor.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-col sm:flex-row gap-2">
          <button
            onClick={() => handleExport('resumo')}
            disabled={!!downloading}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow hover:bg-slate-800 disabled:opacity-50"
          >
            <Store className="h-4 w-4" />
            {downloading === 'resumo' ? 'Gerando…' : 'Resumo por parceiro'}
          </button>
          <button
            onClick={() => handleExport('orders')}
            disabled={!!downloading}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-white border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <List className="h-4 w-4" />
            {downloading === 'orders' ? 'Gerando…' : 'Pedido a pedido'}
          </button>
          <button
            onClick={() => handleExport('repasses')}
            disabled={!!downloading}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-white border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            title="Um PIX por linha: pra quem foi, chave, documento e referencia da transferencia"
          >
            <Banknote className="h-4 w-4" />
            {downloading === 'repasses' ? 'Gerando…' : 'Repasses (PIX)'}
          </button>
          <button
            onClick={() => handleExport('orders', true)}
            disabled={!!downloading}
            className="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm text-slate-500 hover:bg-slate-50 disabled:opacity-50"
            title="Base crua, incluindo os pedidos cancelados"
          >
            <XCircle className="h-4 w-4" />
            Com cancelados
          </button>
        </div>

        <div className="mt-4 rounded-lg bg-amber-50 border border-amber-200 p-3">
          <p className="text-sm text-amber-900">
            <strong>O valor transacionado não é o faturamento da Inksa.</strong> A maior parte
            daquele dinheiro passa pela plataforma e vai para o restaurante e para o entregador.
          </p>
          <p className="text-sm text-amber-800 mt-1.5">
            A receita a declarar é <strong>comissão da plataforma + margem do frete</strong>. O
            arquivo traz esse corte pronto no rodapé, para o contador não precisar deduzir.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm w-full sm:w-fit">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`inline-flex items-center gap-2 rounded-lg px-3 sm:px-4 py-2 text-sm font-medium transition flex-1 sm:flex-initial justify-center ${
              activeTab === id ? 'bg-indigo-600 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Conteúdo */}
      <div className="min-h-[12rem]">
        {loading ? (
          <div className="flex h-48 items-center justify-center gap-2 text-slate-400 bg-white rounded-xl border border-slate-100">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span className="text-sm">Carregando relatório…</span>
          </div>
        ) : error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
            <p className="font-semibold mb-1">Falha ao carregar dados</p>
            <p>{error}</p>
            <button
              onClick={loadData}
              className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-rose-300 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
            >
              <RefreshCcw className="h-3.5 w-3.5" /> Tentar novamente
            </button>
          </div>
        ) : (
          <>
            {activeTab === 'metricas' && <MetricsPanel data={data?.kpis} />}
            {activeTab === 'receita' && <RevenueTable data={data?.chartData} />}
            {activeTab === 'transacoes' && <TransactionsTable data={data?.recentOrders} />}
          </>
        )}
      </div>
    </div>
  );
}
