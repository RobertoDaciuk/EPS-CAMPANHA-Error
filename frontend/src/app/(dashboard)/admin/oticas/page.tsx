'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { Plus, Filter, Loader2, Building2, AlertCircle } from 'lucide-react';
import api from '@/lib/axios';
import toast from 'react-hot-toast';

// Componentes filhos
import OticaListItem from '@/components/admin/oticas/OticaListItem';
import CriarEditarOticaModal from '@/components/admin/oticas/CriarEditarOticaModal';

// --- Tipagem ---
interface Optica {
  id: string;
  nome: string;
  cnpj: string;
  endereco?: string | null;
  cidade?: string | null;
  estado?: string | null;
  telefone?: string | null;
  email?: string | null;
  ativa: boolean;
  ehMatriz: boolean;
  matrizId?: string | null;
  matriz?: { id: string; nome: string; } | null;
}

// --- Componente de Card de Estatística (Padronizado) ---
const KpiCard = ({ title, value, colorClass }) => (
  <div className="bg-card p-4 rounded-2xl border border-border shadow-sm">
    <p className={`text-sm font-medium ${colorClass || 'text-muted-foreground'}`}>{title}</p>
    <p className="text-2xl font-bold text-foreground mt-1">{value}</p>
  </div>
);

// --- Página Principal ---
export default function PaginaAdminOticas() {
  const router = useRouter();
  const { usuario, isLoading: isAuthLoading } = useAuth();

  const [oticas, setOticas] = useState<Optica[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [oticaSelecionada, setOticaSelecionada] = useState<Optica | null>(null);
  const [filtroNome, setFiltroNome] = useState('');
  const [filtroCnpj, setFiltroCnpj] = useState('');
  const [filtroStatus, setFiltroStatus] = useState<'todos' | 'ativa' | 'inativa'>('todos');
  const [filtroTipo, setFiltroTipo] = useState<'todos' | 'matriz' | 'filial'>('todos');
  const [showFilters, setShowFilters] = useState(false);

  // Proteção de Rota
  useEffect(() => {
    if (!isAuthLoading && (!usuario || usuario.papel !== 'ADMIN')) {
      router.push('/');
      toast.error('Acesso negado: Apenas administradores');
    }
  }, [isAuthLoading, usuario, router]);

  // Fetch de dados
  const fetchOticas = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await api.get('/oticas');
      setOticas(response.data);
    } catch (error) {
      toast.error('Erro ao carregar lista de óticas');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (usuario?.papel === 'ADMIN') {
      fetchOticas();
    }
  }, [usuario, fetchOticas]);

  // Handlers de modais
  const handleAbrirModalCriar = () => {
    setOticaSelecionada(null);
    setModalOpen(true);
  };
  const handleAbrirModalEditar = (otica: Optica) => {
    setOticaSelecionada(otica);
    setModalOpen(true);
  };
  const handleFecharModal = () => {
    setModalOpen(false);
    setOticaSelecionada(null);
  };
  const handleSucessoModal = () => {
    handleFecharModal();
    fetchOticas();
  };

  // Filtros client-side
  const oticasFiltradas = useMemo(() => {
    return oticas.filter((otica) => {
      if (filtroNome && !otica.nome.toLowerCase().includes(filtroNome.toLowerCase())) return false;
      if (filtroCnpj && !otica.cnpj.includes(filtroCnpj.replace(/\D/g, ''))) return false;
      if (filtroStatus === 'ativa' && !otica.ativa) return false;
      if (filtroStatus === 'inativa' && otica.ativa) return false;
      if (filtroTipo === 'matriz' && !otica.ehMatriz) return false;
      if (filtroTipo === 'filial' && otica.ehMatriz) return false;
      return true;
    });
  }, [oticas, filtroNome, filtroCnpj, filtroStatus, filtroTipo]);

  // Renderização condicional
  if (isAuthLoading || !usuario || usuario.papel !== 'ADMIN') {
    return <div className="p-8"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <>
      <div className="p-4 sm:p-6 lg:p-8">
        {/* Cabeçalho Padronizado */}
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Gerenciamento de Óticas</h1>
            <p className="mt-2 text-lg text-muted-foreground">Gerencie as óticas parceiras da plataforma.</p>
          </div>
          <button onClick={handleAbrirModalCriar} className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold shadow-md hover:bg-primary/90 transition-colors">
            <Plus className="h-5 w-5" />
            <span>Adicionar Ótica</span>
          </button>
        </header>

        {/* KPIs Padronizados */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
            <KpiCard title="Total" value={oticas.length} />
            <KpiCard title="Ativas" value={oticas.filter((o) => o.ativa).length} colorClass="text-green-500" />
            <KpiCard title="Matrizes" value={oticas.filter((o) => o.ehMatriz).length} colorClass="text-purple-500" />
            <KpiCard title="Filiais" value={oticas.filter((o) => !o.ehMatriz).length} colorClass="text-blue-500" />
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
                <div><label className="block text-sm font-medium text-muted-foreground mb-1">Nome</label><input type="text" value={filtroNome} onChange={(e) => setFiltroNome(e.target.value)} placeholder="Buscar por nome..." className="w-full px-4 py-2 rounded-lg bg-background border border-border focus:outline-none focus:ring-2 focus:ring-primary"/></div>
                <div><label className="block text-sm font-medium text-muted-foreground mb-1">CNPJ</label><input type="text" value={filtroCnpj} onChange={(e) => setFiltroCnpj(e.target.value)} placeholder="Buscar por CNPJ..." className="w-full px-4 py-2 rounded-lg bg-background border border-border focus:outline-none focus:ring-2 focus:ring-primary"/></div>
                <div><label className="block text-sm font-medium text-muted-foreground mb-1">Status</label><select value={filtroStatus} onChange={(e) => setFiltroStatus(e.target.value as any)} className="w-full px-4 py-2 rounded-lg bg-background border border-border focus:outline-none focus:ring-2 focus:ring-primary"><option value="todos">Todos</option><option value="ativa">Ativas</option><option value="inativa">Inativas</option></select></div>
                <div><label className="block text-sm font-medium text-muted-foreground mb-1">Tipo</label><select value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value as any)} className="w-full px-4 py-2 rounded-lg bg-background border border-border focus:outline-none focus:ring-2 focus:ring-primary"><option value="todos">Todos</option><option value="matriz">Matrizes</option><option value="filial">Filiais</option></select></div>
              </div>
            </div>
          )}
        </div>

        {/* Lista de Óticas */}
        <div className="bg-card rounded-2xl border border-border shadow-sm p-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
          ) : oticasFiltradas.length === 0 ? (
            <div className="p-12 text-center"><AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" /><h3 className="text-lg font-semibold text-foreground mb-2">Nenhuma ótica encontrada</h3><p className="text-muted-foreground">{oticas.length === 0 ? 'Adicione a primeira ótica para começar' : 'Tente ajustar os filtros'}</p></div>
          ) : (
            <div className="space-y-4">
              {oticasFiltradas.map((otica) => (
                <OticaListItem key={otica.id} otica={otica} onEdit={handleAbrirModalEditar} onToggleAtiva={() => {}} />
              ))}
            </div>
          )}
        </div>
      </div>

      <CriarEditarOticaModal isOpen={modalOpen} onClose={handleFecharModal} onSuccess={handleSucessoModal} oticaToEdit={oticaSelecionada} />
    </>
  );
}