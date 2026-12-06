// src/components/EntregadoresAgoraModal.jsx
//
// A LISTA POR TRÁS DO CARD "ENTREGADORES APTOS" (17/09/2026).
//
// O card dizia "1 de 1 — Todos os online recebem pedido" e parava ali. No dia
// em que esta janela nasceu, esse "1" estava online desde a tarde e sem dar
// sinal de vida havia 5 horas: recebia oferta e ninguém via. O número estava
// certo e escondia justamente o que importava.
//
// ## O QUE A COLUNA "ÚLTIMO SINAL" QUER DIZER
//
// O app do entregador bate no servidor a cada 2 minutos enquanto a tela está
// ligada. Então:
//   ≤ 5 min → app aberto agora
//   ≤ 3 h   → app em segundo plano (celular no bolso, outro app por cima)
//   > 3 h   → sem sinal
//
// ⚠️ O MOTOR DE DESPACHO NÃO OLHA O SINAL — só o botão de online. Quem está
// online e sem sinal há horas continua recebendo oferta, e cada uma queima 60 s
// antes de passar pro próximo. É o único caso em que esta tela chama atenção
// em vermelho, porque é o único em que dá pra agir: mandar mensagem pra ele.
//
// A régua do "apto" (localização + cadastro completo) é a MESMA do número do
// card — as duas saem do mesmo SQL no backend. Se cada uma tivesse a sua, um
// dia o card diria 2 e a lista mostraria 1.
import React, { useCallback, useEffect, useState } from 'react';
import {
  MessageCircle, AlertTriangle, Radio, Moon,
} from 'lucide-react';
import authService from '../services/authService';
import { API_BASE_URL } from '../services/api';
import { mensagemDeErro } from '../utils/mensagemDeErro.js';
import ModalEscuro, { Secao, Linha, Pastilha } from './ModalEscuro';
import ChamarEntregadores from './ChamarEntregadores';

const VEICULO = {
  moto: 'Moto', motorcycle: 'Moto', carro: 'Carro', car: 'Carro',
  bike: 'Bicicleta', bicicleta: 'Bicicleta', utilitario: 'Utilitário', outro: 'Outro',
};

// 7 → "7 min" · 135 → "2h15" · 3118 → "2 dias". O número cru ("3118 min")
// obriga a fazer conta de cabeça justamente quando a pessoa quer decidir rápido.
function duracao(min) {
  if (min == null) return null;
  if (min < 1) return 'agora';
  if (min < 60) return `${min} min`;
  if (min < 24 * 60) {
    const h = Math.floor(min / 60);
    const m = min % 60;
    return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
  }
  const d = Math.floor(min / (24 * 60));
  return `${d} dia${d === 1 ? '' : 's'}`;
}

function estadoDoSinal(min) {
  if (min == null) return { texto: 'nunca deu sinal', cor: 'text-stone-500', nivel: 'sem' };
  if (min <= 5) return { texto: 'app aberto agora', cor: 'text-green-400', nivel: 'ok' };
  if (min <= 180) return { texto: `há ${duracao(min)} · app em segundo plano`, cor: 'text-amber-300', nivel: 'fundo' };
  return { texto: `há ${duracao(min)} sem sinal`, cor: 'text-red-300', nivel: 'sem' };
}

// Número guardado com ou sem o 55 do Brasil. Até 11 dígitos = DDD + número,
// falta o país; o wa.me exige ele.
function linkWhatsApp(telefone) {
  let d = String(telefone || '').replace(/\D/g, '');
  if (!d) return null;
  if (d.length <= 11) d = `55${d}`;
  return `https://wa.me/${d}`;
}

function horaDe(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function Celula({ rotulo, children }) {
  return (
    <div>
      <dt className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">{rotulo}</dt>
      <dd className="mt-0.5 font-medium tabular-nums text-stone-100">{children}</dd>
    </div>
  );
}

function LinhaOnline({ e }) {
  const sinal = estadoDoSinal(e.min_sem_sinal);
  // O caso que pede ação: online (logo, recebe oferta) e ninguém do outro lado.
  const fantasma = sinal.nivel === 'sem';
  const wa = linkWhatsApp(e.telefone);

  return (
    <Linha tom={fantasma ? 'vermelho' : 'neutro'}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-stone-50">{e.nome}</p>
          <p className="mt-0.5 text-xs text-stone-500">{VEICULO[e.veiculo] || e.veiculo || '—'}</p>
        </div>
        {e.apto
          ? <Pastilha tom="verde">Apto</Pastilha>
          : <Pastilha tom="ambar">Não recebe pedido: {e.faltas.join(', ')}</Pastilha>}
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
        <Celula rotulo="Online há">
          {/* "—" e não um chute: quem já estava online antes de a coluna
              existir não tem o horário, e inventar um seria mentir pra baixo. */}
          {e.min_online != null
            ? <>{duracao(e.min_online)}{' '}
                <span className="text-xs font-normal text-stone-500">(desde {horaDe(e.online_desde)})</span></>
            : '—'}
        </Celula>
        <Celula rotulo="Último sinal">
          <span className={sinal.cor}>{sinal.texto}</span>
        </Celula>
        <Celula rotulo="Entregas hoje">{e.entregas_hoje}</Celula>
      </dl>

      {(e.em_entrega || e.com_oferta || e.em_pausa_ate || !e.tem_push) && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {e.em_entrega && <Pastilha tom="ceu">Em entrega agora</Pastilha>}
          {e.com_oferta && <Pastilha tom="violeta">Com oferta na mão</Pastilha>}
          {e.em_pausa_ate && (
            <Pastilha>Em pausa por recusa até {horaDe(e.em_pausa_ate)}</Pastilha>
          )}
          {!e.tem_push && <Pastilha tom="ambar">Notificação desligada</Pastilha>}
        </div>
      )}

      {fantasma && e.apto && (
        <p className="mt-3 flex gap-2 text-xs leading-relaxed text-red-300/90">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            Está online, então recebe oferta — mas o app não dá sinal há {duracao(e.min_sem_sinal)}.
            Cada oferta que ele não vê espera 60 s antes de passar pro próximo.
          </span>
        </p>
      )}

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

export default function EntregadoresAgoraModal({ onClose }) {
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro('');
    try {
      const r = await fetch(`${API_BASE_URL}/api/admin/entregadores/agora`, {
        headers: { Authorization: `Bearer ${authService.getToken()}` },
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j?.error || 'Não foi possível carregar.');
      setDados(j);
    } catch (e) {
      setErro(mensagemDeErro(e, 'Não foi possível carregar os entregadores.'));
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => { carregar(); }, [carregar]);

  const online = dados?.online || [];
  const offline = dados?.offline || [];
  const aptos = online.filter((e) => e.apto).length;

  return (
    <ModalEscuro
      titulo="Entregadores agora"
      subtitulo={dados
        ? (online.length === 0
            ? 'Ninguém online neste minuto.'
            : `${online.length} online · ${aptos} recebem pedido`)
        : undefined}
      aoFechar={onClose}
      aoAtualizar={carregar}
      carregando={carregando}
      vazio={!dados}
      erro={erro}
    >
      {dados && (
        <>
          {/* O BOTAO DE CHAMAR (06/12/2026). Fica ANTES da lista de proposito:
              quem abre esta janela normalmente abriu porque desconfia que nao
              tem ninguem na rua, e a primeira coisa a fazer nesse caso e
              chamar. Depois de enviar, a lista recarrega — e quem religou o
              app aparece logo abaixo. */}
          <div className="mb-5">
            <ChamarEntregadores aoEnviar={carregar} />
          </div>

          <Secao
            titulo="Online" qtd={online.length} icone={Radio}
            explica="Com o botão de online ligado — é quem o motor de despacho considera."
          >
            {online.length === 0 ? (
              <p className="rounded-xl bg-white/[0.02] p-4 text-sm text-stone-400 ring-1 ring-white/5">
                Ninguém online agora. Se entrar um pedido, ele espera até alguém ligar o app.
              </p>
            ) : (
              <ul className="space-y-2">
                {online.map((e) => <LinhaOnline key={e.id} e={e} />)}
              </ul>
            )}
          </Secao>

          {offline.length > 0 && (
            <Secao
              titulo="Offline · vistos nos últimos 7 dias" qtd={offline.length} icone={Moon}
              explica="Não recebem pedido agora, mas estão ativos na praça."
            >
              <ul className="divide-y divide-white/5 overflow-hidden rounded-xl bg-white/[0.02] ring-1 ring-white/5">
                {offline.map((e) => {
                  const wa = linkWhatsApp(e.telefone);
                  return (
                    <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                      <span className="min-w-0">
                        <span className="font-medium text-stone-100">{e.nome}</span>
                        <span className="ml-2 text-xs text-stone-500">{VEICULO[e.veiculo] || e.veiculo || ''}</span>
                      </span>
                      <span className="flex items-center gap-3">
                        <span className="tabular-nums text-stone-500">
                          visto há {duracao(e.min_sem_sinal) || '—'}
                        </span>
                        {wa && (
                          <a
                            href={wa}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Chamar ${e.nome} no WhatsApp`}
                            className="text-green-400 transition hover:text-green-300"
                          >
                            <MessageCircle className="h-4 w-4" />
                          </a>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Secao>
          )}
        </>
      )}
    </ModalEscuro>
  );
}
