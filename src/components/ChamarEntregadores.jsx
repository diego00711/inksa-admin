// src/components/ChamarEntregadores.jsx
//
// O BOTÃO DE CHAMAR OS MOTOBOYS.
//
// Pedido do Diego em 06/12/2026, e o contexto importa: naquele mesmo dia um
// cliente montou carrinho com ZERO entregadores online, e a pergunta "será que
// foi push pro entregador?" não tinha resposta em lugar nenhum do painel.
//
// Três decisões desta tela:
//
// 1. **A CONTAGEM DAS TRÊS LISTAS APARECE ANTES DE ESCOLHER.** Não é enfeite:
//    em 06/12 a lista "7 dias" tinha DUAS pessoas e a lista "todos" tinha 23.
//    Quem aperta o botão achando que falou com a praça e falou com duas
//    pessoas não descobre o erro — descobre o silêncio. O número do preview e
//    a lista do envio saem da MESMA função no backend, de propósito.
//
// 2. **TEM PASSO DE CONFIRMAÇÃO.** Push vai pro bolso de gente de verdade e
//    não tem desfazer. O segundo clique diz para quantos aparelhos vai.
//
// 3. **O HISTÓRICO FICA NA MESMA TELA.** É o que transforma "será que foi?"
//    numa pergunta respondível — inclusive os disparos automáticos do
//    pré-alerta, que agora também gravam.
import React, { useCallback, useEffect, useState } from 'react';
import {
  Megaphone, Loader2, Send, ChevronDown, CheckCircle2, AlertTriangle, History, X,
} from 'lucide-react';
import authService from '../services/authService';
import { API_BASE_URL } from '../services/api';
import { mensagemDeErro } from '../utils/mensagemDeErro.js';
import { Pastilha } from './ModalEscuro';

// Os avisos que o Diego mais vai querer mandar, prontos. Botão que exige
// redigir do zero às 20h de um sábado não é usado.
const PRONTOS = [
  {
    rotulo: 'Tem corrida',
    titulo: 'Tem corrida na Inksa 🛵',
    corpo: 'Tem cliente pedindo agora e ninguém online. Entre no app pra pegar a corrida.',
  },
  {
    rotulo: 'Entra no app',
    titulo: 'Liga o app, Inksa 🟠',
    corpo: 'Estamos sem entregador online. Abre o app e fica disponível — a corrida cai pra quem está lá.',
  },
  {
    rotulo: 'Fim de semana',
    titulo: 'Movimento hoje na Inksa',
    corpo: 'Hoje tem movimento. Quem ficar online pega as corridas do dia.',
  },
];

function quando(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const hoje = new Date();
  const mesmoDia = d.toDateString() === hoje.toDateString();
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return mesmoDia ? `hoje ${hora}` : `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} ${hora}`;
}

const ORIGEM = { admin: 'botão', prealerta: 'carrinho sem entregador' };

export default function ChamarEntregadores({ aoEnviar }) {
  const [aberto, setAberto] = useState(false);
  const [dados, setDados] = useState(null);
  const [audiencia, setAudiencia] = useState('todos');
  const [titulo, setTitulo] = useState(PRONTOS[0].titulo);
  const [corpo, setCorpo] = useState(PRONTOS[0].corpo);
  const [confirmando, setConfirmando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [feito, setFeito] = useState(null);

  const carregar = useCallback(async (aud) => {
    setErro('');
    try {
      const r = await fetch(
        `${API_BASE_URL}/api/admin/entregadores/push/alvos?audiencia=${aud}`,
        { headers: { Authorization: `Bearer ${authService.getToken()}` } },
      );
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j?.message || j?.error || 'Não foi possível carregar.');
      setDados(j.data);
    } catch (e) {
      setErro(mensagemDeErro(e, 'Não foi possível ver quem receberia.'));
    }
  }, []);

  useEffect(() => { if (aberto) carregar(audiencia); }, [aberto, audiencia, carregar]);

  const limites = dados?.limites || { titulo: 65, corpo: 240 };
  const total = dados?.total ?? 0;
  const podeEnviar = titulo.trim() && corpo.trim()
    && titulo.length <= limites.titulo && corpo.length <= limites.corpo
    && total > 0 && !enviando;

  const enviar = async () => {
    setEnviando(true);
    setErro('');
    try {
      const r = await fetch(`${API_BASE_URL}/api/admin/entregadores/push`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authService.getToken()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ audiencia, titulo: titulo.trim(), corpo: corpo.trim() }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j?.message || j?.error || 'Não foi possível enviar.');
      setFeito(j.data);
      setConfirmando(false);
      await carregar(audiencia);
      aoEnviar?.();
    } catch (e) {
      setErro(mensagemDeErro(e, 'Não foi possível enviar o aviso.'));
      setConfirmando(false);
    } finally {
      setEnviando(false);
    }
  };

  if (!aberto) {
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-orange-950/30 transition hover:bg-orange-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
      >
        <Megaphone className="h-4 w-4" />
        Chamar os motoboys
      </button>
    );
  }

  return (
    <section className="rounded-xl bg-white/[0.03] p-4 ring-1 ring-white/10">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-stone-100">
          <Megaphone className="h-4 w-4 text-orange-400" />
          Chamar os motoboys
        </h3>
        <button
          type="button"
          onClick={() => { setAberto(false); setFeito(null); setConfirmando(false); }}
          aria-label="Fechar"
          className="rounded-lg p-1 text-stone-500 transition hover:bg-white/5 hover:text-stone-200"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* QUEM RECEBE, COM OS NÚMEROS NA CARA. Ver o comentário 1 no topo. */}
      <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-stone-500">
        Quem recebe
      </p>
      <div className="mb-1 grid grid-cols-3 gap-2">
        {(dados?.opcoes || []).map((o) => {
          const ativo = o.chave === audiencia;
          return (
            <button
              key={o.chave}
              type="button"
              onClick={() => { setAudiencia(o.chave); setFeito(null); }}
              className={`rounded-lg px-2 py-2 text-left ring-1 transition ${
                ativo
                  ? 'bg-orange-500/15 ring-orange-500/40'
                  : 'bg-white/[0.02] ring-white/10 hover:bg-white/[0.06]'
              }`}
            >
              <span className={`block text-xl font-bold tabular-nums ${
                o.total > 0 ? (ativo ? 'text-orange-300' : 'text-stone-100') : 'text-stone-600'
              }`}>
                {o.total}
              </span>
              <span className="block text-[11px] leading-tight text-stone-400">{o.rotulo}</span>
            </button>
          );
        })}
      </div>
      <p className="mb-4 text-[11px] leading-relaxed text-stone-500">
        Só conta quem tem o app instalado e com notificação ligada. Quem desinstalou
        não aparece em lista nenhuma.
      </p>

      {/* Avisos prontos: o botão tem que ser usável em três segundos. */}
      <div className="mb-3 flex flex-wrap gap-1.5">
        {PRONTOS.map((p) => (
          <button
            key={p.rotulo}
            type="button"
            onClick={() => { setTitulo(p.titulo); setCorpo(p.corpo); setFeito(null); }}
            className="rounded-full bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-stone-300 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-stone-100"
          >
            {p.rotulo}
          </button>
        ))}
      </div>

      <label className="block">
        <span className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.12em] text-stone-500">
          Título
          <span className={`tabular-nums ${titulo.length > limites.titulo ? 'text-red-400' : 'text-stone-600'}`}>
            {titulo.length}/{limites.titulo}
          </span>
        </span>
        <input
          value={titulo}
          onChange={(e) => { setTitulo(e.target.value); setFeito(null); }}
          className="mb-3 w-full rounded-lg bg-stone-950 px-3 py-2 text-sm text-stone-100 ring-1 ring-white/10 transition placeholder:text-stone-600 focus:outline-none focus:ring-orange-500/50"
          placeholder="Tem corrida na Inksa"
        />
      </label>

      <label className="block">
        <span className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.12em] text-stone-500">
          Mensagem
          <span className={`tabular-nums ${corpo.length > limites.corpo ? 'text-red-400' : 'text-stone-600'}`}>
            {corpo.length}/{limites.corpo}
          </span>
        </span>
        <textarea
          value={corpo}
          onChange={(e) => { setCorpo(e.target.value); setFeito(null); }}
          rows={3}
          className="mb-3 w-full resize-none rounded-lg bg-stone-950 px-3 py-2 text-sm leading-relaxed text-stone-100 ring-1 ring-white/10 transition placeholder:text-stone-600 focus:outline-none focus:ring-orange-500/50"
          placeholder="Entre no app pra pegar a corrida."
        />
      </label>

      {erro && (
        <p className="mb-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300 ring-1 ring-red-500/20">
          {erro}
        </p>
      )}

      {feito && (
        <div className="mb-3 rounded-lg bg-green-500/10 px-3 py-2.5 ring-1 ring-green-500/25">
          <p className="flex items-center gap-2 text-sm font-semibold text-green-300">
            <CheckCircle2 className="h-4 w-4" />
            {feito.enviados} de {feito.aparelhos} aparelho{feito.aparelhos === 1 ? '' : 's'} recebeu o aviso
          </p>
          {feito.falhas > 0 && (
            <>
              <p className="mt-1.5 text-xs text-amber-300">
                {feito.falhas} falhou — e aqui vai o motivo, não só a contagem:
              </p>
              <ul className="mt-1 space-y-0.5 text-[11px] leading-snug text-stone-400">
                {(feito.erros || []).map((e, i) => <li key={i}>• {e}</li>)}
              </ul>
            </>
          )}
          <p className="mt-2 text-[11px] leading-relaxed text-stone-400">
            "Recebeu" quer dizer que o FCM aceitou. Se o aparelho está desligado ou
            sem internet, a notificação espera — e se a pessoa silenciou o app, ela
            chega sem tocar.
          </p>
        </div>
      )}

      {/* Dois passos de propósito: push não tem desfazer. */}
      {confirmando ? (
        <div className="rounded-lg bg-amber-500/10 p-3 ring-1 ring-amber-500/25">
          <p className="flex items-start gap-2 text-sm text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Vai tocar o celular de <strong className="tabular-nums">{total}</strong>{' '}
              {total === 1 ? 'pessoa' : 'pessoas'} agora. Não dá pra desfazer.
            </span>
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={enviar}
              disabled={enviando}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-orange-500 px-4 py-2 text-sm font-bold text-white transition hover:bg-orange-400 disabled:opacity-50"
            >
              {enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Mandar agora
            </button>
            <button
              type="button"
              onClick={() => setConfirmando(false)}
              disabled={enviando}
              className="rounded-lg bg-white/5 px-4 py-2 text-sm font-semibold text-stone-300 ring-1 ring-white/10 transition hover:bg-white/10 disabled:opacity-50"
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirmando(true)}
          disabled={!podeEnviar}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:bg-white/5 disabled:text-stone-600"
        >
          <Send className="h-4 w-4" />
          {total > 0
            ? `Enviar para ${total} aparelho${total === 1 ? '' : 's'}`
            : 'Ninguém nesta lista'}
        </button>
      )}

      {/* O HISTÓRICO. É isto que responde "será que foi push?" — inclusive os
          disparos automáticos do pré-alerta. */}
      {dados?.ultimos?.length > 0 && (
        <details className="group mt-4">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-stone-500 transition hover:text-stone-300">
            <History className="h-3.5 w-3.5" />
            Últimos 7 dias ({dados.ultimos.length})
            <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
          </summary>
          <ul className="mt-2 space-y-1.5">
            {dados.ultimos.map((u, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg bg-white/[0.02] px-3 py-2 text-xs ring-1 ring-white/5">
                <span className="min-w-0 text-stone-200">{u.titulo}</span>
                <span className="flex items-center gap-2">
                  <Pastilha tom={u.origem === 'admin' ? 'marca' : 'ceu'}>
                    {ORIGEM[u.origem] || u.origem}
                  </Pastilha>
                  <span className="tabular-nums text-stone-400">
                    {u.entregues}/{u.aparelhos}
                  </span>
                  <span className="text-stone-600">{quando(u.em)}</span>
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
