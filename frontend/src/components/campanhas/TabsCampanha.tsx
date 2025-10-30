/**
 * ============================================================================
 * COMPONENTE: TabsCampanha
 * ============================================================================
 * 
 * Componente de Abas para Cartelas de Campanha, agora com suporte para
 * nomes de abas customizados para permitir abas especiais como "Regulamento".
 * 
 * @module Campanhas
 * ============================================================================
 */
"use client";

import { useState, ReactNode } from "react";

/**
 * Interface para os dados de uma Cartela ou Aba especial.
 */
interface Cartela {
  id: string;
  numeroCartela: number;
  descricao: string;
  nomeAba?: string; // ✅ NOVA PROP: Nome customizado para a aba
}

/**
 * Props do componente TabsCampanha
 */
interface TabsCampanhaProps {
  cartelas: Cartela[];
  children: (cartelaId: string) => ReactNode;
}

export default function TabsCampanha({ cartelas, children }: TabsCampanhaProps) {
  const [abaAtiva, setAbaAtiva] = useState<string>(
    cartelas.length > 0 ? cartelas[0].id : ""
  );

  if (cartelas.length === 0) {
    return null; // Não renderiza nada se não houver cartelas
  }

  return (
    <div className="space-y-4">
      {/* Header com os botões das abas */}
      <div
        role="tablist"
        aria-label="Cartelas da campanha"
        className="flex flex-wrap gap-2 border-b border-border pb-2"
      >
        {cartelas.map((cartela) => {
          const isAtiva = abaAtiva === cartela.id;
          return (
            <button
              key={cartela.id}
              role="tab"
              aria-selected={isAtiva}
              aria-controls={`tabpanel-${cartela.id}`}
              id={`tab-${cartela.id}`}
              onClick={() => setAbaAtiva(cartela.id)}
              className={`
                group relative px-4 py-2.5 rounded-t-lg font-medium 
                transition-all duration-200 focus:outline-none focus:ring-2 
                focus:ring-primary focus:ring-offset-2
                ${
                  isAtiva
                    ? "bg-primary text-primary-foreground shadow-md"
                    : "bg-card/50 text-muted-foreground hover:bg-card hover:text-foreground hover:shadow-sm"
                }
              `}
            >
              <span className="flex items-center gap-2">
                <span className="text-sm font-semibold">
                  {/* ✅ LÓGICA ATUALIZADA: Usa nomeAba ou fallback */}
                  {cartela.nomeAba || `Cartela ${cartela.numeroCartela}`}
                </span>
              </span>
              {isAtiva && (
                <span className="absolute bottom-0 left-0 right-0 h-1 bg-primary-foreground/30 rounded-t-sm" />
              )}
            </button>
          );
        })}
      </div>

      {/* Conteúdo da aba ativa */}
      <div
        role="tabpanel"
        id={`tabpanel-${abaAtiva}`}
        aria-labelledby={`tab-${abaAtiva}`}
        className="animate-in fade-in-50 duration-200"
      >
        {/* Descrição da cartela ativa (não mostra para a aba de regras) */}
        {cartelas.find((c) => c.id === abaAtiva)?.descricao && cartelas.find((c) => c.id === abaAtiva)?.id !== 'regras' && (
          <div className="mb-4 rounded-lg border border-border/50 bg-card/30 p-4">
            <p className="text-sm text-muted-foreground">
              {cartelas.find((c) => c.id === abaAtiva)?.descricao}
            </p>
          </div>
        )}
        {children(abaAtiva)}
      </div>
    </div>
  );
}
