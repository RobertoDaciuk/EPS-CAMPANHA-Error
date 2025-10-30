"use client";

import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import { CalendarDays, Sparkles, TrendingUp, DollarSign } from "lucide-react";
import { format } from 'date-fns';
import { toZonedTime, fromZonedTime } from 'date-fns-tz';

// ============================================================================
// INTERFACES E TIPOS
// ============================================================================

const timeZone = 'America/Sao_Paulo';

/**
 * Interface para um evento especial ativo.
 */
interface EventoEspecial {
  id: string;
  nome: string;
  multiplicador: number;
  corDestaque: string;
  ativo: boolean;
  dataInicio: string;
  dataFim: string;
}

/**
 * Interface da Campanha, atualizada para incluir imagem e eventos.
 */
export interface Campanha {
  id: string;
  titulo: string;
  descricao: string;
  moedinhasPorCartela: number;
  pontosReaisPorCartela: number;
  dataInicio: string; // ISO date string
  dataFim: string; // ISO date string
  status: string;
  imagemCampanha?: string;
  eventosAtivos?: EventoEspecial[]; // ✅ Renomeado de "eventosEspeciais"
}

interface CampaignCardProps {
  campanha: Campanha;
}

// ============================================================================
// FUNÇÕES HELPER
// ============================================================================

/**
 * [NOVO] Valida se um evento especial está ativo no momento atual (timezone-aware).
 * Garante que mesmo se o backend falhar, o frontend não exibe eventos expirados.
 *
 * @param evento - Objeto do evento especial
 * @returns true se o evento está ativo agora, false caso contrário
 */
const eventoEstaAtivo = (evento: EventoEspecial): boolean => {
  const agora = new Date();
  const dataInicio = new Date(evento.dataInicio);
  const dataFim = new Date(evento.dataFim);

  return evento.ativo && dataInicio <= agora && agora <= dataFim;
};


// ============================================================================
// SUB-COMPONENTES
// ============================================================================

/**
 * Badge de Status da Campanha
 */
function StatusBadge({ status }: { status: string }) {
  const config = {
    ATIVA: { label: "Ativa", classes: "border-green-400/30 bg-green-500/10 text-green-400" },
    CONCLUIDA: { label: "Concluída", classes: "border-blue-400/30 bg-blue-500/10 text-blue-400" },
    EXPIRADA: { label: "Expirada", classes: "border-gray-400/30 bg-gray-500/10 text-gray-400" },
  }[status] || { label: status, classes: "border-gray-400/30 bg-gray-500/10 text-gray-400" };

  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${config.classes}`}>
      {config.label}
    </span>
  );
}

/**
 * Badge de Evento Especial (ex: 2x)
 */
function EventoBadge({ evento }: { evento: EventoEspecial }) {
  return (
    <motion.div
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ delay: 0.2, type: "spring", stiffness: 300, damping: 15 }}
      className="absolute top-3 right-3 z-10 flex items-center gap-1.5 rounded-full border border-white/20 px-3 py-1.5 text-sm font-bold text-white shadow-lg"
      style={{ backgroundColor: evento.corDestaque || '#FF5733' }}
    >
      <Sparkles className="h-4 w-4" />
      <span>{evento.nome}</span>
    </motion.div>
  );
}

// ============================================================================
// COMPONENTE PRINCIPAL
// ============================================================================

export default function CampaignCard({ campanha }: CampaignCardProps) {
  const formatarData = (dataISO: string) => {
    if (!dataISO) return '';
    const date = new Date(dataISO);
    const zonedDate = toZonedTime(date, timeZone);
    return format(zonedDate, 'dd/MM');
  };

  // ✅ Valida localmente antes de exibir
  const eventoAtivo = campanha.eventosAtivos?.find(eventoEstaAtivo);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      whileHover={{ y: -5 }}
      className="h-full"
    >
      <Link
        href={`/campanhas/${campanha.id}`}
        className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border/20 bg-card/60 shadow-lg backdrop-blur-lg transition-all duration-300 hover:border-primary/30 hover:shadow-primary/10"
      >
        {/* --- SEÇÃO DA IMAGEM E BADGES --- */}
        <div className="relative w-full h-32 overflow-hidden">
          {campanha.imagemCampanha ? (
            <Image
              src={campanha.imagemCampanha}
              alt={`Banner da campanha ${campanha.titulo}`}
              fill
              className="object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-primary/10 to-secondary/10"></div>
          )}
          <div className="absolute inset-0 bg-black/20"></div>
          {eventoAtivo && <EventoBadge evento={eventoAtivo} />}
        </div>

        {/* --- SEÇÃO DE CONTEÚDO --- */}
        <div className="flex flex-1 flex-col p-4">
          {/* Título e Descrição */}
          <div className="flex-1">
            <div className="flex items-start justify-between">
              <h3 className="text-base font-bold tracking-tight text-foreground group-hover:text-primary transition-colors line-clamp-1">
                {campanha.titulo}
              </h3>
              <StatusBadge status={campanha.status} />
            </div>
            <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
              {campanha.descricao}
            </p>
          </div>

          {/* Moedinhas e Pontos */}
          <div className="mt-4 flex items-center justify-between gap-4 border-t border-border/20 pt-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              <p className="text-sm font-semibold text-foreground">
                {campanha.moedinhasPorCartela.toLocaleString("pt-BR")} 
                <span className="text-xs font-normal text-muted-foreground">moedinhas</span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-green-500" />
              <p className="text-sm font-semibold text-foreground">
                {campanha.pontosReaisPorCartela.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
              </p>
            </div>
          </div>

          {/* Período */}
          <div className="mt-3 flex items-center justify-center gap-2 rounded-lg bg-black/10 border border-white/5 px-2 py-1 text-xs text-muted-foreground">
            <CalendarDays className="h-4 w-4" />
            <span>{formatarData(campanha.dataInicio)}</span>
            <span>-</span>
            <span>{formatarData(campanha.dataFim)}</span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}