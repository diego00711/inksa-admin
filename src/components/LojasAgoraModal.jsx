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
  DoorOpen, DoorClosed, Clock, Hand, BookX, Bike, Truck,
  Smartphone, Monitor, BellOff, HelpCircle,
} from 'lucide-react';
import authService from '../services/authService';
import { API_BASE_URL } from '../services/api';
import { mensagemDeErro } from '../utils/mensagemDeErro.js';
import ModalEscuro, { Secao, Linha, Pastilha, Dado } from './ModalEscuro';

// Horas viram algo que se lê sem contar nos dedos.
function semSinal(horas) {
  if (horas == null) return 'nunca abriu o painel';
  if (horas < 1) return 'painel ativo agora';
  if (horas < 24) return `painel há ${horas}h`;
  const d = Math.round(horas / 24);
  return `painel há ${d} ${d === 1 ? 'dia' : 'dias'}`;
}

// ONDE O PARCEIRO RECEBE O AVISO DE PEDIDO NOVO — e se ele TOCA.
//
// São três mundos, e só um é mudo:
//   app ........... toca (canal `inksa_urgente`, só existe dentro do APK)
//   pc ............ toca (o navegador fica na tela, ninguém o mata)
//   celular-web ... NÃO TOCA. O Android desliga o navegador em segundo plano.
//
// Medido sobre os pedidos desde 01/10/2026: as lojas de PC perderam 1 pedido
// em 14; as de celular, 3 em 8. As três que já deixaram pedido morrer eram
// todas de celular. Este campo é o que transforma "acho que é o celular dele"
// em lista — e lista dá pra ligar.
const PAINEL = {
  'app':         { texto: 'app instalado', icone: Smartphone, alerta: false },
  'pc':          { texto: 'painel no PC',  icone: Monitor,    alerta: false },
  'celular-web': { texto: 'celular pelo site — NÃO TOCA', icone: BellOff, alerta: true },
};
// null = nunca registrou token. Não é o mesmo que "não toca": é "não sabemos",
// e vale tanto pra loja que nunca abriu o painel quanto pra quem só vai
// aparecer no próximo login, agora que o app passou a mandar a plataforma.
const PAINEL_DESCONHECIDO = { texto: 'aviso: sem registro', icone: HelpCircle, alerta: false };

// Um mês sem abrir o painel não é detalhe: é uma loja sem ninguém do outro lado.
const ABANDONADA_HORAS = 24 * 30;

function LinhaLoja({ l }) {
  const sumida = l.horas_sem_painel == null || l.horas_sem_painel >= ABANDONADA_HORAS;
  const painel = PAINEL[l.painel] || PAINEL_DESCONHECIDO;
  const tom = l.itens === 0 ? 'ambar' : l.aberta ? 'verde' : 'neutro';

  return (
    <Linha tom={tom}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 font-semibold text-stone-50">{l.nome}</p>
        <Pastilha tom={l.aberta ? 'verde' : 'neutro'} icone={l.aberta ? DoorOpen : DoorClosed}>
          {l.aberta ? 'aberta' : 'fechada'}
        </Pastilha>
      </div>

      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <Dado icone={l.automatico ? Clock : Hand}>
          {l.automatico ? 'horário automático' : 'botão manual'}
        </Dado>
        <Dado icone={l.entrega === 'own' ? Bike : Truck}>
          {l.entrega === 'own' ? 'entrega própria' : 'entrega da Inksa'}
        </Dado>
        <Dado tom={l.itens === 0 ? 'font-semibold text-amber-300' : 'text-stone-400'}>
          {l.itens === 0 ? 'cardápio vazio' : `${l.itens} ${l.itens === 1 ? 'item' : 'itens'}`}
        </Dado>
        <Dado tom={sumida ? 'font-medium text-amber-300' : 'text-stone-500'}>
          {semSinal(l.horas_sem_painel)}
        </Dado>
        <Dado icone={painel.icone}
              tom={painel.alerta ? 'font-semibold text-amber-300' : 'text-stone-500'}>
          {painel.texto}
        </Dado>
      </p>
    </Linha>
  );
}

function SecaoLojas({ titulo, explica, lojas, icone }) {
  if (!lojas?.length) return null;
  return (
    <Secao titulo={titulo} qtd={lojas.length} icone={icone} explica={explica}>
      <ul className="space-y-2">{lojas.map((l) => <LinhaLoja key={l.id} l={l} />)}</ul>
    </Secao>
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

  const semCardapio = dados?.sem_cardapio || [];

  return (
    <ModalEscuro
      titulo="As lojas agora"
      subtitulo={dados
        ? `${dados.total_abertas} aberta${dados.total_abertas === 1 ? '' : 's'} de `
          + `${dados.total} aprovada${dados.total === 1 ? '' : 's'}`
          + (semCardapio.length > 0 ? ` · ${semCardapio.length} não venderia nem aberta` : '')
        : undefined}
      aoFechar={onClose}
      aoAtualizar={carregar}
      carregando={carregando}
      vazio={!dados}
      erro={erro}
    >
      {dados && (
        <>
          <SecaoLojas
            titulo="Abertas agora" icone={DoorOpen}
            explica="Com cardápio no ar: o cliente consegue pedir neste minuto."
            lojas={dados.abertas}
          />
          <SecaoLojas
            titulo="Fechadas, mas prontas" icone={DoorClosed}
            explica={'Têm cardápio. "Horário automático" fecha sozinho pelo horário cadastrado — nesse caso não adianta pedir pra apertar o botão, tem que corrigir o horário.'}
            lojas={dados.fechadas}
          />
          <SecaoLojas
            titulo="Não venderiam nem abertas" icone={BookX}
            explica="Cardápio vazio. Abrir não resolve — o cliente entra e não acha o que pedir. É aqui que o cadastro de cardápio rende mais."
            lojas={semCardapio}
          />
          {!dados.abertas?.length && !dados.fechadas?.length && !semCardapio.length && (
            <p className="text-sm text-stone-500">Nenhuma loja aprovada e ativa.</p>
          )}
        </>
      )}
    </ModalEscuro>
  );
}
