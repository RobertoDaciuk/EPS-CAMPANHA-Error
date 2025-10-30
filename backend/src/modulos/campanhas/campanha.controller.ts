/**
 * ============================================================================
 * CAMPANHA CONTROLLER - Rotas HTTP do Módulo de Campanhas
 * ============================================================================
 *
 * Descrição:
 * Controlador responsável por expor rotas HTTP seguras para gerenciamento
 * de campanhas.
 *
 * Segurança:
 * - Rotas de leitura (GET): Qualquer usuário autenticado
 * - Rotas de escrita (POST/PATCH/DELETE): Apenas Admin
 *
 * @module CampanhasModule
 * ============================================================================
 */

import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
  Logger,
  Req,
} from '@nestjs/common';
import { CampanhaService } from './campanha.service';
import { CriarCampanhaDto } from './dto/criar-campanha.dto';
import { AtualizarCampanhaDto } from './dto/atualizar-campanha.dto';
import { JwtAuthGuard } from '../comum/guards/jwt-auth.guard';
import { PapeisGuard } from '../comum/guards/papeis.guard';
import { Papeis } from '../comum/decorators/papeis.decorator';

/**
 * Controlador de campanhas.
 *
 * Prefixo de rotas: /api/campanhas
 */
@Controller('campanhas')
export class CampanhaController {
  private readonly logger = new Logger(CampanhaController.name);

  constructor(private readonly campanhaService: CampanhaService) {}

  /**
   * Lista campanhas visíveis para o usuário logado.
   * Rota: GET /api/campanhas
   * Acesso: Qualquer usuário autenticado
   */
  @UseGuards(JwtAuthGuard)
  @Get()
  async listar(@Req() req) {
    const usuario = req.user;
    this.logger.log(`[GET] Listando campanhas para usuário: ${usuario.id} (${usuario.email})`);
    return this.campanhaService.listar(usuario);
  }

  /**
   * Cria uma nova campanha completa.
   * Rota: POST /api/campanhas
   * Acesso: Admin apenas
   */
  @UseGuards(JwtAuthGuard, PapeisGuard)
  @Papeis('ADMIN')
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async criar(@Body() dto: CriarCampanhaDto, @Req() req) {
    this.logger.log(`[POST] [ADMIN] Criando campanha: ${dto.titulo}`);
    // Passa o ID do admin para o serviço
    return this.campanhaService.criar(dto, req.user.id);
  }

  /**
   * [NOVO E REFATORADO] Busca dados completos da campanha para a visão do VENDEDOR.
   *
   * Este endpoint substitui a necessidade de múltiplas chamadas do frontend.
   * Ele retorna a campanha com as cartelas (reais ou virtuais) e cada requisito
   * já vem "hidratado" com o progresso do vendedor (progressoAtual, enviosPendentes, status).
   *
   * Rota: GET /api/campanhas/:id/vendedor-view
   * Acesso: Vendedor autenticado
   *
   * @param id - UUID da campanha
   * @param req - Request com dados do usuário (injetado por JwtAuthGuard)
   * @returns Objeto de campanha completo com dados de progresso do vendedor
   */
  @UseGuards(JwtAuthGuard, PapeisGuard)
  @Papeis('VENDEDOR')
  @Get(':id/vendedor-view')
  async buscarDadosCampanhaParaVendedor(@Param('id') id: string, @Req() req) {
    const vendedorId = req.user.id;
    this.logger.log(
      `[GET] [VENDEDOR] Buscando dados de campanha ${id} para vendedor ${vendedorId}`,
    );
    return this.campanhaService.buscarDadosCampanhaParaVendedor(id, vendedorId);
  }

  /**
   * Busca uma campanha específica por ID (visão geral/admin).
   * Rota: GET /api/campanhas/:id
   * Acesso: Qualquer usuário autenticado (com verificação de tenancy no serviço)
   */
  @UseGuards(JwtAuthGuard)
  @Get(':id')
  async buscarPorId(@Param('id') id: string, @Req() req) {
    const usuario = req.user;
    this.logger.log(`[GET] Buscando campanha por ID: ${id} (usuário: ${usuario.email})`);
    return this.campanhaService.buscarPorId(id, usuario);
  }

  /**
   * Atualiza dados básicos de uma campanha existente.
   * Rota: PATCH /api/campanhas/:id
   * Acesso: Admin apenas
   */
  @UseGuards(JwtAuthGuard, PapeisGuard)
  @Papeis('ADMIN')
  @Patch(':id')
  async atualizar(@Param('id') id: string, @Body() dto: AtualizarCampanhaDto) {
    this.logger.log(`[PATCH] [ADMIN] Atualizando campanha: ${id}`);
    return this.campanhaService.atualizar(id, dto);
  }

  /**
   * Remove uma campanha do sistema.
   * Rota: DELETE /api/campanhas/:id
   * Acesso: Admin apenas
   */
  @UseGuards(JwtAuthGuard, PapeisGuard)
  @Papeis('ADMIN')
  @Delete(':id')
  async remover(@Param('id') id: string) {
    this.logger.log(`[DELETE] [ADMIN] Removendo campanha: ${id}`);
    return this.campanhaService.remover(id);
  }

  /**
   * Busca analytics consolidados de uma campanha específica.
   * Rota: GET /api/campanhas/:id/analytics
   * Acesso: Admin apenas
   */
  @UseGuards(JwtAuthGuard, PapeisGuard)
  @Papeis('ADMIN')
  @Get(':id/analytics')
  async buscarAnalytics(@Param('id') id: string) {
    this.logger.log(`[GET] [ADMIN] Buscando analytics da campanha: ${id}`);
    return this.campanhaService.buscarAnalytics(id);
  }
}
