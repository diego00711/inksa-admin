// src/components/LojasAgoraModal.jsx
//
// A LISTA POR TRÁS DO CARTÃO "LOJAS ABERTAS AGORA".
//
// "1 de 17" é verdade e não serve pra nada. As três perguntas que vêm logo
// atrás não tinham resposta em canto nenhum do admin:
//
//   - quem é a 1?
//   - as 16 estão fechadas porque é domingo, ou porque esqueceram o botão?
//   - alguma delas venderia, se abrisse?
//
// A última é a que dói. Em 06/12/2026, SEIS das dezessete lojas aprovadas e
// ativas tinham o cardápio VAZIO. Abrir não resolveria: o cliente entra e não
// acha o que pedir. Essas não são "lojas fechadas", são lojas que não existem
// pro cliente — e por isso têm seção própria aqui.
//
// ## AUTOMÁTICO x MANUAL MUDA A CONVERSA
//
// Com `hours_auto` ligado, o job de horário SOBRESCREVE o botão do parceiro:
// não adianta pedir pra ele apertar "abrir", porque o job fecha de novo. Com
// ele desligado, o botão é soberano e a loja só abre se alguém apertar. É a
// diferença entre "corrige o horário cadastrado" e "aperta o botão" — por
// isso vai escrito em cada linha.
//
// ## O ÚLTIMO SINAL DO PAINEL
//
// `last_heartbeat` é quando o painel do parceiro deu sinal pela última vez.
// Mais de um mês sem sinal quer dizer que ninguém daquela loja abre o sistema
// — ela está no ar mas não tem ninguém do outro lado pra aceitar pedido.
import React, { useCallback, useEffect, useState } from 'react';
import {
  Loader2, X, RefreshCw, DoorOpen, DoorClosed, Clock, Hand, BookX, Bike, Truck,
} from 'lucide-react';
import authService from '../services/authService';
import { API_BASE_URL } from '../services/api';
import { mensagemDeErro } from '../utils/mensagemDeErro.js';

// Horas viram algo que se lê sem contar nos dedos.
function semSinal(horas) {
  if (horas == null) return 'nunca abriu o painel';
  if (horas < 1) return 'painel ativo agora';
  if (horas < 24) return `painel há ${horas}h`;
  const d = Math.round(horas / 24);
  return `painel há ${d} ${d === 1 ? 'dia' : 'dias'}`;
}

// Um mês sem abrir o painel não é detalhe: é uma loja sem ninguém do outro lado.
const ABANDONADA_HORAS = 24 * 30;

function Linha({ l }) {
  const sumida = l.horas_sem_painel == null || l.horas_sem_painel >= ABANDONADA_HORAS;

  return (
    <li className={`rounded-lg border p-3 ${
      l.itens === 0 ? 'border-amber-200 bg-amber-50/50'
        : l.aberta ? 'border-green-200 bg-green-50/50'
        : 'border-stone-200'
    }`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 font-semibold text-stone-900">{l.nome}</p>
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
          l.aberta ? 'bg-green-100 text-green-700' : 'bg-stone-100 text-stone-600'
        }`}>
          {l.aberta ? <DoorOpen className="h-3.5 w-3.5" /> : <DoorClosed className="h-3.5 w-3.5" />}
          {l.aberta ? 'aberta' : 'fechada'}
        </span>
      </div>

      <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600">
        <span className="inline-flex items-center gap-1">
          {l.automatico
            ? <><Clock className="h-3.5 w-3.5 text-stone-400" />horário automático</>
            : <><Hand className="h-3.5 w-3.5 text-stone-400" />botão manual</>}
        </span>
        <span className="inline-flex items-center gap-1">
          {l.entrega === 'own'
            ? <><Bike className="h-3.5 w-3.5 text-stone-400" />entrega própria</>
            : <><Truck className="h-3.5 w-3.5 text-stone-400" />entrega da Inksa</>}
        </span>
        <span className={l.itens === 0 ? 'font-semibold text-amber-700' : ''}>
          {l.itens === 0 ? 'cardápio vazio' : `${l.itens} ${l.itens === 1 ? 'item' : 'itens'}`}
        </span>
        <span className={sumida ? 'font-medium text-amber-700' : 'text-stone-500'}>
          {semSinal(l.horas_sem_painel)}
        </span>
      </p>
    </li>
  );
}

function Secao({ titulo, explica, lojas, icone: Icone }) {
  if (!lojas?.length) return null;
  return (
    <section>
      <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold text-stone-900">
        {Icone && <Icone className="h-4 w-4 text-stone-400" />}
        {titulo} ({lojas.length})
      </h3>
      {explica && <p className="mb-3 text-xs text-stone-500">{explica}</p>}
      <ul className="space-y-2">{lojas.map((l) => <Linha key={l.id} l={l} />)}</ul>
    </section>
  );
}

export default function LojasAgoraModal({ onClose }) {
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro('');
    try {
      const r = await fetch(`${API_BASE_URL}/api/admin/lojas/agora`, {
        headers: { Authorization: `Bearer ${authService.getToken()}` },
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j?.message || j?.error || 'Não foi possível carregar.');
      setDados(j.data);
    } catch (e) {
      setErro(mensagemDeErro(e, 'Não foi possível carregar as lojas.'));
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

  const semCardapio = dados?.sem_cardapio || [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
      onClick={(ev) => { if (ev.target === ev.currentTarget) onClose(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="lojas-agora-titulo"
        className="flex w-full max-w-2xl flex-col rounded-lg bg-white shadow-xl max-h-[90vh]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-stone-100 p-5">
          <div>
            <h2 id="lojas-agora-titulo" className="text-lg font-semibold text-stone-900">
              As lojas agora
            </h2>
            {dados && (
              <p className="mt-0.5 text-xs text-stone-500">
                {dados.total_abertas} aberta{dados.total_abertas === 1 ? '' : 's'} de{' '}
                {dados.total} aprovada{dados.total === 1 ? '' : 's'}
                {semCardapio.length > 0 &&
                  ` · ${semCardapio.length} não venderia nem aberta`}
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

        <div className="space-y-5 overflow-y-auto p-5">
          {carregando && !dados && (
            <div className="flex items-center gap-2 py-6 text-sm text-stone-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
            </div>
          )}

          {erro && <p className="text-sm text-red-600">{erro}</p>}

          {dados && (
            <>
              <Secao
                titulo="Abertas agora" icone={DoorOpen}
                explica="Com cardápio no ar: o cliente consegue pedir neste minuto."
                lojas={dados.abertas}
              />
              <Secao
                titulo="Fechadas, mas prontas" icone={DoorClosed}
                explica={'Têm cardápio. "Horário automático" fecha sozinho pelo horário cadastrado — nesse caso não adianta pedir pra apertar o botão, tem que corrigir o horário.'}
                lojas={dados.fechadas}
              />
              <Secao
                titulo="Não venderiam nem abertas" icone={BookX}
                explica="Cardápio vazio. Abrir não resolve — o cliente entra e não acha o que pedir. É aqui que o cadastro de cardápio rende mais."
                lojas={semCardapio}
              />
              {!dados.abertas?.length && !dados.fechadas?.length && !semCardapio.length && (
                <p className="text-sm text-stone-500">Nenhuma loja aprovada e ativa.</p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
