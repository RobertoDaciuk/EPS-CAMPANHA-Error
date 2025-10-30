/**
 * ============================================================================
 * DTO: Criar Evento Especial (Multiplicador de Prêmios)
 * ============================================================================
 *
 * Descrição:
 * DTO para criação de eventos especiais (multiplicadores 2x, 3x, 4x...)
 * que aumentam temporariamente os prêmios de uma campanha.
 *
 * Regras de Negócio:
 * - dataInicio deve ser >= data atual (não permite criar eventos no passado)
 * - dataFim deve ser > dataInicio
 * - dataInicio e dataFim devem estar dentro do período da campanha
 * - multiplicador deve ser >= 1.0 e <= 10.0
 *
 * @module CampanhasModule
 * ============================================================================
 */

import {
  IsString,
  IsDateString,
  IsNumber,
  Min,
  Max,
  IsNotEmpty,
  IsOptional,
  IsHexColor,
  IsBoolean,
} from 'class-validator';

/**
 * DTO para criação de um evento especial (multiplicador de prêmios).
 */
export class CriarEventoEspecialDto {
  /**
   * Nome/título do evento.
   *
   * @example "Super Semana 2x"
   */
  @IsString({ message: 'O nome deve ser uma string' })
  @IsNotEmpty({ message: 'O nome não pode estar vazio' })
  nome: string;

  /**
   * Descrição/motivação do evento (opcional).
   *
   * @example "Semana especial com prêmios dobrados!"
   */
  @IsString({ message: 'A descrição deve ser uma string' })
  @IsOptional()
  descricao?: string;

  /**
   * Multiplicador a ser aplicado (ex: 2.0 = 2x, 3.0 = 3x, etc.).
   *
   * Aplica tanto em moedinhasPorCartela quanto em pontosReaisPorCartela.
   *
   * @example 2.0
   */
  @IsNumber({}, { message: 'O multiplicador deve ser um número' })
  @Min(1.0, { message: 'O multiplicador deve ser no mínimo 1.0' })
  @Max(10.0, { message: 'O multiplicador deve ser no máximo 10.0' })
  multiplicador: number;

  /**
   * Data de início do evento (formato ISO 8601).
   *
   * Deve ser >= data atual e dentro do período da campanha.
   *
   * @example "2025-01-15T00:00:00.000Z"
   */
  @IsDateString({}, { message: 'A data de início deve estar no formato válido' })
  dataInicio: string;

  /**
   * Data de término do evento (formato ISO 8601).
   *
   * Deve ser > dataInicio e dentro do período da campanha.
   *
   * @example "2025-01-20T23:59:59.999Z"
   */
  @IsDateString({}, { message: 'A data de término deve estar no formato válido' })
  dataFim: string;

  /**
   * Indica se o evento está ativo (pode ser desativado manualmente).
   *
   * @example true
   */
  @IsBoolean({ message: 'O campo ativo deve ser booleano' })
  @IsOptional()
  ativo?: boolean;

  /**
   * Cor do banner/badge em formato hexadecimal (ex: "#FF5733").
   *
   * @example "#FF5733"
   */
  @IsHexColor({ message: 'A cor de destaque deve estar em formato hexadecimal' })
  @IsOptional()
  corDestaque?: string;
}
