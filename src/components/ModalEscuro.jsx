// src/components/ModalEscuro.jsx
//
// A MOLDURA DOS MODAIS DO PAINEL.
//
// Os quatro modais do dashboard tinham o mesmo cabeçalho, o mesmo botão de
// atualizar, o mesmo X, o mesmo listener de Esc e o mesmo parágrafo de erro,
// copiados quatro vezes. Quando o painel virou escuro isso ficou caro: um
// modal branco abrindo em cima de uma tela escura parece defeito, e eu teria
// que repintar a mesma coisa quatro vezes — com quatro chances de esquecer uma.
//
// Agora a casca mora aqui. Quem usa entrega só o conteúdo.
//
// ## POR QUE ESCURO, E NÃO SÓ "TEMA"
//
// O modal flutua SOBRE o painel. Se ele fosse claro, cada clique num cartão
// jogaria um retângulo branco na cara de quem está olhando uma tela escura —
// o mesmo problema de brilho que o painel acabou de resolver.
import React, { useEffect } from 'react';
import { Loader2, X, RefreshCw } from 'lucide-react';

export default function ModalEscuro({
  titulo,
  subtitulo,
  aoFechar,
  aoAtualizar,
  carregando = false,
  vazio = false,
  erro = '',
  largura = 'max-w-2xl',
  children,
}) {
  const id = React.useId();

  useEffect(() => {
    const aoApertar = (ev) => { if (ev.key === 'Escape') aoFechar(); };
    window.addEventListener('keydown', aoApertar);
    return () => window.removeEventListener('keydown', aoApertar);
  }, [aoFechar]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
      onClick={(ev) => { if (ev.target === ev.currentTarget) aoFechar(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        className={`flex max-h-[90vh] w-full ${largura} flex-col overflow-hidden rounded-2xl bg-stone-900 shadow-2xl shadow-black/60 ring-1 ring-white/10`}
      >
        {/* Fio de luz na borda de cima: a única coisa que separa um painel
            escuro de um retângulo chapado. */}
        <div aria-hidden className="h-px shrink-0 bg-gradient-to-r from-transparent via-white/20 to-transparent" />

        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-white/5 p-5">
          <div className="min-w-0">
            <h2 id={id} className="text-lg font-semibold tracking-tight text-stone-50">
              {titulo}
            </h2>
            {subtitulo && <p className="mt-0.5 text-xs text-stone-400">{subtitulo}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {aoAtualizar && (
              <button
                type="button"
                onClick={aoAtualizar}
                disabled={carregando}
                aria-label="Atualizar"
                className="rounded-lg p-1.5 text-stone-500 transition hover:bg-white/5 hover:text-stone-200 disabled:opacity-40"
              >
                <RefreshCw className={`h-5 w-5 ${carregando ? 'animate-spin' : ''}`} />
              </button>
            )}
            <button
              type="button"
              onClick={aoFechar}
              aria-label="Fechar"
              className="rounded-lg p-1.5 text-stone-500 transition hover:bg-white/5 hover:text-stone-200"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="space-y-6 overflow-y-auto p-5">
          {carregando && vazio && (
            <div className="flex items-center gap-2 py-6 text-sm text-stone-400">
              <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
            </div>
          )}
          {erro && (
            <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300 ring-1 ring-red-500/20">
              {erro}
            </p>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- *
 * Peças que os modais repetem.
 * ---------------------------------------------------------------- */

// Cabeçalho de seção com contagem. A explicação é obrigatória de propósito:
// seção sem explicação vira lista de nomes sem motivo.
export function Secao({ titulo, explica, qtd, icone: Icone, children }) {
  return (
    <section>
      <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold text-stone-100">
        {Icone && <Icone className="h-4 w-4 text-stone-500" />}
        {titulo}
        {qtd != null && <span className="tabular-nums text-stone-500">({qtd})</span>}
      </h3>
      {explica && <p className="mb-3 text-xs leading-relaxed text-stone-400">{explica}</p>}
      {children}
    </section>
  );
}

// Linha de lista. `tom` pinta a borda esquerda sem encher o fundo: num painel
// escuro, fundo colorido em cada linha briga com o texto.
const TONS_LINHA = {
  neutro: 'ring-white/5',
  verde:  'ring-green-500/20 bg-green-500/[0.04]',
  ambar:  'ring-amber-500/25 bg-amber-500/[0.05]',
  vermelho: 'ring-red-500/25 bg-red-500/[0.05]',
};

export function Linha({ tom = 'neutro', children }) {
  return (
    <li className={`rounded-xl bg-white/[0.02] p-3.5 ring-1 ${TONS_LINHA[tom] || TONS_LINHA.neutro}`}>
      {children}
    </li>
  );
}

// Pastilha de estado. Cor NUNCA é enfeite aqui: verde = bom, âmbar = pede
// atenção, vermelho = problema, neutro = informação.
const TONS_PASTILHA = {
  neutro:   'bg-white/5 text-stone-300 ring-white/10',
  verde:    'bg-green-500/15 text-green-300 ring-green-500/25',
  ambar:    'bg-amber-500/15 text-amber-300 ring-amber-500/25',
  vermelho: 'bg-red-500/15 text-red-300 ring-red-500/25',
  marca:    'bg-orange-500/15 text-orange-300 ring-orange-500/25',
  ceu:      'bg-sky-500/15 text-sky-300 ring-sky-500/25',
  violeta:  'bg-violet-500/15 text-violet-300 ring-violet-500/25',
};

export function Pastilha({ tom = 'neutro', icone: Icone, children }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${TONS_PASTILHA[tom] || TONS_PASTILHA.neutro}`}>
      {Icone && <Icone className="h-3.5 w-3.5" />}
      {children}
    </span>
  );
}

// Dado secundário da linha: ícone apagado + texto. Em volume, isto é o que
// deixa a lista legível sem virar parede de texto.
export function Dado({ icone: Icone, children, tom = '' }) {
  return (
    <span className={`inline-flex items-center gap-1 ${tom || 'text-stone-400'}`}>
      {Icone && <Icone className="h-3.5 w-3.5 text-stone-600" />}
      {children}
    </span>
  );
}
