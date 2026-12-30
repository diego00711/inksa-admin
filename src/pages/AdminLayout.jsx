import React, { useEffect, useRef, useState } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useAdminAlerts } from '../hooks/useAdminAlerts';
import { NotificationContext } from '../context/NotificationContext';
import {
  Bell,
  Home,
  Users,
  LogOut,
  Store,
  FileText,
  Shield,
  PieChart,
  LifeBuoy,
  Settings,
  Link2,
  Image,
  DollarSign,
  Star,
  UserCircle,
  Menu,
  X,
  Tag,
  Gift,
  AlertTriangle,
  Activity,
  Trophy,
  Medal,
  HeartHandshake,
  Banknote,
  ClipboardCheck,
  ShoppingCart,
  Search,
  Megaphone,
  // ⚠️ Entrou JUNTO com o link da Rifa logo abaixo. Ícone usado sem constar
  // neste import passa no build e apaga a tela de todo mundo logado.
  Ticket,
  UserX,
  // Entrou JUNTO com o link de Pedidos (30/12/2026). Mesma regra do aviso
  // acima: o build nao reclama, a tela e que apaga.
  Receipt,
} from 'lucide-react';

// ─── POR QUE O MENU TEM GRUPOS (03/12/2026) ───────────────────────────────
//
// Eram 29 links numa lista plana e sem separação: achar "Dívidas em dinheiro"
// ou "De onde vem o cliente" exigia varrer os 29 com o olho, toda vez. Lista
// plana funciona até uns 7 itens; daí pra cima ela vira um índice sem índice.
//
// Os grupos respondem "o que eu vim fazer aqui": apagar incêndio (Operação),
// trazer gente (Crescimento), cuidar de quem já está (Pessoas e lojas),
// mexer em dinheiro, ou configurar. A ORDEM é a da frequência de uso no dia
// a dia, não alfabética.
//
// ⚠️ Nada foi removido e nada mudou de rota: `to`, `page` e `matchers` estão
// idênticos ao que eram. Grupo é só apresentação — a permissão continua
// saindo de `hasPermission(link.page)`, item por item.
const GRUPOS = [
  'Operação',
  'Crescimento',
  'Pessoas e lojas',
  'Fidelidade',
  'Dinheiro',
  'Sistema',
];

const NAV_LINKS = [
  { to: '/', label: 'Dashboard', icon: Home, page: 'dashboard', grupo: 'Operação' },
  { to: '/pedidos', label: 'Pedidos', icon: Receipt, page: 'pedidos', grupo: 'Operação' },
  { to: '/metricas', label: 'Métricas', icon: Activity, page: 'metricas', grupo: 'Operação' },
  { to: '/prontidao', label: 'Prontidão', icon: ClipboardCheck, page: 'prontidao', grupo: 'Operação' },
  { to: '/ocorrencias', label: 'Ocorrências', icon: AlertTriangle, page: 'ocorrencias', grupo: 'Operação' },
  { to: '/suporte', label: 'Suporte', icon: LifeBuoy, page: 'suporte', grupo: 'Operação' },

  { to: '/carrinhos', label: 'Carrinhos parados', icon: ShoppingCart, page: 'carrinhos', grupo: 'Crescimento' },
  { to: '/nunca-pediu', label: 'Cadastrou e não pediu', icon: UserX, page: 'nunca_pediu', grupo: 'Crescimento' },
  { to: '/prospeccao', label: 'Prospecção', icon: Search, page: 'prospeccao', grupo: 'Crescimento' },
  { to: '/campanhas', label: 'De onde vem o cliente', icon: Megaphone, page: 'campanhas', grupo: 'Crescimento' },
  { to: '/indicacoes', label: 'Indique e ganhe', icon: Users, page: 'indicacoes', grupo: 'Crescimento' },
  { to: '/banners', label: 'Banners', icon: Image, page: 'banners', grupo: 'Crescimento' },
  { to: '/cupons', label: 'Cupons', icon: Tag, page: 'cupons', grupo: 'Crescimento' },
  { to: '/rifa', label: 'Campanha de números', icon: Ticket, page: 'rifa', grupo: 'Crescimento' },
  { to: '/social', label: 'Inksa Social', icon: HeartHandshake, page: 'social', grupo: 'Crescimento' },

  { to: '/usuarios', label: 'Usuários', icon: Users, page: 'usuarios', grupo: 'Pessoas e lojas' },
  { to: '/restaurantes', label: 'Parceiros', icon: Store, page: 'restaurantes', grupo: 'Pessoas e lojas' },
  { to: '/avaliacoes', label: 'Avaliações', icon: Star, page: 'avaliacoes', grupo: 'Pessoas e lojas' },

  { to: '/gamificacao', label: 'Gamificação', icon: Trophy, page: 'gamificacao', grupo: 'Fidelidade' },
  { to: '/recompensas', label: 'Recompensas', icon: Gift, page: 'recompensas', grupo: 'Fidelidade' },
  { to: '/clube', label: 'Clube Inksa', icon: Medal, page: 'clube', grupo: 'Fidelidade' },

  { to: '/financeiro', label: 'Financeiro', icon: DollarSign, page: 'financeiro', grupo: 'Dinheiro' },
  { to: '/financeiro/payouts', label: 'Payouts', icon: null, page: 'payouts', matchers: ['/financeiro/payouts'], grupo: 'Dinheiro' },
  { to: '/financeiro/dividas', label: 'Dívidas em dinheiro', icon: Banknote, page: 'dividas', matchers: ['/financeiro/dividas'], grupo: 'Dinheiro' },
  { to: '/relatorios', label: 'Relatórios', icon: PieChart, page: 'relatorios', grupo: 'Dinheiro' },

  { to: '/logs', label: 'Logs', icon: FileText, page: 'logs', grupo: 'Sistema' },
  { to: '/admins', label: 'Administradores', icon: Shield, page: 'administradores', matchers: ['/admins', '/administradores'], grupo: 'Sistema' },
  { to: '/configuracoes', label: 'Configurações', icon: Settings, page: 'configuracoes', grupo: 'Sistema' },
  { to: '/integracoes', label: 'Integrações', icon: Link2, page: 'integracoes', grupo: 'Sistema' },
  { to: '/perfil', label: 'Meu Perfil', icon: UserCircle, page: null, grupo: 'Sistema' },
];

// Busca sem acento e sem caixa: quem procura "avaliacoes" acha "Avaliações",
// e quem procura "divida" acha "Dívidas em dinheiro". Sem isto o campo só
// serve pra quem digita o acento certo — ou seja, quase nunca.
const semAcento = (s) =>
  (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Um item do menu. Mesmo componente para a lista agrupada e para o resultado
// da busca: se fossem dois, um dia o badge aparecia so num deles.
//
// ⚠️ Fica AQUI FORA, em escopo de modulo, de proposito. Componente declarado
// dentro do AdminLayout e um TIPO NOVO a cada render: o React nao reconhece o
// anterior, desmonta os 29 itens e monta 29 de novo — a cada tecla digitada na
// busca e a cada volta do polling de avisos, de 45 em 45 segundos.
function ItemDoMenu({ link, ativo, badge, onNavigate }) {
  const Icon = link.icon;
  return (
    <Link
      to={link.to}
      onClick={onNavigate}
      aria-current={ativo ? 'page' : undefined}
      className={`group relative flex items-center gap-3 rounded-lg pl-4 pr-3 py-2 min-h-[42px] text-sm transition-colors ${
        ativo
          ? 'bg-orange-500/15 text-white font-semibold'
          : 'text-gray-300 hover:bg-white/5 hover:text-white'
      }`}
    >
      {/* Marcador do item ativo, na cor da marca. Barra na borda esquerda em
          vez de fundo inteiro: marca a posicao sem apagar o icone. */}
      <span
        className={`absolute left-0 top-1/2 -translate-y-1/2 h-6 w-1 rounded-r-full bg-orange-500 transition-opacity ${
          ativo ? 'opacity-100' : 'opacity-0'
        }`}
      />
      {Icon ? (
        <Icon className={`h-[18px] w-[18px] shrink-0 ${ativo ? 'text-orange-400' : 'text-gray-400 group-hover:text-gray-200'}`} />
      ) : (
        <span className="w-[18px] shrink-0 text-center text-[15px] leading-none">💸</span>
      )}
      <span className="truncate">{link.label}</span>
      {badge > 0 && (
        <span className="ml-auto shrink-0 bg-red-500 text-white text-[11px] font-bold rounded-full min-w-[20px] h-5 px-1.5 flex items-center justify-center">
          {badge > 99 ? '99+' : badge}
        </span>
      )}
    </Link>
  );
}

export function AdminLayout() {
  const { logout, user, hasPermission, permissionsLoaded } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [busca, setBusca] = useState('');
  const buscaRef = useRef(null);
  const navRef = useRef(null);

  // Avisos (sino + badges): tickets de suporte abertos, ocorrências pendentes e
  // restaurantes aguardando aprovação. Quando chega algo novo, toca um toast.
  const notifCtx = React.useContext(NotificationContext);
  const alerts = useAdminAlerts({
    onNew: (_delta, a) => {
      const parts = [];
      if (a.tickets_open) parts.push(`${a.tickets_open} de suporte`);
      if (a.incidents_pending) parts.push(`${a.incidents_pending} ocorrência${a.incidents_pending > 1 ? 's' : ''}`);
      if (a.restaurants_pending) parts.push(`${a.restaurants_pending} parceiro${a.restaurants_pending > 1 ? 's' : ''} p/ aprovar`);
      notifCtx?.notify?.(`🔔 Novo aviso — ${parts.join(' · ')}`, 'info', 7000);
    },
  });
  const badgeFor = React.useCallback((to) => {
    if (to === '/suporte') return alerts.tickets_open;
    if (to === '/ocorrencias') return alerts.incidents_pending;
    if (to === '/restaurantes') return alerts.restaurants_pending;
    return 0;
  }, [alerts]);

  const normalizedPath = React.useMemo(() => {
    if (!pathname) return '/';
    const trimmed = pathname.replace(/\/+$/, '');
    return trimmed.length > 0 ? trimmed : '/';
  }, [pathname]);

  const visibleLinks = React.useMemo(
    () => NAV_LINKS.filter((link) => hasPermission(link.page)),
    [hasPermission],
  );

  const resultados = React.useMemo(() => {
    const termo = semAcento(busca.trim());
    if (!termo) return null; // null = sem busca, mostra os grupos
    return visibleLinks.filter((l) => semAcento(l.label).includes(termo));
  }, [busca, visibleLinks]);

  // Atalhos: "/" e Ctrl+K (ou Cmd+K) focam a busca. Não roubam a tecla de quem
  // está digitando num campo — senão o "/" some de toda caixa de texto do
  // painel, que é o jeito clássico de quebrar um formulário sem perceber.
  useEffect(() => {
    const emCampo = (el) =>
      el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
    const onKey = (e) => {
      const atalhoK = (e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K');
      const atalhoBarra = e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey;
      if (!atalhoK && !atalhoBarra) return;
      if (atalhoBarra && emCampo(document.activeElement)) return;
      e.preventDefault();
      setSidebarOpen(true);
      buscaRef.current?.focus();
      buscaRef.current?.select();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!permissionsLoaded) return;
    const activeLink = NAV_LINKS.find((link) => {
      if (!link.page) return false;
      const matchers = link.matchers ?? [link.to];
      return matchers.some((m) => {
        const nm = m.replace(/\/+$/, '') || '/';
        return normalizedPath === nm || normalizedPath.startsWith(`${nm}/`);
      });
    });
    if (activeLink && !hasPermission(activeLink.page)) {
      navigate('/', { replace: true });
    }
  }, [permissionsLoaded, normalizedPath, hasPermission, navigate]);

  // Traz o item ativo pra vista. Com 29 telas em 6 grupos, abrir "Dividas em
  // dinheiro" deixava o menu parado la em cima no Dashboard: nada na tela dizia
  // onde voce esta sem rolar a lista inteira atras da barra laranja.
  useEffect(() => {
    const el = navRef.current?.querySelector('[aria-current="page"]');
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [normalizedPath, visibleLinks]);

  const isLinkActive = (link) => {
    const baseMatchers = link.matchers ?? [link.to];
    return baseMatchers.some((matcher) => {
      if (!matcher) return false;
      const normalizedMatcher = matcher.replace(/\/+$/, '') || '/';
      return (
        normalizedPath === normalizedMatcher ||
        normalizedPath.startsWith(`${normalizedMatcher}/`)
      );
    });
  };

  const fecharMenu = () => {
    setSidebarOpen(false);
    setBusca('');
  };

  // A LATERAL E QUENTE, NAO AZUL.
  //
  // Era `bg-gray-900` = rgb(17,24,39): azul e o canal dominante. Com o painel
  // escuro (stone, rgb(12,10,9)) as duas metades da tela ficavam em
  // temperaturas OPOSTAS, e a lateral ainda era mais clara -- lia como uma
  // placa azul colada numa pagina quente. `stone-900` poe a lateral na mesma
  // familia da marca laranja e no mesmo nivel de superficie dos cartoes.
  //
  // Nas outras 44 telas (fundo claro) nada muda de estrutura: a lateral
  // continua escura, so deixou de puxar pro azul.
  return (
    <div className="flex h-screen bg-gray-100">
      {/* Overlay mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={fecharMenu}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 flex-shrink-0 bg-stone-900 text-white flex flex-col transform transition-transform duration-200 ease-in-out
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
          lg:relative lg:translate-x-0`}
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-white/10 shrink-0">
          <span className="text-lg font-bold tracking-tight">
            <span className="text-orange-500">Inksa</span>{' '}
            <span className="text-gray-300 font-medium">Admin</span>
          </span>
          <button
            onClick={fecharMenu}
            className="lg:hidden p-1 rounded hover:bg-white/10"
            aria-label="Fechar menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Busca do menu. Com 29 telas, digitar três letras é mais rápido que
            rolar a lista — e muito mais rápido que lembrar em qual grupo
            estava. Enter abre o primeiro resultado. */}
        <div className="px-4 pt-4 shrink-0">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
            <input
              ref={buscaRef}
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') { setBusca(''); e.currentTarget.blur(); }
                if (e.key === 'Enter' && resultados?.length) {
                  navigate(resultados[0].to);
                  fecharMenu();
                  e.currentTarget.blur();
                }
              }}
              placeholder="Buscar tela…"
              aria-label="Buscar tela do painel"
              className="w-full rounded-lg bg-white/5 border border-white/10 pl-9 pr-9 py-2 text-sm text-white placeholder-gray-500 outline-none focus:border-orange-500/60 focus:bg-white/10"
            />
            {busca ? (
              <button
                onClick={() => { setBusca(''); buscaRef.current?.focus(); }}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded hover:bg-white/10"
                aria-label="Limpar busca"
              >
                <X className="h-3.5 w-3.5 text-gray-400" />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-white/15 px-1.5 py-0.5 text-[10px] font-sans text-gray-500">
                /
              </kbd>
            )}
          </div>
        </div>

        {/* Painel de AVISOS — só aparece quando há pendências. Cada linha leva
            direto pra tela que resolve. Some durante a busca pra não empurrar
            os resultados pra fora da tela. */}
        {alerts.total > 0 && !resultados && (
          <div className="mx-4 mt-4 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 shrink-0">
            <div className="flex items-center gap-2 text-amber-300 font-semibold text-sm mb-2">
              <Bell className="h-4 w-4" />
              {alerts.total} aviso{alerts.total > 1 ? 's' : ''}
            </div>
            <ul className="space-y-1.5 text-sm">
              {alerts.tickets_open > 0 && (
                <li>
                  <Link
                    to="/suporte"
                    onClick={fecharMenu}
                    className="flex items-center justify-between gap-2 text-gray-300 hover:text-white"
                  >
                    <span className="truncate">
                      Suporte{alerts.tickets_waiting > 0 ? ` · ${alerts.tickets_waiting} aguardando` : ''}
                    </span>
                    <span className="shrink-0 bg-red-500 text-white text-[11px] font-bold rounded-full min-w-[20px] h-5 px-1.5 flex items-center justify-center">
                      {alerts.tickets_open}
                    </span>
                  </Link>
                </li>
              )}
              {alerts.incidents_pending > 0 && (
                <li>
                  <Link
                    to="/ocorrencias"
                    onClick={fecharMenu}
                    className="flex items-center justify-between gap-2 text-gray-300 hover:text-white"
                  >
                    <span className="truncate">Ocorrências pendentes</span>
                    <span className="shrink-0 bg-red-500 text-white text-[11px] font-bold rounded-full min-w-[20px] h-5 px-1.5 flex items-center justify-center">
                      {alerts.incidents_pending}
                    </span>
                  </Link>
                </li>
              )}
              {alerts.restaurants_pending > 0 && (
                <li>
                  <Link
                    to="/restaurantes"
                    onClick={fecharMenu}
                    className="flex items-center justify-between gap-2 text-gray-300 hover:text-white"
                  >
                    <span className="truncate">Parceiros p/ aprovar</span>
                    <span className="shrink-0 bg-red-500 text-white text-[11px] font-bold rounded-full min-w-[20px] h-5 px-1.5 flex items-center justify-center">
                      {alerts.restaurants_pending}
                    </span>
                  </Link>
                </li>
              )}
            </ul>
          </div>
        )}

        <nav ref={navRef} className="flex-1 px-3 py-4 overflow-y-auto">
          {resultados ? (
            resultados.length > 0 ? (
              <div className="space-y-0.5">
                {resultados.map((link) => (
                  <ItemDoMenu
                    key={link.to}
                    link={link}
                    ativo={isLinkActive(link)}
                    badge={badgeFor(link.to)}
                    onNavigate={fecharMenu}
                  />
                ))}
              </div>
            ) : (
              <p className="px-4 py-6 text-sm text-gray-500">
                Nenhuma tela com “{busca}”.
              </p>
            )
          ) : (
            GRUPOS.map((grupo) => {
              const itens = visibleLinks.filter((l) => l.grupo === grupo);
              if (itens.length === 0) return null; // grupo inteiro sem permissão
              return (
                <div key={grupo} className="mb-4 last:mb-0">
                  <p className="px-4 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-gray-500">
                    {grupo}
                  </p>
                  <div className="space-y-0.5">
                    {itens.map((link) => (
                      <ItemDoMenu
                        key={link.to}
                        link={link}
                        ativo={isLinkActive(link)}
                        badge={badgeFor(link.to)}
                        onNavigate={fecharMenu}
                      />
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </nav>

        {user && (
          <div className="px-3 py-3 border-t border-white/10 bg-black/20 shrink-0">
            <Link to="/perfil" onClick={fecharMenu} className="flex items-center gap-3 rounded-lg p-2 hover:bg-white/5 transition">
              <div className="w-8 h-8 rounded-full bg-orange-500 flex items-center justify-center shrink-0">
                <span className="text-white text-xs font-bold">
                  {(user.name || user.full_name || user.email || 'A')
                    .split(' ')
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((w) => w[0].toUpperCase())
                    .join('')}
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-white truncate">
                  {user.name || user.full_name || (user.email || '').split('@')[0] || 'Administrador'}
                </p>
                <p className="text-xs text-gray-400 truncate capitalize">
                  {user.role || user.user_type || 'admin'}
                </p>
              </div>
            </Link>
          </div>
        )}
        <div className="px-3 pb-4 pt-2 shrink-0">
          <button
            onClick={logout}
            className="w-full flex items-center gap-3 rounded-lg px-4 py-2 min-h-[42px] text-sm text-gray-400 hover:bg-red-600 hover:text-white transition-colors"
          >
            <LogOut className="h-[18px] w-[18px]" />Sair
          </button>
        </div>
      </aside>

      {/* Conteúdo principal */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        {/* Topbar mobile com botão hamburguer */}
        <header className="lg:hidden flex items-center h-14 px-4 bg-stone-900 text-white shrink-0">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-2 rounded hover:bg-white/10 min-h-[44px] min-w-[44px] flex items-center justify-center"
            aria-label="Abrir menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="ml-3 text-lg font-bold">
            <span className="text-orange-500">Inksa</span>{' '}
            <span className="text-gray-300 font-medium">Admin</span>
          </span>
          {alerts.total > 0 && (
            <span className="ml-auto shrink-0 bg-red-500 text-white text-[11px] font-bold rounded-full min-w-[20px] h-5 px-1.5 flex items-center justify-center">
              {alerts.total > 99 ? '99+' : alerts.total}
            </span>
          )}
        </header>

        <main className="flex-1 p-4 sm:p-6 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
