// src/components/ClientesAgoraModal.jsx
//
// A LISTA POR TRÁS DOS CARTÕES "CLIENTES COM O APP ABERTO" E "ATIVOS HOJE".
//
// Os dois cartões diziam um NÚMERO e paravam ali. Em 18/11/2026, logo depois
// do primeiro push da rifa, o cartão marcou 1 — e a única pergunta que
// importava era QUEM: se fosse quem recebeu o aviso, o push tinha funcionado;
// se fosse outra pessoa, não. O número estava certo e escondia justamente o
// que decidia o passo seguinte.
//
// Mesma doença, mesmo remédio da janela de entregadores (17/09) e da tela de
// carrinhos parados.
//
// ## O QUE CADA COLUNA QUER DIZER
//
// `last_seen` é PRESENÇA, não um botão. O app do cliente bate no servidor
// enquanto está aberto — cliente não tem "ficar online" como o entregador
// tem. Então "há 2h" aqui NÃO é problema de ninguém: quer dizer que a pessoa
// fechou o app. É por isso que nada nesta janela fica vermelho.
//
// O corte de 5 minutos é o mesmo do cartão, e vem do mesmo SQL no backend. Se
// cada um tivesse a sua régua, um dia o cartão diria 3 e a lista mostraria 2.
import React, { useCallback, useEffect, useState } from 'react';
import {
  MessageCircle, ShoppingCart, Ticket, BellRing, Wifi, WifiOff,
} from 'lucide-react';
import authService from '../services/authService';
import { API_BASE_URL } from '../services/api';
import { brl } from '../utils/dinheiro';
import { mensagemDeErro } from '../utils/mensagemDeErro.js';
import ModalEscuro, { Secao, Linha, Pastilha } from './ModalEscuro';

function duracao(min) {
  if (min == null) return null;
  if (min < 1) return 'agora';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
}

function horaDe(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

// Número guardado com ou sem o 55 do Brasil. Até 11 dígitos = DDD + número,
// falta o país; o wa.me exige ele.
function linkWhatsApp(telefone) {
  let d = String(telefone || '').replace(/\D/g, '');
  if (!d) return null;
  if (d.length <= 11) d = `55${d}`;
  return `https://wa.me/${d}`;
}

function LinhaCliente({ c, aberto }) {
  const wa = linkWhatsApp(c.telefone);
  // O caso que pede ação: montou carrinho e não fechou, com o app ainda na
  // mão. É o único momento em que uma mensagem chega na hora certa.
  const quente = c.itens_carrinho > 0 && c.pedidos_hoje === 0;

  return (
    <Linha tom={quente ? 'ambar' : 'neutro'}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-stone-50">{c.nome}</p>
          <p className="mt-0.5 text-xs text-stone-500">
            {aberto ? 'com o app aberto' : `última vez às ${horaDe(c.last_seen)}`}
            {!aberto && c.min_sem_sinal != null && ` · há ${duracao(c.min_sem_sinal)}`}
          </p>
        </div>
        {aberto && <Pastilha tom="ceu" icone={Wifi}>agora</Pastilha>}
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {c.pedidos_hoje > 0 ? (
          <Pastilha tom="verde">Pediu hoje</Pastilha>
        ) : c.pedidos > 0 ? (
          <Pastilha>{c.pedidos} {c.pedidos === 1 ? 'pedido' : 'pedidos'} no total</Pastilha>
        ) : (
          <Pastilha>Nunca pediu</Pastilha>
        )}

        {c.itens_carrinho > 0 && (
          <Pastilha tom="ambar" icone={ShoppingCart}>
            {c.itens_carrinho} {c.itens_carrinho === 1 ? 'item' : 'itens'}
            {c.valor_carrinho > 0 && ` · ${brl(c.valor_carrinho)}`}
          </Pastilha>
        )}

        {c.numeros > 0 && (
          <Pastilha tom="marca" icone={Ticket}>
            {c.numeros} {c.numeros === 1 ? 'número' : 'números'}
          </Pastilha>
        )}

        {/* O elo que fecha a conta: esta pessoa abriu o app DEPOIS de receber
            o aviso de hoje. Sem isto a lista diz quem entrou e não diz por quê. */}
        {c.recebeu_aviso_hoje && (
          <Pastilha tom="violeta" icone={BellRing}>recebeu aviso hoje</Pastilha>
        )}

        {c.origem_campanha && (
          <Pastilha tom="marca">veio de {c.origem_campanha}</Pastilha>
        )}
      </div>

      {wa && (
        <a
          href={wa}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-green-400 transition hover:text-green-300"
        >
          <MessageCircle className="h-4 w-4" /> Chamar no WhatsApp
        </a>
      )}
    </Linha>
  );
}

export default function ClientesAgoraModal({ onClose }) {
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro('');
    try {
      const r = await fetch(`${API_BASE_URL}/api/admin/clientes/agora`, {
        headers: { Authorization: `Bearer ${authService.getToken()}` },
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j?.message || j?.error || 'Não foi possível carregar.');
      setDados(j.data);
    } catch (e) {
      setErro(mensagemDeErro(e, 'Não foi possível carregar quem está no app.'));
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => { carregar(); }, [carregar]);

  const agora = dados?.agora || [];
  const antes = dados?.antes || [];

  return (
    <ModalEscuro
      titulo="Quem abriu o app hoje"
      subtitulo={dados
        ? `${dados.total_hoje} no dia · ${dados.pediram_hoje} pediram · ${dados.com_carrinho} com carrinho montado`
        : undefined}
      aoFechar={onClose}
      aoAtualizar={carregar}
      carregando={carregando}
      vazio={!dados}
      erro={erro}
    >
      {dados && (
        <>
          <Secao
            titulo="Com o app aberto" qtd={agora.length} icone={Wifi}
            explica="Deram sinal nos últimos 5 minutos — é o número do cartão."
          >
            {agora.length === 0 ? (
              <p className="text-sm text-stone-500">Ninguém com o app aberto neste minuto.</p>
            ) : (
              <ul className="space-y-2">
                {agora.map((c) => <LinhaCliente key={c.id} c={c} aberto />)}
              </ul>
            )}
          </Secao>

          <Secao
            titulo="Mais cedo hoje" qtd={antes.length} icone={WifiOff}
            explica="Abriram o app hoje e já fecharam. Fechar o app é normal — aqui não é sinal de problema, é só o fim da visita."
          >
            {antes.length === 0 ? (
              <p className="text-sm text-stone-500">Ninguém mais passou por aqui hoje.</p>
            ) : (
              <ul className="space-y-2">
                {antes.map((c) => <LinhaCliente key={c.id} c={c} aberto={false} />)}
              </ul>
            )}
          </Secao>
        </>
      )}
    </ModalEscuro>
  );
}
