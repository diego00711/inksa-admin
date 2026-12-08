// src/pages/DashboardPage.jsx
//
// PAINEL DE INSTRUMENTOS, NÃO DOCUMENTO.
//
// O painel anterior era onze cartões brancos iguais: mesmo tamanho, mesmo
// peso, mesma borda. `R$ 1.084,73` e `0` tinham exatamente a mesma aparência.
// A tela não tinha relevo porque O DADO NÃO MUDAVA A FORMA — e como quase tudo
// aqui ainda é zero, a página inteira parecia desligada mesmo rodando.
//
// Duas decisões consertam isso, e as duas são de informação, não de enfeite:
//
//   1. FUNDO ESCURO QUENTE. A barra lateral já era escura e o conteúdo era
//      branco: a tela vivia partida ao meio, com a marca de um lado e um
//      documento do outro. Escuro une as duas metades e é o único fundo em que
//      o laranja #F97316 acende em vez de só pintar.
//
//   2. BRILHO = VIDA. Cartão com número vivo recebe texto branco e pastilha
//      acesa; cartão zerado recua para stone-500 e pastilha apagada. O grid
//      para de ser uniforme porque O DADO o desenha — é exatamente isso que
//      cura "tudo igual", e de graça: nenhuma informação nova foi inventada.
//
// ## O QUE NÃO MUDA
//
// Verde / âmbar / vermelho continuam sendo ESTADO, nunca decoração, e nunca
// viram laranja: alerta tem que continuar parecendo alerta. Laranja é marca e
// dinheiro. Neutro é o resto.
//
// ## A ILHA ESCURA
//
// O AdminLayout envolve tudo em `bg-gray-100` com `p-4 sm:p-6`, e as outras 44
// telas do admin seguem claras. Mudar o fundo do layout repintaria todas elas
// de uma vez, com cartão branco em cima de fundo escuro. Então o painel pinta
// a PRÓPRIA tela: `-m-4 sm:-m-6` cancela o padding do layout e devolve o
// padding por dentro. Nada fora deste arquivo é afetado.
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
import PedidosAndamentoModal from '../components/PedidosAndamentoModal';
import LojasAgoraModal from '../components/LojasAgoraModal';

// Os hexes vão para o Recharts, que não lê classe do Tailwind. Em fundo
// escuro os tons 600 somem: tudo sobe para o nível 400, que é o que acende.
const COLORS = {
  marca: '#F97316', marcaClara: '#FDBA74',
  green: '#4ADE80', amber: '#FBBF24', red: '#F87171',
  sky: '#38BDF8', gray: '#78716C', purple: '#A78BFA',
  grade: '#292524', eixo: '#78716C',
};

// Um estilo de tooltip para os três gráficos. Padrão do Recharts é caixa
// branca — num painel escuro ela cega.
const TOOLTIP = {
  contentStyle: {
    background: '#1C1917',
    border: '1px solid rgba(255,255,255,0.10)',
    borderRadius: 12,
    boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
    fontSize: 12,
  },
  labelStyle: { color: '#A8A29E', marginBottom: 4 },
  itemStyle: { color: '#FAFAF9' },
};

/* ------------------------------------------------------------------ *
 * O PULSO: a frase que o painel nunca disse.
 *
 * Onze números e nenhuma conclusão. A pergunta de quem abre esta tela não é
 * "quantas lojas estão abertas", é "DÁ PRA PEDIR AGORA?" — e isso é um
 * cruzamento de dois números que o painel tinha lado a lado sem nunca juntar.
 *
 * Fica só no que a resposta da API realmente sabe. Loja de entrega própria
 * fecha pedido sem entregador nenhum, então "nenhum apto" não é "não vende" —
 * e esta tela não tem o `delivery_type` de cada loja aberta para afirmar uma
 * coisa ou outra. O texto diz o que é verdade e para onde ir conferir.
 * ------------------------------------------------------------------ */
function pulso(op) {
  const lojas = op.lojasAbertas ?? 0;
  const aptos = op.entregadoresAptos ?? 0;
  const plural = (n, um, muitos) => `${n} ${n === 1 ? um : muitos}`;

  if (lojas === 0) {
    return {
      cor: 'bg-stone-500', texto: 'text-stone-300', bate: false,
      frase: 'Nenhuma loja aberta agora',
      detalhe: 'Ninguém consegue pedir neste minuto.',
    };
  }
  if (aptos === 0) {
    return {
      cor: 'bg-amber-400', texto: 'text-amber-300', bate: true,
      frase: `${plural(lojas, 'loja aberta', 'lojas abertas')} · nenhum entregador apto`,
      detalhe: 'Só loja de entrega própria fecha pedido sem entregador.',
    };
  }
  return {
    cor: 'bg-green-400', texto: 'text-green-300', bate: true,
    frase: `${plural(lojas, 'loja aberta', 'lojas abertas')} · ${plural(aptos, 'entregador apto', 'entregadores aptos')}`,
    detalhe: 'Dá pra pedir e tem quem entregue.',
  };
}

const Pulso = ({ op }) => {
  const p = pulso(op);
  return (
    <div className="flex items-start gap-2.5">
      <span className="relative mt-[7px] flex h-2.5 w-2.5 shrink-0">
        {p.bate && (
          <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 motion-reduce:hidden ${p.cor}`} />
        )}
        <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${p.cor}`} />
      </span>
      <p className="text-sm">
        <span className={`font-semibold ${p.texto}`}>{p.frase}</span>
        <span className="text-stone-500"> — {p.detalhe}</span>
      </p>
    </div>
  );
};

/* ------------------------------------------------------------------ *
 * Painel de pendências — a fila de trabalho.
 * KPI é retrovisor: conta o que já aconteceu. Isto aqui é o que falta fazer,
 * e cada item leva direto pra tela onde se resolve.
 * ------------------------------------------------------------------ */
const TONS = {
  red: {
    caixa: 'bg-red-500/[0.07] ring-red-500/25 hover:bg-red-500/[0.13] hover:ring-red-500/40',
    icone: 'text-red-400', valor: 'text-red-300',
  },
  amber: {
    caixa: 'bg-amber-500/[0.07] ring-amber-500/25 hover:bg-amber-500/[0.13] hover:ring-amber-500/40',
    icone: 'text-amber-400', valor: 'text-amber-300',
  },
  blue: {
    caixa: 'bg-white/[0.03] ring-white/10 hover:bg-white/[0.07] hover:ring-white/20',
    icone: 'text-stone-400', valor: 'text-stone-50',
  },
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
      <div className="flex items-center gap-3 rounded-2xl bg-green-500/[0.07] px-5 py-4 ring-1 ring-green-500/25">
        <CheckCircle2 className="h-6 w-6 shrink-0 text-green-400" />
        <div>
          <p className="font-semibold text-green-300">Nada pendente</p>
          <p className="text-sm text-green-200/70">
            Sem ocorrência aberta, repasse a pagar ou parceiro esperando aprovação.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <Rotulo icone={AlertTriangle} tom="text-amber-400">
        Precisa de você <span className="tabular-nums text-stone-600">({itens.length})</span>
      </Rotulo>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {itens.map((i) => {
          const t = TONS[i.tom];
          const Icone = i.icone;
          return (
            <Link
              key={i.chave}
              to={i.para}
              className={`group flex items-start gap-3 rounded-xl p-4 ring-1 transition ${t.caixa}`}
            >
              <Icone className={`mt-0.5 h-5 w-5 shrink-0 ${t.icone}`} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-stone-200">
                  <span className={`tabular-nums ${t.valor}`}>
                    {i.valor != null ? brl(i.valor) : i.qtd}
                  </span>
                  {' · '}{i.titulo}{i.valor == null && i.qtd > 1 ? 's' : ''}
                </p>
                <p className="mt-0.5 text-sm leading-snug text-stone-400">{i.detalhe}</p>
              </div>
              <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-stone-500 opacity-0 transition-opacity group-hover:opacity-100" />
            </Link>
          );
        })}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ *
 * Peças da linguagem visual.
 * ------------------------------------------------------------------ */

// Rótulo de seção. Pequeno, caixa alta, bem espaçado: num painel escuro é o
// que separa blocos sem precisar de mais uma borda na tela.
const Rotulo = ({ icone: Icone, tom = 'text-stone-500', children }) => (
  <div className="mb-3 flex items-center gap-2">
    {Icone && <Icone className={`h-4 w-4 ${tom}`} />}
    <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-stone-400">{children}</h2>
  </div>
);

// A moldura de todo bloco do painel. O fio de luz na borda de cima é o que
// impede um retângulo escuro de parecer um buraco: dá a dica de superfície
// sem pedir imagem nem sombra falsa.
const Painel = ({ className = '', children }) => (
  <div className={`relative overflow-hidden rounded-2xl bg-stone-900 ring-1 ring-white/[0.07] ${className}`}>
    <div aria-hidden className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />
    {children}
  </div>
);

// FAÍSCA: o desenho dos últimos dias, do tamanho de uma palavra.
//
// Recharts para 7 pontos é canhão pra matar mosca, e o SVG na mão sai mais
// nítido. Ponta final destacada de propósito: numa série curta é o único
// ponto que alguém procura.
const Faisca = ({ dados, chave = 'daily_revenue' }) => {
  const vals = (dados || []).map((d) => Number(d?.[chave]) || 0);
  if (vals.length < 2) return null;

  const L = 160, A = 34, teto = Math.max(...vals, 1);
  const passo = L / (vals.length - 1);
  const pts = vals.map((v, i) => [i * passo, A - (v / teto) * (A - 3) - 1.5]);
  const linha = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const [fx, fy] = pts[pts.length - 1];

  return (
    <svg viewBox={`0 0 ${L} ${A}`} className="h-8 w-full" preserveAspectRatio="none" aria-hidden>
      <polygon points={`0,${A} ${linha} ${L},${A}`} fill="rgba(255,255,255,0.18)" />
      <polyline points={linha} fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="1.5"
                strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={fx} cy={fy} r="2.5" fill="#fff" />
    </svg>
  );
};

// O ÚNICO BLOCO SATURADO DA TELA, e é a cor da marca. O número mais
// importante do painel era azul antes de 06/12 — pintado com a cor de outra
// empresa.
//
// A faísca embaixo é o volume do período, ROTULADA como volume: ela não é o
// desenho da receita, e insinuar isso seria inventar número.
// O NÚMERO GRANDE É O LÍQUIDO, não comissão + margem.
//
// O cartão promete "o que fica com a plataforma" e durante meses mostrou o
// BRUTO. Quando a Inksa banca um desconto (frete grátis de indicação no
// #1001, Clube no #1037) esse dinheiro sai do caixa dela e não tem coluna no
// pedido — só aparece na diferença entre o que o cliente pagou e a soma dos
// repasses. Com R$ 10,84 de bruto e R$ 6,72 bancado, o que fica é R$ 4,12.
// O bruto não sumiu: está escrito na linha de baixo, que é o número que o
// contador usa.
const CardHero = ({ liquido, receita, comissao, margem, bancado,
                    semRateio, semRateioValor, serie, periodo }) => {
  const temBancado = Math.abs(Number(bancado) || 0) >= 0.005;
  return (
  <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-orange-500 via-orange-500 to-orange-600 p-6 text-white shadow-xl shadow-orange-950/40 ring-1 ring-orange-400/30">
    <div aria-hidden className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-white/20 blur-3xl" />
    <div aria-hidden className="absolute inset-x-0 top-0 h-px bg-white/30" />

    <div className="relative flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-orange-50/90">
          Receita da Inksa
        </p>
        <p className="mt-2 break-words text-[2.75rem] font-bold leading-none tracking-tighter tabular-nums">
          {brl(liquido)}
        </p>
        <p className="mt-2.5 text-xs leading-relaxed text-orange-50/80">
          {temBancado
            ? `O que fica com a plataforma: bruto ${brl(receita)}, menos ${brl(Math.abs(bancado))} que ela bancou`
            : 'O que fica com a plataforma — comissão + margem de frete'}
        </p>
      </div>
      <TrendingUp className="h-8 w-8 shrink-0 text-white/50" />
    </div>

    <div className="relative mt-5 grid grid-cols-2 gap-4 border-t border-white/25 pt-4">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-wider text-orange-50/75">Comissão</p>
        <p className="mt-0.5 text-base font-semibold tabular-nums">{brl(comissao)}</p>
      </div>
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-wider text-orange-50/75">Margem de frete</p>
        <p className="mt-0.5 text-base font-semibold tabular-nums">{brl(margem)}</p>
      </div>
    </div>

    {temBancado && (
      <div className="relative mt-3 flex items-baseline justify-between gap-3 border-t border-white/25 pt-3">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-orange-50/75">
          Descontos bancados
        </p>
        <p className="text-base font-semibold tabular-nums">{brl(bancado)}</p>
      </div>
    )}

    {semRateio > 0 && (
      <p className="relative mt-3 rounded-lg bg-white/10 px-3 py-2 text-[11px] leading-snug text-orange-50/85">
        {semRateio === 1 ? '1 pedido sem rateio' : `${semRateio} pedidos sem rateio`}{' '}
        ({brl(semRateioValor)}) {semRateio === 1 ? 'fica' : 'ficam'} fora desta conta:
        ou o dinheiro não passou pela Inksa, ou o rateio não foi gravado.
      </p>
    )}

    {serie?.length > 1 && (
      <div className="relative mt-4 border-t border-white/25 pt-3">
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-orange-50/75">
          Volume por dia · {periodo === 'month' ? 'último mês' : 'última semana'}
        </p>
        <Faisca dados={serie} />
      </div>
    )}
  </div>
  );
};

// ZERO E NÚMERO VIVO NÃO PODEM TER A MESMA CARA.
//
// Era aqui que morava o "tudo igual": o cartão se pintava sozinho, sem olhar
// o próprio valor. `vivo` liga o texto branco e acende a pastilha; sem ele o
// número cai para stone-500 e a pastilha apaga. Ainda legível (stone-500 em
// stone-900 passa o mínimo de contraste pra texto grande) e claramente
// quieto — o olho acha o que tem vida sem ler cartão por cartão.
const TOM_ACESO = {
  marca:    'bg-orange-500/15 text-orange-300 ring-orange-500/30',
  ambar:    'bg-amber-500/15 text-amber-300 ring-amber-500/30',
  vermelho: 'bg-red-500/15 text-red-300 ring-red-500/30',
  verde:    'bg-green-500/15 text-green-300 ring-green-500/30',
  ceu:      'bg-sky-500/15 text-sky-300 ring-sky-500/30',
  neutro:   'bg-white/[0.07] text-stone-200 ring-white/15',
};
const TOM_APAGADO = 'bg-white/[0.03] text-stone-600 ring-white/[0.06]';

const Kpi = ({ titulo, valor, icone: Icone, tom = 'neutro', vivo = false, dica, onClick, acao }) => {
  const corpo = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[10px] font-bold uppercase leading-relaxed tracking-[0.12em] text-stone-500">
          {titulo}
        </p>
        <span className={`shrink-0 rounded-xl p-2 ring-1 transition ${vivo ? (TOM_ACESO[tom] || TOM_ACESO.neutro) : TOM_APAGADO}`}>
          <Icone className="h-4 w-4" />
        </span>
      </div>
      <p className={`mt-2.5 break-words text-[1.75rem] font-bold leading-none tracking-tight tabular-nums ${vivo ? 'text-stone-50' : 'text-stone-500'}`}>
        {valor}
      </p>
      {dica && <p className="mt-2 text-[11px] leading-snug text-stone-500">{dica}</p>}
      {onClick && (
        <p className="mt-2.5 flex items-center gap-1 text-[11px] font-semibold text-stone-500 transition-colors group-hover:text-orange-400">
          {acao || 'Ver lista'}
          <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
        </p>
      )}
    </>
  );

  const base = 'relative overflow-hidden rounded-2xl bg-stone-900 p-4 ring-1 sm:p-5';
  const fio = (
    <div aria-hidden className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />
  );

  // Sem `onClick` continua sendo só um número, de propósito: cartão que parece
  // clicável e não abre nada é pior que cartão parado.
  if (!onClick) {
    return <div className={`${base} ring-white/[0.07]`}>{fio}{corpo}</div>;
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group w-full text-left ${base} ring-white/[0.07] transition duration-200 hover:-translate-y-0.5 hover:bg-stone-800/80 hover:ring-orange-500/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500`}
    >
      {fio}{corpo}
    </button>
  );
};

const RevenueChart = ({ data }) => (
  <Painel className="p-4 sm:p-6">
    <Rotulo icone={BarChart3}>Volume vendido por dia</Rotulo>
    {data?.length ? (
      <ResponsiveContainer width="100%" height={250}>
        <BarChart data={data}>
          <defs>
            {/* Barra chapada em fundo escuro fica pesada; o degradê deixa ela
                assentar no painel em vez de flutuar. */}
            <linearGradient id="barraMarca" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={COLORS.marca} stopOpacity={1} />
              <stop offset="100%" stopColor={COLORS.marca} stopOpacity={0.35} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grade} vertical={false} />
          <XAxis dataKey="formatted_date" tick={{ fontSize: 11, fill: COLORS.eixo }} tickLine={false} axisLine={false} />
          <YAxis tick={{ fontSize: 11, fill: COLORS.eixo }} tickLine={false} axisLine={false} width={44} />
          <Tooltip {...TOOLTIP} formatter={(v) => [brl(v), 'Vendido']} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
          <Bar dataKey="daily_revenue" name="Vendido no dia" fill="url(#barraMarca)" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    ) : (
      <p className="py-16 text-center text-sm text-stone-600">Sem vendas no período.</p>
    )}
  </Painel>
);

// O VOCABULÁRIO DE STATUS MORA NUM LUGAR SÓ.
//
// Os rótulos em português viviam dentro da pizza, e a lista de pedidos
// recentes não os enxergava: ela imprimia o status CRU do banco. Resultado,
// num painel inteiro em português: "Delivered". Agora as duas leem daqui —
// e quem inventar status novo acrescenta em UM lugar.
// A lista é a do painel do restaurante, na ordem da fila. `accepted_by_delivery`
// dizia "Aceito" — a mesma palavra de `accepted`, dois estágios diferentes com
// o mesmo nome. E havia `ready_for_pickup` e `on_the_way`, que não existem.
const STATUS_ROTULO = {
  awaiting_payment: 'Aguardando pgto', pending: 'Pendente',
  accepted: 'Aceito', preparing: 'Preparando', ready: 'Pronto',
  accepted_by_delivery: 'Aguardando retirada', delivering: 'Em rota',
  delivered: 'Entregue', delivery_failed: 'Falhou',
  cancelled: 'Cancelado', canceled: 'Cancelado', archived: 'Arquivado',
};

// Estado vira forma, não só texto: a etiqueta tem cor e dá pra ler de longe.
const STATUS_TOM = {
  delivered: 'bg-green-500/15 text-green-300 ring-green-500/25',
  completed: 'bg-green-500/15 text-green-300 ring-green-500/25',
  cancelled: 'bg-red-500/15 text-red-300 ring-red-500/25',
  canceled: 'bg-red-500/15 text-red-300 ring-red-500/25',
  delivery_failed: 'bg-red-500/15 text-red-300 ring-red-500/25',
  pending: 'bg-amber-500/15 text-amber-300 ring-amber-500/25',
  awaiting_payment: 'bg-amber-500/15 text-amber-300 ring-amber-500/25',
};
const tomDoStatus = (s) => STATUS_TOM[s] || 'bg-white/5 text-stone-300 ring-white/10';
const rotuloDoStatus = (s) => STATUS_ROTULO[s] || (s || '-').replace(/_/g, ' ');

const OrdersStatusPie = ({ data }) => {
  const cores = {
    pendente: COLORS.amber, pending: COLORS.amber,
    concluido: COLORS.green, delivered: COLORS.green, completed: COLORS.green,
    cancelado: COLORS.red, cancelled: COLORS.red, canceled: COLORS.red,
    em_andamento: COLORS.marca, preparing: COLORS.marca, delivering: COLORS.sky,
    accepted_by_delivery: COLORS.sky, awaiting_payment: COLORS.purple,
  };
  const entries = Object.entries(data || {}).filter(([, c]) => Number(c) > 0);

  return (
    <Painel className="p-4 sm:p-6">
      <Rotulo icone={BarChart3}>Pedidos por status</Rotulo>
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
              stroke="#1C1917" strokeWidth={2}
            >
              {entries.map(([s]) => <Cell key={s} fill={cores[s] || COLORS.gray} />)}
            </Pie>
            <Tooltip {...TOOLTIP} formatter={(v) => [`${v} pedidos`, 'Total']} />
            <Legend iconType="circle" wrapperStyle={{ fontSize: 12, color: '#A8A29E' }} />
          </PieChart>
        </ResponsiveContainer>
      ) : (
        <p className="py-16 text-center text-sm text-stone-600">Nenhum pedido ainda.</p>
      )}
    </Painel>
  );
};

const ClientsLineChart = ({ data }) => (
  <Painel className="p-4 sm:p-6">
    <Rotulo icone={Users}>Clientes cadastrados</Rotulo>
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grade} vertical={false} />
        <XAxis dataKey="formatted_date" tick={{ fontSize: 11, fill: COLORS.eixo }} tickLine={false} axisLine={false} />
        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: COLORS.eixo }} tickLine={false} axisLine={false} width={34} />
        <Tooltip {...TOOLTIP} formatter={(v) => [`${v} clientes`, 'Total']} />
        <Line type="monotone" dataKey="total_clients" name="Clientes" stroke={COLORS.green}
              strokeWidth={2.5} dot={false}
              activeDot={{ r: 4, fill: COLORS.green, stroke: '#1C1917', strokeWidth: 2 }} />
      </LineChart>
    </ResponsiveContainer>
  </Painel>
);

const RecentOrdersList = ({ orders }) => (
  <Painel className="p-4 sm:p-6">
    <Rotulo icone={Clock}>Pedidos recentes</Rotulo>
    {orders?.length ? (
      <div className="divide-y divide-white/5">
        {orders.slice(0, 8).map((o) => (
          <div key={o.id} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-stone-100">{o.client_name || '-'}</p>
              <p className="truncate text-sm text-stone-500">{o.restaurant_name || '-'}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className="font-bold tabular-nums text-stone-50">{brl(o.total_amount)}</p>
              {/* Quanto ESTE pedido deixou pra Inksa. O valor total é quase
                  todo do parceiro; sem isto o número engana. */}
              {o.platform_commission > 0 && (
                <p className="text-xs font-medium tabular-nums text-green-400">
                  +{brl(o.platform_commission)} pra Inksa
                </p>
              )}
              <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${tomDoStatus(o.status)}`}>
                {rotuloDoStatus(o.status)}
              </span>
            </div>
          </div>
        ))}
      </div>
    ) : (
      <p className="py-8 text-center text-sm text-stone-600">Nenhum pedido recente.</p>
    )}
  </Painel>
);

// A tela que o painel pinta por conta própria. Ver o aviso "A ILHA ESCURA"
// no topo do arquivo: isto cancela o padding do AdminLayout e devolve por
// dentro, sem tocar nas outras 44 telas.
const Tela = ({ children }) => {
  const meu = React.useRef(null);

  // A BARRA DE ROLAGEM TAMBÉM É PARTE DA TELA.
  //
  // O navegador desenha a barra no tema CLARO por padrão, e ela aparecia como
  // uma faixa cinza colada na borda direita de uma página escura. Quem cura
  // isso é `color-scheme`, mas ele tem que ir no elemento que ROLA — que é o
  // `<main>` do AdminLayout, compartilhado com as outras 44 telas claras.
  //
  // Então ligo ao montar e DEVOLVO o valor anterior ao desmontar: sair do
  // painel para qualquer outra tela restaura a barra clara.
  useEffect(() => {
    let no = meu.current?.parentElement;
    while (no && no !== document.body) {
      if (/auto|scroll/.test(getComputedStyle(no).overflowY)) break;
      no = no.parentElement;
    }
    if (!no || no === document.body) return undefined;
    const antes = no.style.colorScheme;
    no.style.colorScheme = 'dark';
    return () => { no.style.colorScheme = antes; };
  }, []);

  return (
  <div ref={meu} className="relative -m-4 min-h-full bg-stone-950 p-4 sm:-m-6 sm:p-6">
    {/* Atmosfera: sem ela o fundo escuro lê como buraco chapado. Vai em
        `style` porque degradê radial em classe arbitrária do Tailwind é
        justamente o tipo de classe que compila calada e não pinta nada. */}
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0"
      style={{
        background:
          'radial-gradient(55rem 28rem at 12% -12%, rgba(249,115,22,0.10), transparent 62%),'
          + ' radial-gradient(40rem 24rem at 92% 4%, rgba(120,113,108,0.10), transparent 60%)',
      }}
    />
    <div className="relative">{children}</div>
  </div>
  );
};

/* ------------------------------------------------------------------ */

export function DashboardPage() {
  const { user } = useAuth();
  const [dados, setDados] = useState(null);
  const [period, setPeriod] = useState('week');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [verEntregadores, setVerEntregadores] = useState(false);
  const [verClientes, setVerClientes] = useState(false);
  const [verPedidos, setVerPedidos] = useState(false);
  const [verAndamento, setVerAndamento] = useState(false);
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

  // O carregando também mora dentro da tela escura: branco piscando antes do
  // painel aparecer é o lampejo que a tela toda existe pra evitar.
  if (isLoading) {
    return (
      <Tela>
        <div className="flex h-full items-center justify-center py-24">
          <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
        </div>
      </Tela>
    );
  }

  const k = dados.kpis;
  const op = dados.operacao;

  const adminName =
    user?.name || user?.full_name ||
    (user?.email ? user.email.split('@')[0] : null) || 'Admin';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';

  const online = op.entregadoresOnline ?? 0;
  const aptos = op.entregadoresAptos ?? 0;
  const faltaAlguem = online > aptos;
  const cancelados = k.ordersCanceled ?? 0;
  const andamento = k.ordersInProgress ?? 0;
  const carrinhos = op.carrinhosParados ?? 0;

  return (
    <Tela>
      <div className="space-y-7">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-stone-50 sm:text-[1.75rem]">
              {greeting}, {adminName}
            </h1>
            {/* O painel finalmente CONCLUI alguma coisa em vez de só listar. */}
            <div className="mt-2">
              <Pulso op={op} />
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl bg-white/5 p-1 ring-1 ring-white/10">
              {[{ value: 'week', label: 'Semana' }, { value: 'month', label: 'Mês' }].map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setPeriod(opt.value)}
                  className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${
                    period === opt.value
                      ? 'bg-orange-500 text-white shadow-sm shadow-orange-900/40'
                      : 'text-stone-400 hover:bg-white/5 hover:text-stone-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              onClick={atualizar}
              disabled={isRefreshing}
              className="rounded-xl bg-white/5 p-2.5 text-stone-400 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-orange-400 disabled:opacity-50"
              title="Atualizar"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300 ring-1 ring-red-500/25">
            Não foi possível conectar à API: {error}. Os números abaixo estão zerados até a conexão voltar.
          </div>
        )}

        <PainelPendencias op={op} />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 sm:gap-5">
          <CardHero
            liquido={k.platformNet ?? k.platformRevenue}
            receita={k.platformRevenue}
            comissao={k.platformCommission}
            margem={k.deliveryMargin}
            bancado={k.platformUnassigned}
            semRateio={k.platformNoSplitCount}
            semRateioValor={k.platformNoSplitAmount}
            serie={dados.chartData}
            periodo={period}
          />
          <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:col-span-2">
            {/* As pastilhas eram SETE cores pastel pra coisas que não são sete
                estados diferentes — arco-íris sem significado. Agora tem regra:
                laranja = dinheiro, vermelho = problema, âmbar = pede atenção,
                neutro = o resto. Cor que não quer dizer nada vira ruído. */}
            <Kpi titulo="Volume vendido" valor={brl(k.totalRevenue)} icone={DollarSign}
                 tom="marca" vivo={(k.totalRevenue ?? 0) > 0}
                 dica="Total pago pelos clientes (quase tudo é do parceiro)" />
            <Kpi titulo="Ticket médio" valor={brl(k.averageTicket)} icone={BarChart3}
                 tom="marca" vivo={(k.averageTicket ?? 0) > 0} />
            <Kpi titulo="Pedidos hoje" valor={k.ordersToday ?? 0} icone={BarChart3}
                 vivo={(k.ordersToday ?? 0) > 0} />
            <Kpi titulo="Novos clientes hoje" valor={k.newClientsToday ?? 0} icone={Users}
                 vivo={(k.newClientsToday ?? 0) > 0} />
          </div>
        </div>

        <div>
          <Rotulo icone={Truck}>A operação agora</Rotulo>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 sm:gap-5">
            {/* "Online" engana: o que importa é quantos o motor de despacho
                realmente alcança. Mostrar os dois lado a lado expõe o buraco. */}
            <Kpi titulo="Entregadores aptos" valor={`${aptos} de ${online}`} icone={Truck}
                 tom={faltaAlguem ? 'ambar' : 'verde'}
                 vivo={online > 0}
                 dica={faltaAlguem
                   ? 'Os demais estão online mas não recebem pedido'
                   : 'Todos os online recebem pedido'}
                 onClick={() => setVerEntregadores(true)}
                 acao="Quem, desde quando, último sinal" />
            {/* "1 de 17" é verdade e não serve pra nada. A lista responde as três
                perguntas que vinham atrás e não tinham resposta: quem está aberta,
                quem fechou por horário automático (onde o botão não adianta) e
                quem tem o cardápio VAZIO — que não venderia nem aberta. */}
            <Kpi titulo="Lojas abertas agora" valor={`${op.lojasAbertas ?? 0} de ${op.lojasAprovadas ?? 0}`}
                 icone={DoorOpen} tom="verde" vivo={(op.lojasAbertas ?? 0) > 0}
                 onClick={() => setVerLojas(true)}
                 acao="Quem, e por que fechou" />
            {/* Clicável desde 06/12/2026, e era o que mais precisava: o número
                sozinho não distingue a operação rodando de um cliente esperando
                há 50 minutos. A lista mostra ONDE cada pedido empacou. */}
            <Kpi titulo="Pedidos em andamento" valor={andamento} icone={Clock}
                 tom="marca" vivo={andamento > 0}
                 dica={andamento > 0 ? 'Tem cliente esperando agora' : undefined}
                 onClick={() => setVerAndamento(true)}
                 acao="Onde cada um está parado" />
            {/* Clicável desde 06/12/2026. Antes era um número sem saída: o Diego
                arquivava o pedido e o cartão continuava mostrando o mesmo valor,
                porque o SQL contava os arquivados junto E a rota de arquivar
                negava acesso justamente ao admin. */}
            <Kpi titulo="Pedidos cancelados" valor={cancelados} icone={XOctagon}
                 tom="vermelho" vivo={cancelados > 0}
                 onClick={() => setVerPedidos(true)}
                 acao="Ver e tirar do painel" />
          </div>
        </div>

        {/* Clientes: "online" aqui é presença (app aberto), não um botão que ele
            aperta — cliente não tem esse conceito. O número que decide coisa é o
            do carrinho parado.

            OS DOIS PRIMEIROS ABREM A LISTA. Diziam só o número, e no dia do
            primeiro push da rifa (18/11/2026) o cartão marcou 1 — com a
            pergunta que importava, QUEM, sem resposta em lugar nenhum do
            painel. Se for quem recebeu o aviso, o push funcionou; se for outra
            pessoa, não. */}
        <div>
          <Rotulo icone={Users}>Quem está do outro lado</Rotulo>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-5">
            <Kpi titulo="Clientes com o app aberto" valor={op.clientesOnline ?? 0} icone={Wifi}
                 tom="ceu" vivo={(op.clientesOnline ?? 0) > 0} dica="Nos últimos 5 minutos"
                 onClick={() => setVerClientes(true)} acao="Ver quem é" />
            <Kpi titulo="Clientes ativos hoje" valor={op.clientesHoje ?? 0} icone={Users}
                 tom="ceu" vivo={(op.clientesHoje ?? 0) > 0} dica="Abriram o app, pediram ou não"
                 onClick={() => setVerClientes(true)} acao="Ver quem é" />
            <Kpi titulo="Parados no carrinho"
                 valor={`${carrinhos}${op.carrinhosValor > 0 ? ` · ${brl(op.carrinhosValor)}` : ''}`}
                 icone={ShoppingCart} tom="ambar" vivo={carrinhos > 0}
                 dica="Montaram o pedido e não finalizaram" />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3 sm:gap-5">
          <div className="space-y-4 sm:space-y-5 xl:col-span-2">
            <RevenueChart data={dados.chartData} />
            <ClientsLineChart data={dados.clientsGrowth} />
          </div>
          <div className="space-y-4 sm:space-y-5">
            <OrdersStatusPie data={dados.ordersStatus} />
            <RecentOrdersList orders={dados.recentOrders} />
          </div>
        </div>

        {verEntregadores && <EntregadoresAgoraModal onClose={() => setVerEntregadores(false)} />}
        {verClientes && <ClientesAgoraModal onClose={() => setVerClientes(false)} />}
        {verLojas && <LojasAgoraModal onClose={() => setVerLojas(false)} />}
        {verAndamento && <PedidosAndamentoModal onClose={() => setVerAndamento(false)} />}
        {verPedidos && (
          <PedidosFinalizadosModal
            onClose={() => setVerPedidos(false)}
            onMudou={atualizar}
          />
        )}
      </div>
    </Tela>
  );
}
