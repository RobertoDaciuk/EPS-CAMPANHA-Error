'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { Plus, Filter, Loader2, Users, AlertCircle } from 'lucide-react';
import api from '@/lib/axios';
import toast from 'react-hot-toast';

// Componentes filhos (assumindo que serão corrigidos ou já estão corretos)
import UsuarioTable from '@/components/admin/usuarios/UsuarioTable';
import CriarEditarUsuarioModal from '@/components/admin/usuarios/CriarEditarUsuarioModal';
import ResetSenhaModal from '@/components/admin/usuarios/ResetSenhaModal';

// --- Tipagem ---
interface Usuario {
  id: string;
  nome: string;
  email: string;
  cpf?: string | null;
  whatsapp?: string | null;
  papel: 'ADMIN' | 'GERENTE' | 'VENDEDOR';
  status: 'PENDENTE' | 'ATIVO' | 'BLOQUEADO';
  opticaId?: string | null;
  optica?: { id: string; nome: string; } | null;
  gerenteId?: string | null;
  gerente?: { id: string; nome: string; } | null;
}

interface Optica {
  id: string;
  nome: string;
}

// --- Componente de Card de Estatística (Padronizado) ---
const KpiCard = ({ title, value, colorClass }) => (
  <div className="bg-card p-4 rounded-2xl border border-border shadow-sm">
    <p className={`text-sm font-medium ${colorClass || 'text-muted-foreground'}`}>{title}</p>
    <p className="text-2xl font-bold text-foreground mt-1">{value}</p>
  </div>
);

// --- Página Principal ---
export default function PaginaAdminUsuarios() {
  const router = useRouter();
  const { usuario, isLoading: isAuthLoading } = useAuth();

  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [modalCriarEditarOpen, setModalCriarEditarOpen] = useState(false);
  const [modalResetSenhaOpen, setModalResetSenhaOpen] = useState(false);
  const [usuarioSelecionado, setUsuarioSelecionado] = useState<Usuario | null>(null);
  const [filtroNomeOuEmail, setFiltroNomeOuEmail] = useState('');
  const [filtroPapel, setFiltroPapel] = useState<string>('');
  const [filtroStatus, setFiltroStatus] = useState<string>('');
  const [filtroOpticaId, setFiltroOpticaId] = useState<string>('');
  const [showFilters, setShowFilters] = useState(false);
  const [listaOticasFiltro, setListaOticasFiltro] = useState<Optica[]>([]);

  // Proteção de Rota
  useEffect(() => {
    if (!isAuthLoading && (!usuario || usuario.papel !== 'ADMIN')) {
      router.push('/');
      toast.error('Acesso negado: Apenas administradores');
    }
  }, [isAuthLoading, usuario, router]);

  // Fetch de dados
  const fetchOticas = async () => {
    try {
      const response = await api.get('/oticas');
      setListaOticasFiltro(response.data);
    } catch (error) {
      console.error('Erro ao buscar óticas:', error);
    }
  };

  const fetchUsuarios = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (filtroNomeOuEmail) params.append('nomeOuEmail', filtroNomeOuEmail);
      if (filtroPapel) params.append('papel', filtroPapel);
      if (filtroStatus) params.append('status', filtroStatus);
      if (filtroOpticaId) params.append('opticaId', filtroOpticaId);
      const response = await api.get(`/usuarios?${params.toString()}`);
      setUsuarios(response.data);
    } catch (error) {
      toast.error('Erro ao carregar lista de usuários');
    } finally {
      setIsLoading(false);
    }
  }, [filtroNomeOuEmail, filtroPapel, filtroStatus, filtroOpticaId]);

  useEffect(() => {
    if (usuario?.papel === 'ADMIN') {
      fetchOticas();
      fetchUsuarios();
    }
  }, [usuario, fetchUsuarios]);

  // Handlers de modais
  const handleAbrirModalCriar = () => {
    setUsuarioSelecionado(null);
    setModalCriarEditarOpen(true);
  };
  const handleAbrirModalEditar = (user: Usuario) => {
    setUsuarioSelecionado(user);
    setModalCriarEditarOpen(true);
  };
  const handleAbrirModalReset = (user: Usuario) => {
    setUsuarioSelecionado(user);
    setModalResetSenhaOpen(true);
  };
  const handleFecharModais = () => {
    setModalCriarEditarOpen(false);
    setModalResetSenhaOpen(false);
    setUsuarioSelecionado(null);
  };
  const handleSucessoModal = () => {
    handleFecharModais();
    fetchUsuarios();
  };

  // Renderização condicional
  if (isAuthLoading || !usuario || usuario.papel !== 'ADMIN') {
    return <div className="p-8"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    // REMOVIDO: Contêiner de tela cheia. A página agora renderiza dentro do layout do dashboard.
    <div className="p-4 sm:p-6 lg:p-8">
      {/* Cabeçalho Padronizado */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Gerenciamento de Usuários</h1>
          <p className="mt-2 text-lg text-muted-foreground">Adicione, edite e gerencie os usuários da plataforma.</p>
        </div>
        <button onClick={handleAbrirModalCriar} className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold shadow-md hover:bg-primary/90 transition-colors">
          <Plus className="h-5 w-5" />
          <span>Adicionar Usuário</span>
        </button>
      </header>

      {/* KPIs Padronizados */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        <KpiCard title="Total" value={usuarios.length} />
        <KpiCard title="Ativos" value={usuarios.filter((u) => u.status === 'ATIVO').length} colorClass="text-green-500" />
        <KpiCard title="Pendentes" value={usuarios.filter((u) => u.status === 'PENDENTE').length} colorClass="text-yellow-500" />
        <KpiCard title="Bloqueados" value={usuarios.filter((u) => u.status === 'BLOQUEADO').length} colorClass="text-red-500" />
      </div>

      {/* Filtros Padronizados */}
      <div className="bg-card rounded-2xl border border-border shadow-sm mb-6">
        <button onClick={() => setShowFilters(!showFilters)} className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-accent/50 transition-colors">
          <div className="flex items-center gap-3"><Filter className="h-5 w-5 text-muted-foreground" /><span className="font-semibold text-foreground">Filtros</span></div>
          <svg className={`h-5 w-5 text-muted-foreground transition-transform ${showFilters ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
        </button>
        {showFilters && (
          <div className="px-6 pb-6 border-t border-border">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
              <div><label className="block text-sm font-medium text-muted-foreground mb-1">Nome ou Email</label><input type="text" value={filtroNomeOuEmail} onChange={(e) => setFiltroNomeOuEmail(e.target.value)} placeholder="Buscar..." className="w-full px-4 py-2 rounded-lg bg-background border border-border focus:outline-none focus:ring-2 focus:ring-primary"/></div>
              <div><label className="block text-sm font-medium text-muted-foreground mb-1">Papel</label><select value={filtroPapel} onChange={(e) => setFiltroPapel(e.target.value)} className="w-full px-4 py-2 rounded-lg bg-background border border-border focus:outline-none focus:ring-2 focus:ring-primary"><option value="">Todos</option><option value="ADMIN">Admin</option><option value="GERENTE">Gerente</option><option value="VENDEDOR">Vendedor</option></select></div>
              <div><label className="block text-sm font-medium text-muted-foreground mb-1">Status</label><select value={filtroStatus} onChange={(e) => setFiltroStatus(e.target.value)} className="w-full px-4 py-2 rounded-lg bg-background border border-border focus:outline-none focus:ring-2 focus:ring-primary"><option value="">Todos</option><option value="PENDENTE">Pendente</option><option value="ATIVO">Ativo</option><option value="BLOQUEADO">Bloqueado</option></select></div>
              <div><label className="block text-sm font-medium text-muted-foreground mb-1">Ótica</label><select value={filtroOpticaId} onChange={(e) => setFiltroOpticaId(e.target.value)} className="w-full px-4 py-2 rounded-lg bg-background border border-border focus:outline-none focus:ring-2 focus:ring-primary"><option value="">Todas</option>{listaOticasFiltro.map((otica) => (<option key={otica.id} value={otica.id}>{otica.nome}</option>))}</select></div>
            </div>
          </div>
        )}
      </div>

      {/* Tabela de Usuários */}
      <div className="bg-card rounded-2xl border border-border shadow-sm p-4">
        {isLoading ? (
          <div className="flex items-center justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
        ) : usuarios.length === 0 ? (
          <div className="p-12 text-center"><AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" /><h3 className="text-lg font-semibold text-foreground mb-2">Nenhum usuário encontrado</h3><p className="text-muted-foreground mb-6">Tente ajustar os filtros ou adicione o primeiro usuário.</p></div>
        ) : (
          <UsuarioTable usuarios={usuarios} onEdit={handleAbrirModalEditar} onResetSenha={handleAbrirModalReset} onRefetch={fetchUsuarios} />
        )}
      </div>

      {/* Modais */}
      <CriarEditarUsuarioModal isOpen={modalCriarEditarOpen} onClose={handleFecharModais} onSuccess={handleSucessoModal} userToEdit={usuarioSelecionado} />
      <ResetSenhaModal isOpen={modalResetSenhaOpen} onClose={handleFecharModais} usuario={usuarioSelecionado} />
    </div>
  );
}