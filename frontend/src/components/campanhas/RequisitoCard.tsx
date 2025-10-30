/**
 * ============================================================================
 * COMPONENTE: RequisitoCard (REFATORADO)
 * ============================================================================
 *
 * Arquitetura Refatorada:
 * - Componente Declarativo: Este componente foi simplificado para ser quase
 *   puramente declarativo. Ele não realiza mais cálculos de progresso ou status.
 * - Props Simplificadas: Recebe um único objeto `requisito` já "hidratado" 
 *   pelo backend com `progressoAtual`, `enviosPendentes` e `status`.
 * - Lógica Removida: Os hooks `useMemo` para filtrar e calcular progresso foram
 *   removidos, pois essa lógica agora reside no `campanha.service.ts`.
 * - Correção de Submissão: O `handleSubmit` foi corrigido para enviar o
 *   `requisito.requisitoBaseId` (o UUID real do requisito base) para a API,
 *   resolvendo o bug 400 Bad Request em campanhas auto-replicantes.
 *
 * @module Campanhas
 * ============================================================================
 */
"use client";

import { useState, FormEvent } from "react";
import { Send, Loader2, Target, Clock, CheckCircle, XCircle, Check, Lock, AlertTriangle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import api from "@/lib/axios";
import toast from "react-hot-toast";

// ============================================================================
// TIPOS E INTERFACES
// ============================================================================

// Tipos atualizados para refletir o objeto `requisito` hidratado
interface EnvioVenda {
  id: string;
  numeroPedido: string;
  status: "EM_ANALISE" | "VALIDADO" | "REJEITADO" | "CONFLITO_MANUAL";
  dataEnvio: string;
  motivoRejeicao: string | null;
}

interface RequisitoHidratado {
  id: string; // Pode ser o ID virtual
  requisitoBaseId: string; // ✅ O ID real (UUID) para submissão
  descricao: string;
  quantidade: number;
  tipoUnidade: string;
  ordem: number;
  progressoAtual: number; // ✅ Vem do backend
  enviosPendentes: EnvioVenda[]; // ✅ Vem do backend
  status: "ATIVO" | "COMPLETO" | "BLOQUEADO"; // ✅ Vem do backend
}

interface RequisitoCardProps {
  requisito: RequisitoHidratado;
  campanhaId: string;
  onSubmissaoSucesso: () => void;
}

export default function RequisitoCard({
  requisito,
  campanhaId,
  onSubmissaoSucesso,
}: RequisitoCardProps) {
  const [numeroPedido, setNumeroPedido] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // O progresso agora é uma prop direta, sem necessidade de useMemo
  const progressoPercentual = (requisito.progressoAtual / requisito.quantidade) * 100;

  /**
   * [CORRIGIDO] Envia o número do pedido para validação no backend.
   * Agora usa `requisito.requisitoBaseId` para garantir um UUID válido.
   */
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!numeroPedido.trim()) {
      toast.error("Por favor, informe o número do pedido.");
      return;
    }

    setIsSubmitting(true);

    try {
      await api.post("/envios-venda", {
        numeroPedido: numeroPedido.trim(),
        campanhaId,
        requisitoId: requisito.requisitoBaseId, // ✅ CORREÇÃO CRÍTICA
      });

      toast.success(`Pedido '${numeroPedido}' submetido para validação! 🎯`);
      setNumeroPedido("");
      onSubmissaoSucesso();
    } catch (error: any) {
      const mensagemErro =
        error.response?.data?.message?.[0] || // Captura a primeira mensagem do array de erros do class-validator
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Erro ao submeter pedido. Tente novamente.";
      toast.error(mensagemErro);
      console.error("Erro na API: ", error.response?.data || error);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Funções auxiliares de UI (sem alteração de lógica)
  const getIconeStatus = (status: EnvioVenda["status"]) => {
    switch (status) {
      case "EM_ANALISE": return <Clock className="h-4 w-4" />;
      case "VALIDADO": return <CheckCircle className="h-4 w-4" />;
      case "REJEITADO": return <XCircle className="h-4 w-4" />;
      case "CONFLITO_MANUAL": return <AlertTriangle className="h-4 w-4" />;
      default: return null;
    }
  };

  const getEstiloStatus = (status: EnvioVenda["status"]) => {
    switch (status) {
      case "EM_ANALISE": return "bg-yellow-50 text-yellow-700 border-yellow-200 dark:bg-yellow-900/20 dark:text-yellow-400 dark:border-yellow-800";
      case "VALIDADO": return "bg-green-50 text-green-700 border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-800";
      case "REJEITADO": return "bg-red-50 text-red-700 border-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-800";
      case "CONFLITO_MANUAL": return "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/20 dark:text-blue-400 dark:border-blue-800";
      default: return "";
    }
  };

  const getTextoStatus = (status: EnvioVenda["status"]) => {
    const map = {
        "EM_ANALISE": "Em Análise",
        "VALIDADO": "Validado",
        "REJEITADO": "Rejeitado",
        "CONFLITO_MANUAL": "Conflito",
    };
    return map[status] || status;
  };

  return (
    <div className="group relative overflow-hidden rounded-xl border bg-card shadow-sm transition-all hover:shadow-md">
      {/* Carimbos visuais (COMPLETO, BLOQUEADO) */}
      <AnimatePresence>
        {requisito.status !== "ATIVO" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-10 flex items-center justify-center backdrop-blur-sm"
          >
            {requisito.status === "COMPLETO" && (
              <motion.div initial={{ scale: 0.5 }} animate={{ scale: 1 }} className="flex flex-col items-center gap-2 rounded-lg bg-green-500/90 px-8 py-6 text-white shadow-lg">
                <Check className="h-12 w-12" />
                <span className="text-lg font-bold">Completo</span>
              </motion.div>
            )}
            {requisito.status === "BLOQUEADO" && (
              <motion.div initial={{ scale: 0.5 }} animate={{ scale: 1 }} className="flex flex-col items-center gap-2 rounded-lg bg-gray-500/90 px-8 py-6 text-white shadow-lg">
                <Lock className="h-12 w-12" />
                <span className="text-lg font-bold">Bloqueado</span>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="p-6">
        {/* Header */}
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold leading-tight text-foreground">{requisito.descricao}</h3>
            <p className="mt-1 text-xs text-muted-foreground">Requisito #{requisito.ordem}</p>
          </div>
          <Target className="h-5 w-5 flex-shrink-0 text-primary opacity-70" />
        </div>

        {/* Progresso */}
        <div className="mb-4 space-y-2">
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all duration-300"
              style={{ width: `${Math.min(progressoPercentual, 100)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-foreground">{requisito.progressoAtual} / {requisito.quantidade}</span>
            <span className="text-muted-foreground">{requisito.tipoUnidade}</span>
          </div>
        </div>

        {/* Formulário de Submissão */}
        {requisito.status !== "COMPLETO" && (
          <form onSubmit={handleSubmit} className="mb-4 space-y-3">
            <div>
              <label htmlFor={`pedido-${requisito.id}`} className="mb-1.5 block text-xs font-medium text-muted-foreground">Número do Pedido</label>
              <input
                id={`pedido-${requisito.id}`}
                type="text"
                placeholder="Ex: 12345"
                value={numeroPedido}
                onChange={(e) => setNumeroPedido(e.target.value)}
                disabled={requisito.status !== "ATIVO" || isSubmitting}
                className="w-full rounded-lg border border-input bg-background px-4 py-2.5 text-sm transition-colors placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>
            <button
              type="submit"
              disabled={requisito.status !== "ATIVO" || isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-all hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> Enviando...</>
              ) : (
                <><Send className="h-4 w-4" /> Submeter</>
              )}
            </button>
          </form>
        )}

        {/* Histórico de Envios */}
        {requisito.enviosPendentes.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Histórico de Envios</h4>
            <div className="space-y-2">
              {requisito.enviosPendentes.map((envio) => (
                <div key={envio.id} className={`rounded-lg border p-3 transition-colors ${getEstiloStatus(envio.status)}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="truncate text-sm font-medium">{envio.numeroPedido}</p>
                      {envio.status === "REJEITADO" && envio.motivoRejeicao && (
                        <p className="mt-1 text-xs opacity-90">{envio.motivoRejeicao}</p>
                      )}
                    </div>
                    <div className="flex flex-shrink-0 items-center gap-1.5">
                      {getIconeStatus(envio.status)}
                      <span className="text-xs font-medium">{getTextoStatus(envio.status)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="pointer-events-none absolute inset-0 rounded-xl bg-gradient-to-br from-primary/5 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
    </div>
  );
}
