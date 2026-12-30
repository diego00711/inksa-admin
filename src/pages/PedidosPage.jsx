// src/pages/PedidosPage.jsx
//
// O DOSSIÊ DE UM PEDIDO — a tela que não existia.
//
// Até 30/12/2026 o admin mostrava pedido em três lugares parciais: a aba
// Transações do /relatorios (8 colunas, corta em 200), o modal "Em andamento"
// e o modal "Finalizados". Nenhum deles abre UM pedido. Para responder "esse
// pedido saiu certo?" era preciso abrir o banco e escrever SQL — foi o que
// aconteceu com o #1061 da Moretti, e é essa ida ao banco que esta tela mata.
//
// A ordem das seções é a ordem das perguntas que se faz na prática:
// quando aconteceu cada etapa, quanto ficou pra Inksa, quem entregou, o que
// foi pedido, e o que o sistema registrou pelo caminho.

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search, RefreshCw, X, Clock, Package, MapPin, AlertTriangle,
  ChevronRight, Loader2, Ticket, Wallet,
} from 'lucide-react';

import { pedidosApi } from '../services/pedidos';
import { numeroPedido } from '../utils/pedidoNumero';
import { brl, numeroBR } from '../utils/dinheiro';
import { mensagemDeErro } from '../utils/mensagemDeErro';

// Mesmos rótulos do painel de TV (TvPage.jsx), de propósito: dois vocabulários
// para o mesmo status é como o suporte e o painel passam a discordar. O que
// muda aqui são só as cores, porque lá o fundo é escuro e aqui é claro.
const STATUS_META = {
  awaiting_payment:     { label: 'Pagamento',    cls: 'bg-amber-100 text-amber-800 ring-amber-200' },
  pending:              { label: 'Aguardando',   cls: 'bg-amber-100 text-amber-800 ring-amber-200' },
  accepted:             { label: 'Aceito',       cls: 'bg-sky-100 text-sky-800 ring-sky-200' },
  preparing:            { label: 'Em preparo',   cls: 'bg-blue-100 text-blue-800 ring-blue-200' },
  ready:                { label: 'Pronto',       cls: 'bg-indigo-100 text-indigo-800 ring-indigo-200' },
  accepted_by_delivery: { label: 'Na retirada',  cls: 'bg-purple-100 text-purple-800 ring-purple-200' },
  delivering:           { label: 'A caminho',    cls: 'bg-cyan-100 text-cyan-800 ring-cyan-200' },
  delivered:            { label: 'Entregue',     cls: 'bg-emerald-100 text-emerald-800 ring-emerald-200' },
  completed:            { label: 'Concluído',    cls: 'bg-emerald-100 text-emerald-800 ring-emerald-200' },
  delivery_failed:      { label: 'Não entregue', cls: 'bg-rose-100 text-rose-800 ring-rose-200' },
  cancelled:            { label: 'Cancelado',    cls: 'bg-rose-100 text-rose-800 ring-rose-200' },
  canceled:             { label: 'Cancelado',    cls: 'bg-rose-100 text-rose-800 ring-rose-200' },
};

const QUEM_ENTREGA = {
  plataforma: { label: 'Entrega da Inksa', cls: 'bg-orange-100 text-orange-800 ring-orange-200' },
  loja:       { label: 'Entrega da loja',  cls: 'bg-violet-100 text-violet-800 ring-violet-200' },
  retirada:   { label: 'Retirada no local', cls: 'bg-slate-100 text-slate-700 ring-slate-200' },
};

// Tudo que o banco guarda em ingles e a tela mostra em portugues. A TV ja
// mostrou "delivering" cru para o salao inteiro ler; nao se repete aqui.
// `pt` devolve o valor ORIGINAL quando nao conhece a chave, de proposito: um
// status novo tem que aparecer feio e visivel, nunca sumir num travessao.
const PAGAMENTO = {
  credit: 'Cartão de crédito', credit_card: 'Cartão de crédito',
  debit: 'Cartão de débito', debit_card: 'Cartão de débito',
  pix: 'PIX', cash: 'Dinheiro', money: 'Dinheiro',
  online: 'Online', wallet: 'Carteira',
};

const REPASSE_STATUS = {
  pending: 'A repassar', processing: 'Em processamento',
  processed: 'Processado', pending_transfer: 'Aguardando transferência',
  paid: 'Pago', done: 'Concluído', failed: 'Falhou',
  cancelled: 'Cancelado', canceled: 'Cancelado',
};

const PARTE_REPASSE = { restaurant: 'Loja', delivery: 'Entregador', courier: 'Entregador' };

const VEICULO = {
  motorcycle: 'moto', moto: 'moto', bike: 'bicicleta', bicycle: 'bicicleta',
  car: 'carro', scooter: 'scooter', walk: 'a pé', foot: 'a pé',
};

const CONFIRMADA_POR = {
  code: 'código do cliente', client: 'o cliente', courier: 'o entregador',
  restaurant: 'a loja', admin: 'o administrador', auto: 'automaticamente',
  manual: 'manualmente', pickup: 'retirada no balcão',
};

const CULPA = {
  client: 'do cliente', restaurant: 'da loja', courier: 'do entregador',
  platform: 'da plataforma', none: 'de ninguém',
};

// Quem levou, escrito como resposta e nao como rotulo repetido: o campo ja
// pergunta "quem entregou", entao "Entrega da loja" soaria eco.
const QUEM_ENTREGOU_FRASE = {
  plataforma: 'Entregador da Inksa',
  loja: 'A própria loja',
  retirada: 'O cliente retirou no balcão',
};

function pt(mapa, valor) {
  if (valor === null || valor === undefined || valor === '') return null;
  return mapa[String(valor).toLowerCase()] || valor;
}

const STATUS_FILTRO = [
  ['', 'Todos os status'],
  ['delivered', 'Entregue'],
  ['delivering', 'A caminho'],
  ['preparing', 'Em preparo'],
  ['accepted', 'Aceito'],
  ['pending', 'Aguardando'],
  ['awaiting_payment', 'Pagamento'],
  ['cancelled', 'Cancelado'],
];

// --- formatação -----------------------------------------------------------

function hora(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit',
                                 hour: '2-digit', minute: '2-digit' });
}

function soHora(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

// null e 0 dizem coisas diferentes: null é "essa etapa não aconteceu", 0 é
// "aconteceu na mesma hora". Mostrar "0 min" para as duas esconde pedido
// travado que nunca foi aceito.
function minutos(n) {
  if (n === null || n === undefined) return '—';
  if (n < 60) return `${n} min`;
  const h = Math.floor(n / 60);
  return `${h}h ${String(n % 60).padStart(2, '0')}`;
}

function hoje() {
  return new Date().toISOString().slice(0, 10);
}

function diasAtras(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

// --- peças da tela --------------------------------------------------------

function Pastilha({ meta, texto }) {
  const m = meta || { label: texto || '—', cls: 'bg-slate-100 text-slate-700 ring-slate-200' };
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs
                      font-medium ring-1 ring-inset ${m.cls}`}>
      {m.label}
    </span>
  );
}

function Secao({ titulo, icone: Icone, children, aviso }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-3">
        {Icone ? <Icone className="h-4 w-4 text-slate-400" /> : null}
        {titulo}
      </h3>
      {aviso}
      {children}
    </section>
  );
}

function Campo({ rotulo, valor, forte, tom }) {
  const cor = tom === 'bom' ? 'text-emerald-700'
            : tom === 'ruim' ? 'text-rose-700'
            : 'text-slate-800';
  return (
    <div className="flex items-baseline justify-between gap-3 py-1">
      <span className="text-xs text-slate-500">{rotulo}</span>
      <span className={`text-sm tabular-nums ${forte ? 'font-semibold' : ''} ${cor}`}>
        {valor === null || valor === undefined || valor === '' ? '—' : valor}
      </span>
    </div>
  );
}

function Vazio({ texto }) {
  return <p className="text-sm text-slate-400 py-2">{texto}</p>;
}

// --- o dossiê -------------------------------------------------------------

function Dossie({ d, aoFechar }) {
  const dinheiro = d.dinheiro || {};
  const t = d.tempos_min || {};
  const q = d.quando || {};

  return (
    <div className="space-y-3">
      <header className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-slate-800">{numeroPedido(d)}</h2>
              <Pastilha meta={STATUS_META[d.status]} texto={d.status} />
              <Pastilha meta={QUEM_ENTREGA[d.entrega?.quem]} texto={d.entrega?.quem} />
              {d.arquivado && (
                <Pastilha texto="Arquivado" meta={{ label: 'Arquivado',
                  cls: 'bg-slate-100 text-slate-600 ring-slate-200' }} />
              )}
            </div>
            <p className="mt-1 text-sm text-slate-600 truncate">
              {d.loja?.nome} · {d.cliente?.nome}
            </p>
            <p className="text-xs text-slate-400">{hora(q.criado)}</p>
          </div>
          <button type="button" onClick={aoFechar}
                  className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100
                             hover:text-slate-600"
                  aria-label="Fechar o pedido">
            <X className="h-5 w-5" />
          </button>
        </div>

        {d.cancelamento && (
          <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
            <strong>Cancelado:</strong> {d.cancelamento}
          </p>
        )}
        {d.observacoes && (
          <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
            <strong>Observação do cliente:</strong> {d.observacoes}
          </p>
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <Secao titulo="Quando aconteceu cada etapa" icone={Clock}>
          <div className="divide-y divide-slate-100">
            <Campo rotulo="Pedido feito" valor={hora(q.criado)} />
            <Campo rotulo="Aceito pela loja" valor={soHora(q.aceito)} />
            <Campo rotulo="Entrou em preparo" valor={soHora(q.em_preparo)} />
            <Campo rotulo="Entregue" valor={soHora(q.entregue)} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-slate-50 p-2">
              <p className="text-[11px] uppercase tracking-wide text-slate-400">Até o aceite</p>
              <p className="text-sm font-semibold text-slate-800">{minutos(t.ate_aceite)}</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-2">
              <p className="text-[11px] uppercase tracking-wide text-slate-400">Aceite → preparo</p>
              <p className="text-sm font-semibold text-slate-800">{minutos(t.ate_preparo)}</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-2">
              <p className="text-[11px] uppercase tracking-wide text-slate-400">Preparo → entrega</p>
              <p className="text-sm font-semibold text-slate-800">{minutos(t.na_entrega)}</p>
            </div>
            <div className="rounded-lg bg-orange-50 p-2">
              <p className="text-[11px] uppercase tracking-wide text-orange-500">Do pedido à porta</p>
              <p className="text-sm font-semibold text-orange-700">{minutos(t.total)}</p>
            </div>
          </div>
          {q.prep_estimado_min ? (
            <p className="mt-2 text-xs text-slate-400">
              A loja prometia {q.prep_estimado_min} min de preparo.
            </p>
          ) : null}
        </Secao>

        <Secao
          titulo="O dinheiro"
          icone={Wallet}
          aviso={dinheiro.conta_fecha === false ? (
            <p className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
              <strong>A conta não fecha.</strong> Itens + frete − descontos dá{' '}
              {brl(dinheiro.soma_esperada)}, mas o cliente pagou {brl(dinheiro.pago_pelo_cliente)}
              {' '}— {brl(Math.abs(dinheiro.diferenca))}{' '}
              {dinheiro.diferenca < 0 ? 'a menos' : 'a mais'}.
            </p>
          ) : null}
        >
          <div className="divide-y divide-slate-100">
            <Campo rotulo="Itens" valor={brl(dinheiro.itens)} />
            <Campo rotulo="Frete" valor={brl(dinheiro.frete)} />
            {dinheiro.desconto_parceiro > 0 && (
              <Campo rotulo="Desconto da loja" valor={`− ${brl(dinheiro.desconto_parceiro)}`} />
            )}
            {dinheiro.desconto_clube > 0 && (
              <Campo
                rotulo={`Desconto do Clube${dinheiro.clube_nivel ? ` (${dinheiro.clube_nivel})` : ''}`}
                valor={`− ${brl(dinheiro.desconto_clube)}`}
                tom="ruim"
              />
            )}
            <Campo rotulo="Pago pelo cliente" valor={brl(dinheiro.pago_pelo_cliente)} forte />
          </div>

          <div className="mt-3 divide-y divide-slate-100 border-t border-slate-200 pt-2">
            <Campo rotulo="Comissão da plataforma" valor={brl(dinheiro.comissao_plataforma)} />
            <Campo rotulo="Margem do frete" valor={brl(dinheiro.margem_frete)} />
            <Campo rotulo="Fica na Inksa" valor={brl(dinheiro.fica_na_inksa)} forte
                   tom={dinheiro.fica_na_inksa >= 0 ? 'bom' : 'ruim'} />
          </div>

          {/* O desconto do Clube sai do bolso da PLATAFORMA, não do repasse da
              loja. Sem esta linha o cartão acima parece lucro que não existe. */}
          {dinheiro.desconto_clube > 0 && (
            <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
              O Clube saiu do nosso bolso: desta comissão de {brl(dinheiro.comissao_plataforma)}{' '}
              bancamos {brl(dinheiro.desconto_clube)} de benefício, então o resultado real é{' '}
              <strong>{brl(dinheiro.fica_na_inksa - dinheiro.desconto_clube)}</strong>.
            </p>
          )}

          <div className="mt-3 divide-y divide-slate-100 border-t border-slate-200 pt-2">
            <Campo rotulo="Repasse da loja" valor={brl(dinheiro.repasse_loja)} />
            {dinheiro.repasse_entregador > 0 && (
              <Campo rotulo="Repasse do entregador" valor={brl(dinheiro.repasse_entregador)} />
            )}
            <Campo rotulo="Forma de pagamento" valor={pt(PAGAMENTO, dinheiro.forma)} />
            {dinheiro.troco_para ? (
              <Campo rotulo="Troco para" valor={brl(dinheiro.troco_para)} />
            ) : null}
            <Campo rotulo="Situação do repasse" valor={pt(REPASSE_STATUS, d.repasse?.status)} />
          </div>

          {Array.isArray(d.repasse?.itens) && d.repasse.itens.length > 0 && (
            <div className="mt-3 border-t border-slate-200 pt-2">
              <p className="text-xs font-medium text-slate-500 mb-1">Repasses liquidados</p>
              {d.repasse.itens.map((r, i) => (
                <div key={i} className="flex justify-between text-sm py-0.5">
                  <span className="text-slate-600">{pt(PARTE_REPASSE, r.parte)}</span>
                  <span className="tabular-nums text-slate-800">
                    {brl(r.liquido)}{' '}
                    <span className="text-xs text-slate-400">
                      ({pt(REPASSE_STATUS, r.status) || '—'})
                    </span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </Secao>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <Secao titulo="A entrega" icone={MapPin}>
          <div className="divide-y divide-slate-100">
            <Campo rotulo="Quem entregou"
                   valor={QUEM_ENTREGOU_FRASE[d.entrega?.quem] || d.entrega?.quem} />
            {d.entregador?.nome && (
              <Campo rotulo="Entregador"
                     valor={`${d.entregador.nome}${d.entregador.veiculo
                              ? ` · ${pt(VEICULO, d.entregador.veiculo)}` : ''}`} />
            )}
            <Campo rotulo="Distância"
                   valor={d.entrega?.distancia_km
                            ? `${numeroBR(d.entrega.distancia_km, 2)} km` : null} />
            <Campo rotulo="Confirmada por" valor={pt(CONFIRMADA_POR, d.entrega?.confirmada_por)} />
            {d.entrega?.tentativas_codigo > 0 && (
              <Campo rotulo="Tentativas do código" valor={d.entrega.tentativas_codigo}
                     tom={d.entrega.tentativas_codigo >= 3 ? 'ruim' : undefined} />
            )}
            {d.entrega?.recusas_na_oferta > 0 && (
              <Campo rotulo="Entregadores que passaram" valor={d.entrega.recusas_na_oferta} />
            )}
            {d.entrega?.peso_kg ? (
              <Campo rotulo="Peso" valor={`${numeroBR(d.entrega.peso_kg, 1)} kg`} />
            ) : null}
            {d.entrega?.restricao_idade && (
              <Campo rotulo="Restrição de idade" valor="Sim, exige conferência" tom="ruim" />
            )}
          </div>

          {d.entrega?.endereco && (
            <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700 break-words">
              {typeof d.entrega.endereco === 'string'
                ? d.entrega.endereco
                : JSON.stringify(d.entrega.endereco)}
            </p>
          )}
          {d.entrega?.nota_confirmacao && (
            <p className="mt-2 text-xs text-slate-500">{d.entrega.nota_confirmacao}</p>
          )}

          {/* Coordenada 0,0 não é coordenada: já deixou loja invisível 13 dias.
              Se aparecer aqui, é defeito de cadastro e a tela tem que gritar. */}
          {(d.entrega?.lat === 0 || d.entrega?.lng === 0) && (
            <p className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800">
              Coordenada zerada no pedido — isso é defeito de cadastro, não endereço.
            </p>
          )}
        </Secao>

        <Secao titulo={`Itens (${(d.itens || []).length})`} icone={Package}>
          {(d.itens || []).length === 0 ? (
            <Vazio texto="O pedido não registrou itens." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {d.itens.map((i, k) => (
                <li key={k} className="flex items-start justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="text-sm text-slate-800">
                      <span className="font-medium">{i.qtd}×</span> {i.nome}
                    </p>
                    {i.observacao && (
                      <p className="text-xs text-slate-500">{i.observacao}</p>
                    )}
                    {Array.isArray(i.adicionais) && i.adicionais.length > 0 && (
                      <p className="text-xs text-slate-400">
                        + {i.adicionais.map((a) => a?.name || a?.title || a).join(', ')}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 text-sm tabular-nums text-slate-700">
                    {brl(i.preco * (i.qtd || 1))}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {(d.codigos?.entrega || d.codigos?.coleta) && (
            <div className="mt-3 flex gap-4 border-t border-slate-200 pt-2 text-xs text-slate-500">
              {d.codigos.coleta && <span>Coleta: <strong>{d.codigos.coleta}</strong></span>}
              {d.codigos.entrega && <span>Entrega: <strong>{d.codigos.entrega}</strong></span>}
            </div>
          )}
        </Secao>
      </div>

      {Array.isArray(d.cupons) && d.cupons.length > 0 && (
        <Secao titulo="Cupom usado" icone={Ticket}>
          {d.cupons.map((c, k) => (
            <div key={k} className="flex items-center justify-between gap-3 py-1">
              <span className="font-mono text-sm text-slate-800">{c.codigo}</span>
              <span className="text-sm text-slate-600">
                {c.tipo === 'percent' ? `${c.valor}%` : brl(c.valor)}
                {' · bancado '}
                <strong>{c.bancado_por === 'restaurant' ? 'pela loja' : 'pela plataforma'}</strong>
              </span>
            </div>
          ))}
        </Secao>
      )}

      {Array.isArray(d.ocorrencias) && d.ocorrencias.length > 0 && (
        <Secao titulo="Ocorrências" icone={AlertTriangle}>
          {d.ocorrencias.map((x, k) => (
            <div key={k} className="rounded-lg bg-amber-50 p-3 mb-2 last:mb-0">
              <p className="text-sm font-medium text-amber-900">{x.motivo}</p>
              {x.notas && <p className="text-xs text-amber-800 mt-0.5">{x.notas}</p>}
              <p className="text-xs text-amber-700 mt-1">
                {x.desfecho || 'em aberto'}
                {x.culpa ? ` · culpa ${pt(CULPA, x.culpa)}` : ''}
                {x.estorno > 0 ? ` · estorno ${brl(x.estorno)}` : ''}
                {x.automatica ? ' · decidida pelo robô' : ''}
              </p>
              <p className="text-[11px] text-amber-600 mt-1">{hora(x.quando)}</p>
            </div>
          ))}
        </Secao>
      )}

      <Secao titulo="O que o sistema registrou" icone={Clock}>
        {(d.linha_do_tempo || []).length === 0 ? (
          <Vazio texto="Nenhum evento gravado para este pedido." />
        ) : (
          <ol className="space-y-1">
            {d.linha_do_tempo.map((e, k) => (
              <li key={k} className="flex items-baseline gap-3 text-sm">
                <span className="w-14 shrink-0 tabular-nums text-xs text-slate-400">
                  {soHora(e.quando)}
                </span>
                <Pastilha meta={STATUS_META[e.para]} texto={e.para} />
                {e.mensagem && <span className="text-xs text-slate-500">{e.mensagem}</span>}
              </li>
            ))}
          </ol>
        )}
      </Secao>
    </div>
  );
}

// --- a página -------------------------------------------------------------

const PERIODOS = [
  ['hoje', 'Hoje'],
  ['7d', '7 dias'],
  ['30d', '30 dias'],
  ['tudo', 'Tudo'],
];

function intervalo(periodo) {
  if (periodo === 'tudo') return {};
  if (periodo === 'hoje') return { from: hoje(), to: hoje() };
  if (periodo === '7d') return { from: diasAtras(6), to: hoje() };
  return { from: diasAtras(29), to: hoje() };
}

export default function PedidosPage() {
  const [periodo, setPeriodo] = useState('7d');
  const [status, setStatus] = useState('');
  const [busca, setBusca] = useState('');
  const [buscaAplicada, setBuscaAplicada] = useState('');

  const [lista, setLista] = useState([]);
  const [total, setTotal] = useState(0);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const [aberto, setAberto] = useState(null);
  const [dossie, setDossie] = useState(null);
  const [carregandoDossie, setCarregandoDossie] = useState(false);
  const [erroDossie, setErroDossie] = useState('');

  // Quem digita um número está procurando UM pedido, e quase sempre um que não
  // está no período escolhido. Mandar o período junto faria a busca não achar
  // o #1061 porque o filtro estava em "Hoje" — então, para busca numérica, o
  // período sai da consulta.
  const buscaPorNumero = /^\d+$/.test(buscaAplicada.trim());

  const params = useMemo(() => ({
    ...(buscaPorNumero ? {} : intervalo(periodo)),
    status: status || undefined,
    q: buscaAplicada.trim() || undefined,
    limit: 100,
  }), [periodo, status, buscaAplicada, buscaPorNumero]);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro('');
    try {
      const r = await pedidosApi.listar(params);
      setLista(Array.isArray(r?.itens) ? r.itens : []);
      setTotal(Number(r?.total || 0));
    } catch (e) {
      setErro(mensagemDeErro(e, 'Não consegui carregar os pedidos.',
                            'Sem conexão agora. A lista volta quando o sinal voltar.'));
      setLista([]);
      setTotal(0);
    } finally {
      setCarregando(false);
    }
  }, [params]);

  useEffect(() => { carregar(); }, [carregar]);

  // Debounce para não disparar uma consulta por tecla digitada.
  useEffect(() => {
    const t = setTimeout(() => setBuscaAplicada(busca), 400);
    return () => clearTimeout(t);
  }, [busca]);

  const abrir = useCallback(async (id) => {
    setAberto(id);
    setDossie(null);
    setErroDossie('');
    setCarregandoDossie(true);
    try {
      setDossie(await pedidosApi.dossie(id));
    } catch (e) {
      setErroDossie(mensagemDeErro(e, 'Não consegui abrir este pedido.'));
    } finally {
      setCarregandoDossie(false);
    }
  }, []);

  const fechar = useCallback(() => {
    setAberto(null);
    setDossie(null);
    setErroDossie('');
  }, []);

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Pedidos</h1>
          <p className="text-sm text-slate-500">
            Abra um pedido para ver os tempos, o dinheiro e tudo que o sistema registrou.
          </p>
        </div>
        <button type="button" onClick={carregar} disabled={carregando}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300
                           bg-white px-3 py-2 text-sm font-medium text-slate-700
                           hover:bg-slate-50 disabled:opacity-50">
          <RefreshCw className={`h-4 w-4 ${carregando ? 'animate-spin' : ''}`} />
          Atualizar
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4
                             -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Número do pedido, loja, cliente ou entregador"
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm
                       focus:border-orange-400 focus:outline-none focus:ring-1
                       focus:ring-orange-400"
          />
        </div>

        <select value={status} onChange={(e) => setStatus(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm
                           focus:border-orange-400 focus:outline-none">
          {STATUS_FILTRO.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>

        <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5">
          {PERIODOS.map(([v, l]) => (
            <button
              key={v}
              type="button"
              onClick={() => setPeriodo(v)}
              disabled={buscaPorNumero}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition
                ${periodo === v && !buscaPorNumero
                  ? 'bg-orange-500 text-white'
                  : 'text-slate-600 hover:bg-slate-100'}
                ${buscaPorNumero ? 'opacity-40' : ''}`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      {buscaPorNumero && (
        <p className="text-xs text-slate-500">
          Procurando o pedido <strong>#{buscaAplicada.trim()}</strong> em todo o histórico —
          o filtro de período fica de fora da busca por número.
        </p>
      )}

      {erro && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {erro}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* A lista. Em tela estreita ela sai de cena quando um pedido abre —
            dois painéis lado a lado em 375px não cabem, e empilhar deixa o
            dossiê abaixo de 100 linhas de lista. */}
        <div className={`xl:col-span-5 ${aberto ? 'hidden xl:block' : 'block'}`}>
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200
                            px-4 py-2 text-xs text-slate-500">
              <span>
                {carregando ? 'Carregando…' : `${lista.length} de ${total} pedido${total === 1 ? '' : 's'}`}
              </span>
              {total > lista.length && <span>mostrando os mais recentes</span>}
            </div>

            {carregando && lista.length === 0 ? (
              <div className="flex items-center justify-center gap-2 p-8 text-sm text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin" /> Buscando pedidos…
              </div>
            ) : lista.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                Nenhum pedido com esses filtros.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 max-h-[70vh] overflow-y-auto">
                {lista.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => abrir(p.id)}
                      className={`flex w-full items-center gap-3 px-4 py-3 text-left
                                  hover:bg-slate-50 ${aberto === p.id ? 'bg-orange-50' : ''}`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-800">{numeroPedido(p)}</span>
                          <Pastilha meta={STATUS_META[p.status]} texto={p.status} />
                          {p.arquivado && (
                            <span className="text-[11px] text-slate-400">arquivado</span>
                          )}
                        </div>
                        <p className="truncate text-sm text-slate-600">{p.loja}</p>
                        <p className="truncate text-xs text-slate-400">
                          {p.cliente} · {hora(p.created_at)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-semibold tabular-nums text-slate-800">
                          {brl(p.total_amount)}
                        </p>
                        <p className="text-xs tabular-nums text-slate-400">
                          {minutos(p.min_total)}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className={`xl:col-span-7 ${aberto ? 'block' : 'hidden xl:block'}`}>
          {carregandoDossie ? (
            <div className="flex items-center justify-center gap-2 rounded-xl border
                            border-slate-200 bg-white p-12 text-sm text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" /> Montando o dossiê…
            </div>
          ) : erroDossie ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4">
              <p className="text-sm text-rose-800">{erroDossie}</p>
              <button type="button" onClick={fechar}
                      className="mt-2 text-sm font-medium text-rose-700 underline">
                Voltar para a lista
              </button>
            </div>
          ) : dossie ? (
            <Dossie d={dossie} aoFechar={fechar} />
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white
                            p-12 text-center">
              <Package className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm text-slate-500">
                Escolha um pedido na lista para ver o dossiê completo.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
