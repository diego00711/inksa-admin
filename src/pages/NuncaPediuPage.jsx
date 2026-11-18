import React, { useEffect, useMemo, useState } from 'react';
import { UserX, BellRing, RefreshCw, Phone, Ticket, CheckCircle2, ShieldAlert } from 'lucide-react';
import { API_BASE_URL } from '../services/api';
import authService from '../services/authService';
import { mensagemDeErro } from '../utils/mensagemDeErro.js';

/**
 * Cadastrou e nunca pediu.
 *
 * O maior buraco do funil. Em 18/11/2026: 60 clientes cadastrados, 4 pediram.
 * Os outros 56 entraram, ganharam número da rifa e nunca voltaram — e até
 * esta tela nascer o admin sabia disso e não oferecia NADA pra fazer a
 * respeito. Painel que só acusa é painel que se aprende a ignorar (a mesma
 * razão da tela de carrinhos parados).
 *
 * O assunto é a RIFA, e não desconto, por dois motivos: é por ela que
 * praticamente todos entraram, e lembrar alguém de um número que ele JÁ TEM
 * custa zero — cupom de frete sai do bolso da plataforma.
 *
 * ⚠️ UM AVISO POR PESSOA POR DIA, garantido no banco. O serviço de push é
 * explícito: notificação de campanha é a única coisa que faz o cliente
 * desinstalar o app, e quem desinstala não volta. Por isso não existe aqui
 * nenhum botão de "mandar de novo".
 *
 * ⚠️ A CONTA DE REVISÃO DO PLAY aparece marcada e com o botão desligado. Ela
 * existe pro Google entrar no app pra revisar — não se chama, e não se apaga.
 */

function quando(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const dias = Math.floor((Date.now() - d.getTime()) / 86400000);
  if (dias <= 0) return 'hoje';
  if (dias === 1) return 'ontem';
  if (dias < 30) return `${dias} dias`;
  const meses = Math.floor(dias / 30);
  return meses === 1 ? '1 mês' : `${meses} meses`;
}

export default function NuncaPediuPage() {
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(null);
  const [aviso, setAviso] = useState(null);

  const carregar = async () => {
    setCarregando(true);
    setErro('');
    try {
      const r = await fetch(`${API_BASE_URL}/api/admin/nunca-pediu`, {
        headers: { Authorization: `Bearer ${authService.getToken()}` },
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j?.message || 'Falha ao carregar');
      setDados(j.data);
    } catch (e) {
      setErro(mensagemDeErro(e, 'Falha ao carregar'));
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => { carregar(); }, []);

  // Quem pode receber AGORA. O backend decide de novo — isto aqui só liga e
  // desliga botão; a regra do dia mora no índice único do banco.
  const chamaveis = useMemo(() => {
    if (!dados) return [];
    return (dados.pessoas || []).filter(
      (p) => p.tem_push && !p.conta_de_teste && !p.ja_chamado_hoje && p.numeros > 0,
    );
  }, [dados]);

  const chamar = async (ids, chave) => {
    setEnviando(chave);
    setAviso(null);
    try {
      const r = await fetch(`${API_BASE_URL}/api/admin/nunca-pediu/chamar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authService.getToken()}`,
        },
        body: JSON.stringify({ client_ids: ids }),
      });
      const j = await r.json();
      setAviso({ ok: r.ok, texto: j?.message || (r.ok ? 'Enviado.' : 'Não deu.') });
      if (r.ok) await carregar();
    } catch {
      setAviso({ ok: false, texto: 'Falha de rede ao enviar.' });
    } finally {
      setEnviando(null);
    }
  };

  if (carregando) return <div className="p-8 text-gray-500">Carregando…</div>;
  if (erro) {
    return (
      <div className="p-8">
        <p className="text-red-600 mb-3">{erro}</p>
        <button onClick={carregar} className="px-4 py-2 rounded border border-gray-300">
          Tentar de novo
        </button>
      </div>
    );
  }
  if (!dados) return null;

  const { pessoas, total, com_push, com_telefone, sem_contato } = dados;

  return (
    <div className="container mx-auto px-4 py-8 space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <UserX size={22} /> Cadastrou e nunca pediu
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Criaram conta e não fizeram nenhum pedido. O aviso fala do número
            da rifa que a pessoa já tem — um por pessoa por dia.
          </p>
        </div>
        <button
          onClick={carregar}
          className="shrink-0 flex items-center gap-2 px-3 py-2 rounded border border-gray-300 text-sm hover:bg-gray-50"
        >
          <RefreshCw size={15} /> Atualizar
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Cartao rotulo="Nunca pediram" valor={total} />
        <Cartao rotulo="Dá pra avisar no app" valor={com_push} />
        <Cartao rotulo="Têm telefone" valor={com_telefone} />
        {/* O número que decide o que pedir no cadastro: gente que entrou e não
            deixou nenhum caminho de volta. Não há campanha que alcance. */}
        <Cartao rotulo="Sem nenhum contato" valor={sem_contato} alerta={sem_contato > 0} />
      </div>

      {aviso && (
        <p
          className={`text-sm rounded-lg border px-3 py-2 ${
            aviso.ok
              ? 'bg-green-50 border-green-200 text-green-800'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          {aviso.texto}
        </p>
      )}

      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">
          O que a pessoa recebe
        </p>
        <p className="text-sm text-gray-800">
          <strong>Seu número na rifa: 37</strong>
          <br />
          Você está concorrendo a uma scooter elétrica. A cada R$ 50 em pedidos
          entregues você ganha mais um número, e o valor é cumulativo.
        </p>
        <p className="text-xs text-gray-500 mt-2">
          O número é o de verdade, da pessoa. Quem tem mais de um recebe
          &ldquo;Você tem N números na rifa&rdquo;. Tocar no aviso abre{' '}
          <code className="text-[11px]">/rifa</code>.
        </p>
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="text-lg font-semibold text-gray-900">
          {total} {total === 1 ? 'pessoa' : 'pessoas'}
        </h2>
        <button
          onClick={() => chamar(chamaveis.map((p) => p.id), 'todos')}
          disabled={chamaveis.length === 0 || enviando === 'todos'}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-orange-500 text-white text-sm font-semibold hover:bg-orange-600 disabled:opacity-50 disabled:hover:bg-orange-500"
        >
          <BellRing size={15} />
          {enviando === 'todos'
            ? 'Enviando…'
            : chamaveis.length === 0
              ? 'Ninguém pra avisar agora'
              : `Avisar os ${chamaveis.length} que dá`}
        </button>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white overflow-x-auto">
        {pessoas.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-green-700 p-4">
            <CheckCircle2 size={16} /> Todo mundo que se cadastrou já pediu.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-gray-400 border-b border-gray-100">
                <th className="p-3 font-medium">Pessoa</th>
                <th className="p-3 font-medium">Rifa</th>
                <th className="p-3 font-medium">Cadastrou há</th>
                <th className="p-3 font-medium">Última vez no app</th>
                <th className="p-3 font-medium">Veio de</th>
                <th className="p-3 font-medium text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {pessoas.map((p) => (
                <tr key={p.id} className={p.conta_de_teste ? 'bg-gray-50' : undefined}>
                  <td className="p-3">
                    <span className="block text-gray-800 font-medium">
                      {p.nome}
                      {p.conta_de_teste && (
                        <span className="ml-2 inline-flex items-center gap-1 rounded bg-gray-200 px-1.5 py-0.5 text-[10px] font-semibold text-gray-600">
                          <ShieldAlert size={10} /> CONTA DO PLAY
                        </span>
                      )}
                    </span>
                    {p.telefone ? (
                      <a
                        href={`https://wa.me/55${String(p.telefone).replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
                      >
                        <Phone size={11} /> {p.telefone}
                      </a>
                    ) : (
                      <span className="text-xs text-gray-400">sem telefone</span>
                    )}
                  </td>
                  <td className="p-3 text-gray-700">
                    {p.numeros > 0 ? (
                      <span className="inline-flex items-center gap-1">
                        <Ticket size={13} className="text-orange-500" />
                        {p.numeros === 1 ? `nº ${p.primeiro_numero}` : `${p.numeros} números`}
                      </span>
                    ) : (
                      <span className="text-xs text-gray-400">nenhum</span>
                    )}
                  </td>
                  <td className="p-3 text-gray-700">{p.dias === 0 ? 'hoje' : `${p.dias} dias`}</td>
                  <td className="p-3 text-gray-600">
                    {quando(p.last_seen) || <span className="text-xs text-gray-400">nunca</span>}
                  </td>
                  <td className="p-3 text-gray-600">
                    {p.origem_campanha || <span className="text-xs text-gray-400">—</span>}
                  </td>
                  <td className="p-3">
                    <div className="flex items-center justify-end">
                      {p.conta_de_teste ? (
                        <span className="text-xs text-gray-400">não se chama</span>
                      ) : !p.tem_push ? (
                        <span className="text-xs text-gray-400">sem avisos ligados</span>
                      ) : p.numeros === 0 ? (
                        <span className="text-xs text-gray-400">sem número</span>
                      ) : p.ja_chamado_hoje ? (
                        <span className="text-xs text-gray-500">já avisado hoje</span>
                      ) : (
                        <button
                          onClick={() => chamar([p.id], p.id)}
                          disabled={enviando === p.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500 text-white text-xs font-semibold hover:bg-orange-600 disabled:opacity-60"
                        >
                          <BellRing size={13} />
                          {enviando === p.id ? 'Enviando…' : 'Avisar'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {sem_contato > 0 && (
        <p className="text-xs text-gray-500">
          {sem_contato} {sem_contato === 1 ? 'pessoa entrou' : 'pessoas entraram'} sem
          telefone e sem avisos ligados. Não há campanha que alcance — a única
          saída é pedir o telefone no cadastro e oferecer a permissão de aviso
          na primeira abertura do app.
        </p>
      )}
    </div>
  );
}

function Cartao({ rotulo, valor, alerta }) {
  return (
    <div
      className={`rounded-xl border p-3 ${
        alerta ? 'border-amber-200 bg-amber-50' : 'border-gray-200 bg-white'
      }`}
    >
      <p className="text-xs uppercase tracking-wide text-gray-400">{rotulo}</p>
      <p className={`text-2xl font-bold ${alerta ? 'text-amber-700' : 'text-gray-900'}`}>
        {valor ?? 0}
      </p>
    </div>
  );
}
