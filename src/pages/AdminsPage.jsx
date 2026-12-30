import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  KeyRound,
  Loader2,
  Mail,
  Plus,
  RefreshCcw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import adminsService from '../services/admins';
import { NotificationContext } from '../context/NotificationContext';
import { mensagemDeErro } from '../utils/mensagemDeErro.js';

const ROLE_OPTIONS = [
  { value: 'super_admin', label: 'Super Admin', description: 'Acesso completo a todas as áreas e configurações.' },
  { value: 'admin', label: 'Admin', description: 'Acesso amplo com permissões configuráveis.' },
  { value: 'operator', label: 'Operador', description: 'Acesso operacional limitado às páginas permitidas.' },
  { value: 'viewer', label: 'Visualizador', description: 'Somente leitura nas páginas permitidas.' },
];

// Tem que bater EXATAMENTE com as chaves `page` do NAV_LINKS (AdminLayout.jsx) e
// com a VALID_PAGES do backend (admin_permissions.py). Ordem = igual ao menu.
const PAGE_OPTIONS = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'pedidos', label: 'Pedidos' },
  { key: 'metricas', label: 'Métricas' },
  { key: 'prontidao', label: 'Prontidão' },
  { key: 'carrinhos', label: 'Carrinhos parados' },
  { key: 'usuarios', label: 'Usuários' },
  { key: 'restaurantes', label: 'Parceiros' },
  { key: 'prospeccao', label: 'Prospecção' },
  { key: 'avaliacoes', label: 'Avaliações' },
  { key: 'gamificacao', label: 'Gamificação' },
  { key: 'banners', label: 'Banners' },
  { key: 'cupons', label: 'Cupons' },
  { key: 'recompensas', label: 'Recompensas' },
  { key: 'clube', label: 'Clube Inksa' },
  { key: 'social', label: 'Inksa Social' },
  { key: 'logs', label: 'Logs' },
  { key: 'administradores', label: 'Administradores' },
  { key: 'relatorios', label: 'Relatórios' },
  { key: 'financeiro', label: 'Financeiro' },
  { key: 'payouts', label: 'Payouts' },
  { key: 'dividas', label: 'Dívidas em dinheiro' },
  { key: 'ocorrencias', label: 'Ocorrências' },
  { key: 'suporte', label: 'Suporte' },
  { key: 'configuracoes', label: 'Configurações' },
  { key: 'integracoes', label: 'Integrações' },
];

const STATUS_PRESETS = {
  ativo: {
    label: 'Ativo',
    className: 'bg-green-100 text-green-800',
  },
  pendente: {
    label: 'Convite pendente',
    className: 'bg-amber-100 text-amber-800',
  },
  inativo: {
    label: 'Inativo',
    className: 'bg-gray-100 text-gray-600',
  },
};

const LOCAL_DRAFTS_KEY = 'inksaAdminDraftInvites';

function readDraftInvites() {
  try {
    const stored = localStorage.getItem(LOCAL_DRAFTS_KEY);
    if (!stored) return [];

    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.warn('Não foi possível ler os convites locais:', error);
    return [];
  }
}

function persistDraftInvites(drafts) {
  try {
    if (!drafts || drafts.length === 0) {
      localStorage.removeItem(LOCAL_DRAFTS_KEY);
      return;
    }

    localStorage.setItem(LOCAL_DRAFTS_KEY, JSON.stringify(drafts));
  } catch (error) {
    console.warn('Não foi possível salvar os convites locais:', error);
  }
}

function adaptDraftToAdmin(draft) {
  if (!draft) return null;

  const normalizedEmail = draft.email ? draft.email.toLowerCase() : '';
  const generatedId = draft.id ?? `draft-${normalizedEmail || Date.now()}`;

  return {
    id: generatedId,
    name: draft.name || 'Convite sem nome',
    email: draft.email || '',
    role: draft.role || 'admin',
    status: 'pendente',
    lastLogin: null,
    isOffline: true,
    savedAt: draft.savedAt ?? new Date().toISOString(),
  };
}

function pickFirstNonEmpty(...candidates) {
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return candidate;
    }
  }

  return '';
}

function normalizeAdmin(raw) {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const id = raw.id ?? raw.uuid ?? raw._id ?? raw.email ?? raw.user_id ?? null;
  const name =
    pickFirstNonEmpty(
      raw.name,
      raw.full_name,
      raw.display_name,
      raw.first_name && raw.last_name ? `${raw.first_name} ${raw.last_name}` : raw.first_name,
      'Administrador sem nome',
    ) || 'Administrador sem nome';

  const roleValue = (raw.role ?? raw.permission ?? raw.access_level ?? 'admin').toString();
  const normalizedRole = ROLE_OPTIONS.find(({ value }) => value === roleValue)
    ? roleValue
    : 'admin';

  const statusCandidate = (raw.status ?? raw.state ?? raw.invite_status ?? (raw.is_active ? 'active' : 'pending')).toString().toLowerCase();

  let normalizedStatus = 'pendente';
  if (['active', 'ativo', 'enabled', 'true'].includes(statusCandidate)) {
    normalizedStatus = 'ativo';
  } else if (
    ['pending', 'convite_pendente', 'invited', 'awaiting', 'false'].includes(statusCandidate)
  ) {
    normalizedStatus = 'pendente';
  } else if (['inactive', 'inativo', 'disabled', 'revoked', 'blocked'].includes(statusCandidate)) {
    normalizedStatus = 'inativo';
  }

  const email = raw.email ?? raw.login ?? '';

  const lastLogin =
    raw.last_login_at ??
    raw.last_login ??
    raw.last_access ??
    raw.updated_at ??
    raw.created_at ??
    null;

  return {
    id,
    name,
    email,
    role: normalizedRole,
    status: normalizedStatus,
    lastLogin,
    isOffline: Boolean(raw.isOffline),
    savedAt: raw.savedAt ?? raw.saved_at ?? null,
    raw,
  };
}

export function AdminsPage() {
  const { notify } = useContext(NotificationContext);
  const [admins, setAdmins] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formValues, setFormValues] = useState({
    name: '',
    email: '',
    role: 'admin',
  });
  const [formPages, setFormPages] = useState([]);
  const [formError, setFormError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [actionLoading, setActionLoading] = useState(null);
  const [permModal, setPermModal] = useState(null);

  const getNormalizedDrafts = useCallback(() => {
    const drafts = readDraftInvites();

    return drafts
      .map(adaptDraftToAdmin)
      .filter(Boolean)
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, []);

  const removeDraftByEmail = useCallback(
    (email) => {
      const drafts = readDraftInvites();
      const sanitizedEmail = email ? email.toLowerCase() : '';

      const filteredDrafts = drafts.filter((draft) => {
        const draftEmail = draft.email ? draft.email.toLowerCase() : '';
        return draftEmail !== sanitizedEmail;
      });

      persistDraftInvites(filteredDrafts);
      return filteredDrafts;
    },
    []
  );

  const upsertDraftInvite = useCallback((draft) => {
    const drafts = readDraftInvites();
    const sanitizedEmail = draft.email ? draft.email.toLowerCase() : '';

    const filteredDrafts = drafts.filter((item) => {
      const itemEmail = item.email ? item.email.toLowerCase() : '';
      return itemEmail !== sanitizedEmail;
    });

    const updatedDrafts = [draft, ...filteredDrafts];
    persistDraftInvites(updatedDrafts);
    return updatedDrafts;
  }, []);

  const handleDeactivate = async (admin) => {
    if (admin.isOffline) return;
    setActionLoading(admin.id);
    try {
      await adminsService.updateAdmin(admin.id, { status: 'inativo' });
      setAdmins((prev) =>
        prev.map((a) => (a.id === admin.id ? { ...a, status: 'inativo' } : a))
      );
      const msg = `${admin.name} foi desativado com sucesso.`;
      setFeedback(msg);
      notify(msg, 'success');
    } catch (err) {
      const msg = `Falha ao desativar: ${err.message}`;
      setFeedback(msg);
      notify(msg, 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const handleReactivate = async (admin) => {
    if (admin.isOffline) return;
    setActionLoading(admin.id);
    try {
      await adminsService.updateAdmin(admin.id, { status: 'ativo' });
      setAdmins((prev) =>
        prev.map((a) => (a.id === admin.id ? { ...a, status: 'ativo' } : a))
      );
      const msg = `${admin.name} foi reativado com sucesso.`;
      setFeedback(msg);
      notify(msg, 'success');
    } catch (err) {
      const msg = `Falha ao reativar: ${err.message}`;
      setFeedback(msg);
      notify(msg, 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (admin) => {
    if (admin.isOffline) {
      removeDraftByEmail(admin.email);
      setAdmins((prev) => prev.filter((a) => a.id !== admin.id));
      setConfirmDeleteId(null);
      return;
    }
    setActionLoading(admin.id);
    try {
      await adminsService.deleteAdmin(admin.id);
      setAdmins((prev) => prev.filter((a) => a.id !== admin.id));
      const msg = `${admin.name} foi removido.`;
      setFeedback(msg);
      notify(msg, 'success');
    } catch (err) {
      const msg = `Falha ao remover: ${err.message}`;
      setFeedback(msg);
      notify(msg, 'error');
    } finally {
      setActionLoading(null);
      setConfirmDeleteId(null);
    }
  };

  const fetchAdmins = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const response = await adminsService.listAdmins();
      const items = Array.isArray(response)
        ? response
        : Array.isArray(response?.items)
        ? response.items
        : Array.isArray(response?.results)
        ? response.results
        : Array.isArray(response?.data)
        ? response.data
        : Array.isArray(response?.admins)
        ? response.admins
        : [];

      const normalized = items
        .map(normalizeAdmin)
        .filter(Boolean)
        .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

      const storedDrafts = readDraftInvites();
      const draftsToKeep = storedDrafts.filter((draft) => {
        const draftEmail = draft.email ? draft.email.toLowerCase() : '';

        return !normalized.some((admin) => {
          const adminEmail = admin.email ? admin.email.toLowerCase() : '';
          return adminEmail && adminEmail === draftEmail;
        });
      });

      if (draftsToKeep.length !== storedDrafts.length) {
        persistDraftInvites(draftsToKeep);
      }

      const normalizedDrafts = draftsToKeep
        .map(adaptDraftToAdmin)
        .filter(Boolean)
        .sort((a, b) => (b.savedAt || '').localeCompare(a.savedAt || ''));

      const merged = [
        ...normalizedDrafts,
        ...normalized.filter((admin) => {
          const adminEmail = admin.email ? admin.email.toLowerCase() : '';
          return !normalizedDrafts.some((draft) => {
            const draftEmail = draft.email ? draft.email.toLowerCase() : '';
            return draftEmail && draftEmail === adminEmail;
          });
        }),
      ];

      setAdmins(merged);
    } catch (err) {
      setError(mensagemDeErro(err, 'Não foi possível carregar os administradores.'));
      const draftFallback = getNormalizedDrafts();

      setAdmins((prev) => {
        if (prev.length > 0) return prev;
        return draftFallback;
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAdmins();
  }, []);

  const handleFormChange = (event) => {
    const { name, value } = event.target;
    setFormValues((prev) => ({ ...prev, [name]: value }));
  };

  const validateForm = () => {
    if (!formValues.name.trim()) {
      setFormError('Informe o nome completo do administrador.');
      return false;
    }

    if (!formValues.email.trim()) {
      setFormError('Informe um email corporativo válido.');
      return false;
    }

    const emailRegex = /.+@.+\..+/;
    if (!emailRegex.test(formValues.email.trim())) {
      setFormError('O email informado não é válido.');
      return false;
    }

    setFormError('');
    return true;
  };

  const handleInviteAdmin = async (event) => {
    event.preventDefault();
    setFeedback('');

    if (!validateForm()) {
      return;
    }

    const payload = {
      name: formValues.name.trim(),
      email: formValues.email.trim().toLowerCase(),
      role: formValues.role,
    };

    setIsSubmitting(true);
    try {
      const created = await adminsService.createAdmin(payload);

      const normalized = normalizeAdmin(created?.admin ?? created);
      if (normalized) {
        removeDraftByEmail(normalized.email);
        setAdmins((prev) => [
          normalized,
          ...prev.filter((admin) => admin.id !== normalized.id),
        ]);
        if (normalized.id) {
          adminsService
            .updatePermissions(normalized.id, { role: payload.role, pages: formPages })
            .catch(() => {});
        }
      }

      const successMsg = 'Convite enviado com sucesso! O administrador receberá um email com as instruções.';
      setFeedback(successMsg);
      notify(successMsg, 'success');
      setFormValues({ name: '', email: '', role: 'admin' });
      setFormPages([]);
    } catch (err) {
      console.error('Falha ao criar administrador', err);
      const offlineDraft = {
        id: `draft-${Date.now()}`,
        name: payload.name,
        email: payload.email,
        role: payload.role,
        savedAt: new Date().toISOString(),
      };

      upsertDraftInvite(offlineDraft);

      const adaptedDraft = adaptDraftToAdmin(offlineDraft);

      setAdmins((prev) => [
        adaptedDraft,
        ...prev.filter((admin) => {
          const adminEmail = admin.email ? admin.email.toLowerCase() : '';
          const draftEmail = adaptedDraft.email ? adaptedDraft.email.toLowerCase() : '';
          return adminEmail !== draftEmail;
        }),
      ]);
      setFormPages([]);

      setFeedback(
        'Falha ao conectar com o servidor. O convite foi salvo localmente e pode ser reenviado quando a conexão for restabelecida.'
      );
      setFormError(err.message || 'Não foi possível enviar o convite agora.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openPermModal = async (admin) => {
    if (admin.isOffline) return;
    setPermModal({ admin, role: admin.role || 'admin', pages: [], loading: true, saving: false });
    try {
      const result = await adminsService.getPermissions(admin.id);
      const data = result?.data ?? result ?? {};
      setPermModal((prev) => prev && {
        ...prev,
        role: data.role || admin.role || 'admin',
        pages: Array.isArray(data.pages) ? data.pages : [],
        loading: false,
      });
    } catch {
      setPermModal((prev) => prev && { ...prev, loading: false });
    }
  };

  const savePermissions = async () => {
    if (!permModal) return;
    setPermModal((prev) => prev && { ...prev, saving: true });
    try {
      await adminsService.updatePermissions(permModal.admin.id, {
        role: permModal.role,
        pages: permModal.pages,
      });
      const msg = `Permissões de ${permModal.admin.name} atualizadas com sucesso.`;
      setPermModal(null);
      setFeedback(msg);
      notify(msg, 'success');
    } catch (err) {
      setPermModal((prev) => prev && { ...prev, saving: false });
      const msg = `Falha ao salvar permissões: ${err.message}`;
      setFeedback(msg);
      notify(msg, 'error');
    }
  };

  const filteredAdmins = useMemo(() => {
    if (!searchTerm.trim()) return admins;
    const lowered = searchTerm.trim().toLowerCase();
    return admins.filter((admin) => {
      return (
        admin.name?.toLowerCase().includes(lowered) ||
        admin.email?.toLowerCase().includes(lowered) ||
        admin.role?.toLowerCase().includes(lowered)
      );
    });
  }, [admins, searchTerm]);

  const metrics = useMemo(() => {
    const total = admins.length;
    const ativos = admins.filter((admin) => admin.status === 'ativo').length;
    const pendentes = admins.filter((admin) => admin.status === 'pendente').length;

    return [
      {
        label: 'Total de administradores',
        value: total,
        icon: ShieldCheck,
        description: 'Inclui todas as contas com acesso ao painel.',
      },
      {
        label: 'Contas ativas',
        value: ativos,
        icon: UserPlus,
        description: 'Administradores com acesso liberado atualmente.',
      },
      {
        label: 'Convites pendentes',
        value: pendentes,
        icon: Mail,
        description: 'Convites enviados aguardando aceite.',
      },
    ];
  }, [admins]);

  const offlineDrafts = useMemo(
    () => admins.filter((admin) => admin.isOffline),
    [admins]
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-3xl font-semibold text-gray-900">Administradores</h1>
          <p className="text-gray-500 mt-1">
            Convide novos membros da equipe e acompanhe os acessos ao painel administrativo.
          </p>
        </div>
        <button
          type="button"
          onClick={fetchAdmins}
          className="inline-flex items-center gap-2 rounded-md border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          <RefreshCcw className="h-4 w-4" /> Atualizar lista
        </button>
      </div>

      {offlineDrafts.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          {offlineDrafts.length === 1 ? (
            <p>
              Há 1 convite salvo localmente aguardando sincronização. Verifique sua conexão e clique em "Atualizar lista"
              para tentar reenviar.
            </p>
          ) : (
            <p>
              Há {offlineDrafts.length} convites salvos localmente aguardando sincronização. Verifique sua conexão e clique em
              "Atualizar lista" para tentar reenviar.
            </p>
          )}
        </div>
      )}

      <section className="grid gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-3">
        {metrics.map(({ label, value, icon: Icon, description }) => (
          <div key={label} className="rounded-xl bg-white p-6 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm uppercase tracking-wide text-gray-500">{label}</p>
                <p className="mt-2 text-3xl font-semibold text-gray-900">{value}</p>
              </div>
              <div className="rounded-full bg-gray-100 p-3 text-gray-600">
                <Icon className="h-6 w-6" />
              </div>
            </div>
            <p className="mt-4 text-sm text-gray-500">{description}</p>
          </div>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-xl bg-white shadow-sm border border-gray-100">
          <div className="flex flex-col gap-4 border-b border-gray-100 p-6 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-gray-900">Lista de administradores</h2>
              <p className="text-sm text-gray-500">
                Pesquise pelo nome, email ou função para localizar um acesso específico.
              </p>
            </div>
            <input
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Buscar administrador..."
              className="w-full md:w-64 rounded-md border border-gray-200 px-4 py-2 text-sm focus:border-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-200"
            />
          </div>

          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="flex h-56 items-center justify-center text-gray-500">
                <Loader2 className="h-6 w-6 animate-spin" />
                <span className="ml-2 text-sm">Carregando administradores...</span>
              </div>
            ) : error ? (
              <div className="p-6 text-sm text-red-600">{error}</div>
            ) : filteredAdmins.length === 0 ? (
              <div className="p-6 text-sm text-gray-500">Nenhum administrador encontrado.</div>
            ) : (
              <table className="min-w-full divide-y divide-gray-100 text-sm">
                <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                  <tr>
                    <th scope="col" className="px-6 py-3">Nome</th>
                    <th scope="col" className="px-6 py-3">Email</th>
                    <th scope="col" className="px-6 py-3">Função</th>
                    <th scope="col" className="px-6 py-3">Último acesso</th>
                    <th scope="col" className="px-6 py-3 text-right">Status</th>
                    <th scope="col" className="px-6 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {filteredAdmins.map((admin) => {
                    const preset = STATUS_PRESETS[admin.status] ?? STATUS_PRESETS.pendente;
                    const isWorking = actionLoading === admin.id;
                    const isConfirmingDelete = confirmDeleteId === admin.id;

                    return (
                      <tr key={admin.id ?? admin.email} className="hover:bg-gray-50/80">
                        <td className="px-6 py-4">
                          <div className="font-medium text-gray-900">{admin.name || '—'}</div>
                          <div className="text-xs text-gray-500">ID: {admin.id || 'indefinido'}</div>
                          {admin.isOffline && (
                            <div className="mt-1 text-xs font-medium text-amber-600">
                              Rascunho local • {admin.savedAt ? new Date(admin.savedAt).toLocaleString('pt-BR') : 'aguardando sincronização'}
                            </div>
                          )}
                        </td>
                        <td className="px-6 py-4 text-gray-600">{admin.email || '—'}</td>
                        <td className="px-6 py-4">
                          <span className="inline-flex rounded-full bg-gray-100 px-3 py-1 text-xs font-medium capitalize text-gray-700">
                            {ROLE_OPTIONS.find((option) => option.value === admin.role)?.label ?? admin.role}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-gray-500">
                          {admin.lastLogin
                            ? new Date(admin.lastLogin).toLocaleString('pt-BR')
                            : 'Nunca acessou'}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${preset.className}`}>
                            {preset.label}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          {isWorking ? (
                            <Loader2 className="h-4 w-4 animate-spin text-gray-400 ml-auto" />
                          ) : isConfirmingDelete ? (
                            <div className="flex items-center justify-end gap-2">
                              <span className="text-xs text-gray-500">Confirmar exclusão?</span>
                              <button
                                type="button"
                                onClick={() => handleDelete(admin)}
                                className="rounded px-2 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700"
                              >
                                Excluir
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded px-2 py-1 text-xs font-semibold text-gray-600 border border-gray-200 hover:bg-gray-50"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-end gap-1.5">
                              {!admin.isOffline && (
                                <button
                                  type="button"
                                  onClick={() => openPermModal(admin)}
                                  title="Permissões"
                                  className="inline-flex items-center gap-1 rounded border border-indigo-200 px-2 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-50 min-h-[44px]"
                                >
                                  <KeyRound className="h-3.5 w-3.5" /> Permissões
                                </button>
                              )}
                              {admin.status === 'ativo' ? (
                                <button
                                  type="button"
                                  onClick={() => handleDeactivate(admin)}
                                  title="Desativar"
                                  className="inline-flex items-center gap-1 rounded border border-amber-200 px-2 py-1 text-xs font-medium text-amber-700 hover:bg-amber-50 min-h-[44px]"
                                >
                                  <Ban className="h-3.5 w-3.5" /> Desativar
                                </button>
                              ) : admin.status === 'inativo' ? (
                                <button
                                  type="button"
                                  onClick={() => handleReactivate(admin)}
                                  title="Reativar"
                                  className="inline-flex items-center gap-1 rounded border border-green-200 px-2 py-1 text-xs font-medium text-green-700 hover:bg-green-50 min-h-[44px]"
                                >
                                  <RotateCcw className="h-3.5 w-3.5" /> Reativar
                                </button>
                              ) : null}
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(admin.id)}
                                title="Excluir"
                                className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 min-h-[44px]"
                              >
                                <Trash2 className="h-3.5 w-3.5" /> Excluir
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <form onSubmit={handleInviteAdmin} className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-600">
                <Plus className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Adicionar administrador</h2>
                <p className="text-sm text-gray-500">
                  Envie um convite com permissões personalizadas e acompanhe o aceite pelo status.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-gray-700">
                  Nome completo
                </label>
                <input
                  id="name"
                  name="name"
                  value={formValues.name}
                  onChange={handleFormChange}
                  placeholder="Ex.: Ana Souza"
                  className="mt-1 w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-200"
                />
              </div>

              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-700">
                  Email corporativo
                </label>
                <input
                  id="email"
                  name="email"
                  type="email" autoCapitalize="none" autoCorrect="off" spellCheck={false}
                  value={formValues.email}
                  onChange={handleFormChange}
                  placeholder="ana.souza@inksa.com"
                  className="mt-1 w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-200"
                />
              </div>

              <div>
                <label htmlFor="role" className="block text-sm font-medium text-gray-700">
                  Função
                </label>
                <select
                  id="role"
                  name="role"
                  value={formValues.role}
                  onChange={handleFormChange}
                  className="mt-1 w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-200"
                >
                  {ROLE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <p className="mt-2 text-xs text-gray-500">
                  {ROLE_OPTIONS.find((option) => option.value === formValues.role)?.description}
                </p>
              </div>

              {formValues.role !== 'super_admin' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Páginas com acesso
                  </label>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                    {PAGE_OPTIONS.map((page) => (
                      <label key={page.key} className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formPages.includes(page.key)}
                          onChange={(e) =>
                            setFormPages((prev) =>
                              e.target.checked ? [...prev, page.key] : prev.filter((p) => p !== page.key)
                            )
                          }
                          className="h-3.5 w-3.5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        {page.label}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {formError && <div className="rounded-md bg-red-50 p-3 text-sm text-red-600">{formError}</div>}
              {feedback && !formError && (
                <div className="rounded-md bg-green-50 p-3 text-sm text-green-700">{feedback}</div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:bg-gray-400"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Enviando convite...
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" /> Enviar convite
                  </>
                )}
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-600">Boas práticas</h3>
            <ul className="mt-4 space-y-3 text-sm text-gray-500">
              <li>
                Utilize emails corporativos para manter o controle sobre quem acessa o painel.
              </li>
              <li>
                Revise periodicamente os acessos e remova contas inativas ou sem necessidade.
              </li>
              <li>
                Atribua a função adequada para limitar permissões e proteger dados sensíveis.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Permissions Modal */}
      {permModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
          onClick={() => setPermModal(null)}
        >
          <div
            className="bg-white rounded-xl shadow-xl w-full max-w-md p-4 sm:p-6 relative mx-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPermModal(null)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
            >
              <X className="h-5 w-5" />
            </button>
            <h2 className="text-lg font-semibold text-gray-900 mb-1">Permissões</h2>
            <p className="text-sm text-gray-500 mb-4 truncate">{permModal.admin.name}</p>

            {permModal.loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Função</label>
                  <select
                    value={permModal.role}
                    onChange={(e) => setPermModal((prev) => prev && { ...prev, role: e.target.value })}
                    className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-200"
                  >
                    {ROLE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>

                {permModal.role !== 'super_admin' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Páginas com acesso</label>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 max-h-48 overflow-y-auto">
                      {PAGE_OPTIONS.map((page) => (
                        <label key={page.key} className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={permModal.pages.includes(page.key)}
                            onChange={(e) =>
                              setPermModal((prev) =>
                                prev && {
                                  ...prev,
                                  pages: e.target.checked
                                    ? [...prev.pages, page.key]
                                    : prev.pages.filter((p) => p !== page.key),
                                }
                              )
                            }
                            className="h-3.5 w-3.5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                          />
                          {page.label}
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setPermModal(null)}
                    className="rounded-md border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={savePermissions}
                    disabled={permModal.saving}
                    className="inline-flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {permModal.saving && <Loader2 className="h-4 w-4 animate-spin" />}
                    Salvar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminsPage;
