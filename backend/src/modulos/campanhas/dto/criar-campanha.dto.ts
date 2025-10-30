/**
 * ============================================================================
 * DTO: Criar Campanha
 * ============================================================================
 * 
 * Descrição:
 * Data Transfer Object mestre para criação de uma campanha completa.
 * Este é o DTO de mais alto nível que encapsula toda a hierarquia aninhada.
 * 
 * Recebe do Admin todos os dados necessários para criar:
 * - A campanha base (título, datas, pontuação)
 * - As cartelas (Cartela 1, 2, 3, etc.)
 * - Os requisitos de cada cartela (cards)
 * - As condições de validação de cada requisito (Rule Builder)
 * 
 * Hierarquia de Aninhamento:
 * CriarCampanhaDto ← (Este arquivo)
 *   └─ CriarRegraCartelaDto[]
 *       └─ CriarRequisitoCartelaDto[]
 *           └─ CriarCondicaoRequisitoDto[]
 * 
 * @module CampanhasModule
 * ============================================================================
 */

import {
  IsString,
  IsDateString,
  IsNumber,
  IsInt,
  ValidateNested,
  IsArray,
  Min,
  Max,
  IsNotEmpty,
  IsBoolean,
  IsOptional,
  IsUUID,
  ArrayNotEmpty,
  ValidateIf,
  IsUrl,
  IsEnum,
  IsPositive,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CriarRegraCartelaDto } from './criar-regra-cartela.dto';
import { CriarEventoEspecialDto } from './criar-evento-especial.dto';
import { ModoCartelas, TipoIncremento } from '@prisma/client';

/**
 * DTO para criação de uma campanha completa.
 * 
 * Encapsula toda a estrutura hierárquica da campanha:
 * Campanha → Cartelas → Requisitos → Condições
 * 
 * @example
 * ```
 * {
 *   titulo: "Campanha Lentes Q1 2025",
 *   descricao: "Campanha focada em lentes premium...",
 *   dataInicio: "2025-01-01",
 *   dataFim: "2025-03-31",
 *   moedinhasPorCartela: 1000,
 *   pontosReaisPorCartela: 500.00,
 *   percentualGerente: 0.10,
 *   cartelas: [
 *     {
 *       numeroCartela: 1,
 *       descricao: "Cartela Bronze",
 *       requisitos: [
 *         {
 *           descricao: "Lentes BlueProtect Max",
 *           quantidade: 5,
 *           tipoUnidade: "PAR",
 *           condicoes: [
 *             {
 *               campo: "NOME_PRODUTO",
 *               operador: "CONTEM",
 *               valor: "BlueProtect"
 *             }
 *           ]
 *         }
 *       ]
 *     }
 *   ]
 * }
 * ```
 */
export class CriarCampanhaDto {
  /**
   * Título da campanha.
   * 
   * Deve ser descritivo e único para fácil identificação.
   * 
   * @example "Campanha Lentes Q1 2025"
   */
  @IsString({ message: 'O título deve ser uma string' })
  @IsNotEmpty({ message: 'O título não pode estar vazio' })
  titulo: string;

  /**
   * Descrição detalhada da campanha.
   * 
   * Explica objetivos, regras e benefícios da campanha.
   * 
   * @example "Campanha focada em lentes premium com bonificação especial..."
   */
  @IsString({ message: 'A descrição deve ser uma string' })
  @IsNotEmpty({ message: 'A descrição não pode estar vazia' })
  descricao: string;

  /**
   * Data de início da campanha (formato ISO 8601).
   * 
   * Vendas só são válidas a partir desta data.
   * 
   * @example "2025-01-01"
   */
  @IsDateString({}, { message: 'A data de início deve estar no formato válido (YYYY-MM-DD)' })
  dataInicio: string;

  /**
   * Data de término da campanha (formato ISO 8601).
   * 
   * Vendas só são válidas até esta data.
   * 
   * @example "2025-03-31"
   */
  @IsDateString({}, { message: 'A data de término deve estar no formato válido (YYYY-MM-DD)' })
  dataFim: string;

  /**
   * Moedinhas EPS (moeda virtual) creditadas ao vendedor por cartela completada.
   *
   * Usadas para ranking e resgate de prêmios.
   *
   * @example 1000
   */
  @IsInt({ message: 'As moedinhas por cartela devem ser um número inteiro' })
  @Min(0, { message: 'As moedinhas por cartela não podem ser negativas' })
  moedinhasPorCartela: number;

  /**
   * Pontos equivalentes a R$ (1 Ponto = R$ 1,00) que o vendedor recebe por cartela completada.
   *
   * Gera RelatorioFinanceiro para pagamento real.
   *
   * @example 500.00
   */
  @IsNumber({}, { message: 'Os pontos reais por cartela devem ser um número' })
  @Min(0, { message: 'Os pontos reais por cartela não podem ser negativos' })
  pontosReaisPorCartela: number;

  /**
   * Percentual de comissão que o gerente recebe.
   * 
   * Valor entre 0.0 e 1.0 (ex: 0.10 = 10%).
   * Gerente recebe este percentual do valorPorCartela de seus vendedores.
   * 
   * @example 0.10 (10%)
   */
  @IsNumber({}, { message: 'O percentual do gerente deve ser um número' })
  @Min(0, { message: 'O percentual do gerente não pode ser negativo' })
  @Max(1, { message: 'O percentual do gerente não pode ser maior que 1 (100%)' })
  percentualGerente: number;

  /**
   * Lista de cartelas (regras) desta campanha.
   *
   * Cada cartela representa um nível de objetivos que o vendedor deve cumprir.
   *
   * Mínimo: 1 cartela (campanha precisa ter pelo menos uma cartela)
   * Ordem: Cartelas devem ser numeradas sequencialmente (1, 2, 3, etc.)
   *
   * @example
   * ```
   * [
   *   {
   *     numeroCartela: 1,
   *     descricao: "Cartela Bronze",
   *     requisitos: [...]
   *   },
   *   {
   *     numeroCartela: 2,
   *     descricao: "Cartela Prata",
   *     requisitos: [...]
   *   }
   * ]
   * ```
   */
  @IsArray({ message: 'As cartelas devem ser um array' })
  @ValidateNested({ each: true })
  @Type(() => CriarRegraCartelaDto)
  @IsNotEmpty({ message: 'A campanha deve ter pelo menos uma cartela' })
  cartelas: CriarRegraCartelaDto[];

  // ========================================================================
  // NOVOS CAMPOS (Sprint 17 - Tarefa 41): Targeting de Campanhas
  // ========================================================================

  /**
   * Indica se a campanha é válida para todas as óticas.
   * Se true, o campo oticasAlvoIds é ignorado.
   * Se false (ou omitido), oticasAlvoIds é obrigatório.
   * (Adicionado no Sprint 17)
   *
   * @example true (campanha para todas as óticas)
   * @example false (campanha apenas para óticas selecionadas)
   */
  @IsBoolean({ message: 'O campo paraTodasOticas deve ser booleano.' })
  @IsOptional()
  paraTodasOticas?: boolean;

  /**
   * Lista de IDs (UUIDs) das Óticas (Matrizes e/ou Filiais) que são alvo desta campanha.
   * Obrigatório se paraTodasOticas for false ou omitido.
   * Ignorado se paraTodasOticas for true.
   * (Adicionado no Sprint 17)
   *
   * @example ["uuid-matriz-1", "uuid-filial-2", "uuid-filial-3"]
   */
  @ValidateIf(o => o.paraTodasOticas === false || o.paraTodasOticas === undefined)
  @IsArray({ message: 'oticasAlvoIds deve ser um array.' })
  @ArrayNotEmpty({ message: 'Se a campanha não for para todas as óticas, ao menos uma ótica alvo deve ser especificada.' })
  @IsUUID('4', { each: true, message: 'Cada ID de ótica alvo deve ser um UUID válido.' })
  oticasAlvoIds?: string[];

  // ========================================================================
  // NOVOS CAMPOS (Sprint 6.0 - Admin Campanhas Avançado)
  // ========================================================================

  /**
   * URL da imagem/banner da campanha (opcional).
   * Exibida no card da campanha e na página de detalhes.
   * (Adicionado no Sprint 6.0)
   *
   * @example "https://example.com/banners/campanha-q1-2025.jpg"
   */
  @IsUrl({}, { message: 'A URL da imagem deve ser válida.' })
  @IsOptional()
  imagemCampanha?: string;

  /**
   * Tags para categorização da campanha (opcional).
   * Útil para filtros e organização.
   * (Adicionado no Sprint 6.0)
   *
   * @example ["Lentes", "Q1 2025", "Premium"]
   */
  @IsArray({ message: 'Tags deve ser um array.' })
  @IsString({ each: true, message: 'Cada tag deve ser uma string.' })
  @IsOptional()
  tags?: string[];

  /**
   * Regras completas da campanha em formato HTML/Markdown (opcional).
   * Editável pelo Admin via editor WYSIWYG.
   * Exibida na página de regras da campanha.
   * (Adicionado no Sprint 6.0)
   *
   * @example "<h1>Regras da Campanha</h1><ul><li>Regra 1...</li></ul>"
   */
  @IsString({ message: 'As regras devem ser uma string.' })
  @IsOptional()
  regras?: string;

  /**
   * Lista de eventos especiais (multiplicadores 2x, 3x, 4x...) para esta campanha (opcional).
   * Cada evento define um período onde os prêmios são multiplicados.
   * (Adicionado no Sprint 6.0)
   *
   * @example [{ nome: "Super Semana 2x", multiplicador: 2.0, dataInicio: "2025-01-15", dataFim: "2025-01-20" }]
   */
  @IsArray({ message: 'Eventos especiais deve ser um array.' })
  @ValidateNested({ each: true })
  @Type(() => CriarEventoEspecialDto)
  @IsOptional()
  eventosEspeciais?: CriarEventoEspecialDto[];

  // ========================================================================
  // NOVOS CAMPOS (Sprint 6.1 - Auto-Replicação de Cartelas)
  // ========================================================================

  /**
   * Modo de criação de cartelas.
   * - MANUAL: Admin cria cada cartela manualmente (comportamento padrão)
   * - AUTO_REPLICANTE: Sistema gera cartelas automaticamente a partir da cartela base
   * (Adicionado no Sprint 6.1)
   *
   * @example "MANUAL"
   * @example "AUTO_REPLICANTE"
   */
  @IsEnum(ModoCartelas, { message: 'Modo de cartelas deve ser MANUAL ou AUTO_REPLICANTE.' })
  @IsOptional()
  modoCartelas?: ModoCartelas;

  /**
   * Tipo de incremento para auto-replicação (apenas se modoCartelas = AUTO_REPLICANTE).
   * - SEM_INCREMENTO: Cartelas sempre com mesma quantidade (ex: sempre 5 pares)
   * - MULTIPLICADOR: Incremento customizável (ex: +5 pares por cartela)
   * (Adicionado no Sprint 6.1)
   *
   * @example "SEM_INCREMENTO"
   * @example "MULTIPLICADOR"
   */
  @ValidateIf(o => o.modoCartelas === ModoCartelas.AUTO_REPLICANTE)
  @IsEnum(TipoIncremento, { message: 'Tipo de incremento deve ser SEM_INCREMENTO ou MULTIPLICADOR.' })
  @IsOptional()
  tipoIncremento?: TipoIncremento;

  /**
   * Fator de incremento (apenas se tipoIncremento = MULTIPLICADOR).
   * Ex: 5 significa +5 unidades por cartela.
   * (Adicionado no Sprint 6.1)
   *
   * @example 5 (Cartela 1: 5 pares, Cartela 2: 10 pares, Cartela 3: 15 pares...)
   */
  @ValidateIf(o => o.tipoIncremento === TipoIncremento.MULTIPLICADOR)
  @IsInt({ message: 'Fator de incremento deve ser um número inteiro.' })
  @IsPositive({ message: 'Fator de incremento deve ser positivo.' })
  @IsOptional()
  fatorIncremento?: number;

  /**
   * Limite máximo de cartelas (opcional, apenas se modoCartelas = AUTO_REPLICANTE).
   * Se não especificado, cartelas são geradas infinitamente conforme vendedor avança.
   * (Adicionado no Sprint 6.1)
   *
   * @example 100 (limite de 100 cartelas)
   * @example null (ilimitado)
   */
  @ValidateIf(o => o.modoCartelas === ModoCartelas.AUTO_REPLICANTE)
  @IsInt({ message: 'Limite de cartelas deve ser um número inteiro.' })
  @IsPositive({ message: 'Limite de cartelas deve ser positivo.' })
  @IsOptional()
  limiteCartelas?: number;
}
