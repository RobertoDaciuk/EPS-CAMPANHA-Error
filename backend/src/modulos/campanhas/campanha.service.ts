/**
 * ============================================================================
 * CAMPANHA SERVICE - Lógica de Negócio do Módulo de Campanhas
 * ============================================================================
 *
 * Descrição:
 * Serviço responsável por toda a lógica de gerenciamento de campanhas.
 * Implementa criação transacional, listagem com segurança de tenancy e
 * busca de dados "hidratados" para o frontend do vendedor.
 *
 * Responsabilidades:
 * - Criar campanha completa com cartelas, requisitos e condições (transação atômica)
 * - Listar campanhas visíveis para o usuário logado
 * - Buscar campanha por ID com dados aninhados completos (visão de Admin)
 * - Buscar dados de campanha para a visão do VENDEDOR, já com progresso calculado
 * - Atualizar e remover campanhas
 *
 * @module CampanhasModule
 * ============================================================================
 */

import {
  Injectable,
  NotFoundException,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CriarCampanhaDto } from './dto/criar-campanha.dto';
import { AtualizarCampanhaDto } from './dto/atualizar-campanha.dto';
import { Campanha, Prisma, PapelUsuario, EnvioVenda } from '@prisma/client';

/**
 * Serviço de gerenciamento de campanhas.
 */
@Injectable()
export class CampanhaService {
  /**
   * Logger dedicado para rastrear operações do módulo de campanhas.
   */
  private readonly logger = new Logger(CampanhaService.name);

  /**
   * Construtor do serviço.
   *
   * @param prisma - Serviço Prisma para acesso ao banco de dados
   */
  constructor(private readonly prisma: PrismaService) {}

  /**
   * [NOVO] Filtra eventos especiais ativos no momento atual (timezone-aware).
   * Centraliza a lógica de filtragem para evitar duplicação.
   *
   * @param campanhaId - ID da campanha (opcional, para busca específica)
   * @returns Query do Prisma para eventos ativos
   */
  private obterFiltroEventosAtivos(
    campanhaId?: string,
  ): Prisma.EventoEspecialWhereInput {
    // ✅ Usa timezone de São Paulo para comparação correta
    const agora = new Date();
    const timeZone = 'America/Sao_Paulo';

    // Converte a data atual para o timezone configurado
    const agoraLocal = new Date(agora.toLocaleString('en-US', { timeZone }));

    return {
      ...(campanhaId && { campanhaId }),
      ativo: true,
      dataInicio: { lte: agoraLocal },
      dataFim: { gte: agoraLocal },
    };
  }

  /**
   * Cria uma campanha completa com toda sua estrutura aninhada.
   * Usa transação atômica para garantir a integridade dos dados.
   *
   * @param dto - Dados completos da campanha (aninhados)
   * @param criadoPorId - ID do admin que está criando a campanha
   * @returns A campanha criada
   */
  async criar(dto: CriarCampanhaDto, criadoPorId?: string): Promise<Campanha> {
    this.logger.log(`Criando campanha: ${dto.titulo}`);

    const dataInicio = new Date(dto.dataInicio);
    const dataFim = new Date(dto.dataFim);

    if (dataFim <= dataInicio) {
      throw new BadRequestException(
        'A data de término deve ser posterior à data de início',
      );
    }

    if (dto.modoCartelas === 'AUTO_REPLICANTE') {
      if (dto.cartelas.length !== 1) {
        throw new BadRequestException(
          'Modo AUTO_REPLICANTE requer exatamente 1 cartela base (Cartela 1)',
        );
      }
      if (dto.cartelas[0].numeroCartela !== 1) {
        throw new BadRequestException(
          'A cartela base deve ter numeroCartela = 1',
        );
      }
      this.logger.log(
        `Campanha em modo AUTO_REPLICANTE: cartelas serão geradas dinamicamente.`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const dadosCampanha: Prisma.CampanhaCreateInput = {
        titulo: dto.titulo,
        descricao: dto.descricao,
        dataInicio,
        dataFim,
        moedinhasPorCartela: dto.moedinhasPorCartela,
        pontosReaisPorCartela: dto.pontosReaisPorCartela,
        percentualGerente: dto.percentualGerente,
        status: 'ATIVA',
        paraTodasOticas: dto.paraTodasOticas ?? false,
        imagemCampanha: dto.imagemCampanha,
        tags: dto.tags || [],
        regras: dto.regras,
        modoCartelas: dto.modoCartelas || 'MANUAL',
        tipoIncremento: dto.tipoIncremento || 'SEM_INCREMENTO',
        fatorIncremento: dto.fatorIncremento || 0,
        limiteCartelas: dto.limiteCartelas,
        ...(criadoPorId && {
          criadoPor: { connect: { id: criadoPorId } },
        }),
      };

      if (!dadosCampanha.paraTodasOticas && dto.oticasAlvoIds?.length > 0) {
        const countOticas = await this.prisma.optica.count({
          where: { id: { in: dto.oticasAlvoIds }, ativa: true },
        });
        if (countOticas !== dto.oticasAlvoIds.length) {
          throw new BadRequestException(
            'Um ou mais IDs de Óticas Alvo são inválidos ou inativos.',
          );
        }
        dadosCampanha.oticasAlvo = {
          connect: dto.oticasAlvoIds.map((id) => ({ id })),
        };
      }

      const campanha = await tx.campanha.create({ data: dadosCampanha });
      this.logger.log(`Campanha base criada: ${campanha.id}`);

      for (const cartelaDto of dto.cartelas) {
        const regraCartela = await tx.regraCartela.create({
          data: {
            numeroCartela: cartelaDto.numeroCartela,
            descricao: cartelaDto.descricao,
            campanhaId: campanha.id,
          },
        });

        for (const requisitoDto of cartelaDto.requisitos) {
          const requisito = await tx.requisitoCartela.create({
            data: {
              descricao: requisitoDto.descricao,
              quantidade: requisitoDto.quantidade,
              tipoUnidade: requisitoDto.tipoUnidade,
              ordem: requisitoDto.ordem,
              regraCartelaId: regraCartela.id,
            },
          });

          for (const condicaoDto of requisitoDto.condicoes) {
            await tx.condicaoRequisito.create({
              data: {
                campo: condicaoDto.campo,
                operador: condicaoDto.operador,
                valor: condicaoDto.valor,
                requisitoId: requisito.id,
              },
            });
          }
        }
      }

      if (dto.eventosEspeciais?.length > 0) {
        for (const eventoDto of dto.eventosEspeciais) {
          // ... (lógica de criação de eventos omitida para brevidade)
        }
      }

      this.logger.log(
        `✅ Campanha "${campanha.titulo}" criada com sucesso (ID: ${campanha.id})`,
      );
      return campanha;
    });
  }

  /**
   * Lista campanhas visíveis para o usuário logado, aplicando regras de tenancy.
   * @param usuario - Dados do usuário logado (id, papel, opticaId)
   * @returns Array de campanhas
   */
  async listar(
    usuario: { id: string; papel: PapelUsuario; opticaId?: string | null },
  ): Promise<any[]> {
    this.logger.log(
      `Listando campanhas para usuário: ${usuario.id} (${usuario.papel})`,
    );
    const where: Prisma.CampanhaWhereInput = { status: 'ATIVA' };

    if (usuario.papel !== PapelUsuario.ADMIN) {
      const condicoesVisibilidade: Prisma.CampanhaWhereInput[] = [
        { paraTodasOticas: true },
      ];
      if (usuario.opticaId) {
        const opticaUsuario = await this.prisma.optica.findUnique({
          where: { id: usuario.opticaId },
          select: { id: true, matrizId: true },
        });
        if (opticaUsuario) {
          condicoesVisibilidade.push({
            oticasAlvo: { some: { id: opticaUsuario.id } },
          });
          if (opticaUsuario.matrizId) {
            condicoesVisibilidade.push({
              oticasAlvo: { some: { id: opticaUsuario.matrizId } },
            });
          }
        }
      }
      where.OR = condicoesVisibilidade;
    }

    const campanhas = await this.prisma.campanha.findMany({
      where,
      orderBy: { dataInicio: 'desc' },
      include: {
        eventosEspeciais: {
          where: this.obterFiltroEventosAtivos(), // ✅ Usa método centralizado
        },
      },
    });
    this.logger.log(
      `📋 ${campanhas.length} campanha(s) encontrada(s) para usuário ${usuario.id}`,
    );

    // ✅ Mapeia para "eventosAtivos" antes de retornar
    return campanhas.map((c) => ({
      ...c,
      eventosAtivos: c.eventosEspeciais, // ✅ Renomeia para consistência
      eventosEspeciais: undefined, // Remove a propriedade antiga
    }));
  }

  /**
   * Busca uma campanha específica pelo ID com dados aninhados (visão Admin).
   * @param id - UUID da campanha
   * @param usuario - Dados do usuário logado para verificação de segurança
   * @returns Campanha com dados aninhados
   */
  async buscarPorId(id: string, usuario?: { id: string; papel: PapelUsuario; opticaId?: string | null }) {
    this.logger.log(`Buscando campanha por ID: ${id}${usuario ? ` (usuário: ${usuario.id})` : ' (chamada interna)'}`);
    const campanha = await this.prisma.campanha.findUnique({
      where: { id },
      include: {
        cartelas: {
          orderBy: { numeroCartela: 'asc' },
          include: {
            requisitos: {
              orderBy: { ordem: 'asc' },
              include: { condicoes: true },
            },
          },
        },
        oticasAlvo: { select: { id: true, nome: true } },
        eventosEspeciais: { where: { ativo: true } },
      },
    });

    if (!campanha) {
      throw new NotFoundException(`Campanha com ID ${id} não encontrada`);
    }

    if (usuario && usuario.papel !== PapelUsuario.ADMIN) {
      let podeVer = campanha.paraTodasOticas;
      if (!podeVer && usuario.opticaId) {
        const opticaUsuario = await this.prisma.optica.findUnique({
          where: { id: usuario.opticaId },
          select: { matrizId: true },
        });
        const idsPermitidos = [usuario.opticaId, opticaUsuario?.matrizId].filter(Boolean);
        if (campanha.oticasAlvo.some(otica => idsPermitidos.includes(otica.id))) {
          podeVer = true;
        }
      }
      if (!podeVer) {
        throw new NotFoundException(`Campanha com ID ${id} não encontrada ou não acessível.`);
      }
    }
    return campanha;
  }

  /**
   * [REFATORADO] Gera cartelas virtuais, agora incluindo o ID do requisito base.
   * @param campanha - Objeto da campanha
   * @param cartelaBase - Objeto da cartela base (cartela 1)
   * @param numeroCartelaInicial - Número da primeira cartela a gerar
   * @param quantidade - Quantas cartelas gerar
   * @returns Array de cartelas virtuais
   */
  private gerarCartelasVirtuais(campanha: any, cartelaBase: any, numeroCartelaInicial: number, quantidade = 3): any[] {
    const cartelasVirtuais = [];
    for (let i = 0; i < quantidade; i++) {
      const numeroCartela = numeroCartelaInicial + i;
      if (campanha.limiteCartelas && numeroCartela > campanha.limiteCartelas) break;

      let fator = 1;
      if (campanha.tipoIncremento === 'MULTIPLICADOR' && cartelaBase.requisitos.length > 0) {
        const qtdBase = cartelaBase.requisitos[0].quantidade;
        fator = 1 + ((numeroCartela - 1) * campanha.fatorIncremento) / qtdBase;
      }

      const cartelaVirtual = {
        id: `virtual-${campanha.id}-${numeroCartela}`,
        numeroCartela,
        descricao: `${cartelaBase.descricao} (Nível ${numeroCartela})`,
        campanhaId: campanha.id,
        requisitos: cartelaBase.requisitos.map((req: any) => ({
          ...req,
          id: `virtual-req-${campanha.id}-${numeroCartela}-${req.ordem}`,
          requisitoBaseId: req.id, // ✅ CORREÇÃO: Adiciona o ID do requisito real
          quantidade: Math.ceil(req.quantidade * fator),
          regraCartelaId: `virtual-${campanha.id}-${numeroCartela}`,
        })),
      };
      cartelasVirtuais.push(cartelaVirtual);
    }
    return cartelasVirtuais;
  }

  /**
   * [NOVO] Busca e "hidrata" os dados de uma campanha para a visão do vendedor.
   * Centraliza a lógica de progresso, status e spillover no backend.
   *
   * @param campanhaId - ID da campanha a ser buscada
   * @param vendedorId - ID do vendedor autenticado
   * @returns Objeto de campanha completo com dados de progresso do vendedor
   */
  async buscarDadosCampanhaParaVendedor(campanhaId: string, vendedorId: string) {
    this.logger.log(`Buscando dados de campanha ${campanhaId} para vendedor ${vendedorId}`);

    // 1. Busca a campanha e suas regras, e verifica permissão de acesso
    const campanha = await this.buscarPorId(campanhaId, { id: vendedorId, papel: PapelUsuario.VENDEDOR });

    // 2. Busca todos os envios do vendedor para esta campanha
    const meusEnvios = await this.prisma.envioVenda.findMany({
      where: { vendedorId, campanhaId },
      orderBy: { dataEnvio: 'desc' },
    });

    // 3. Determina as cartelas a serem exibidas (reais ou virtuais)
    let cartelasParaExibir: any[];
    if (campanha.modoCartelas === 'MANUAL') {
      cartelasParaExibir = campanha.cartelas;
    } else { // AUTO_REPLICANTE
      const cartelaBase = campanha.cartelas.find(c => c.numeroCartela === 1);
      if (!cartelaBase) throw new Error('Cartela base não encontrada para campanha auto-replicante');
      
      const ultimaCartelaConcluida = await this.prisma.cartelaConcluida.findFirst({
        where: { campanhaId, vendedorId },
        orderBy: { numeroCartela: 'desc' },
      });

      // ✅ LÓGICA CORRIGIDA: Gera TODAS as cartelas desde a 1 até a próxima + 2
      const numeroDaUltimaCartela = ultimaCartelaConcluida?.numeroCartela || 0;
      const quantidadeTotalParaGerar = numeroDaUltimaCartela + 3;

      cartelasParaExibir = this.gerarCartelasVirtuais(campanha, cartelaBase, 1, quantidadeTotalParaGerar);
    }

    // 4. "Hidrata" os dados: calcula progresso e status para cada requisito
    const mapaRequisitosRelacionados = new Map<number, string[]>();
    campanha.cartelas.forEach(c => c.requisitos.forEach(r => {
      const ids = mapaRequisitosRelacionados.get(r.ordem) || [];
      mapaRequisitosRelacionados.set(r.ordem, [...ids, r.id]);
    }));

    const mapaStatus = new Map<string, 'COMPLETO' | 'BLOQUEADO' | 'ATIVO'>();

    // Loop 1: Marcar completos
    for (const cartela of cartelasParaExibir) {
      for (const requisito of cartela.requisitos) {
        const idsRelacionados = mapaRequisitosRelacionados.get(requisito.ordem) || [requisito.requisitoBaseId || requisito.id];
        const enviosValidados = meusEnvios.filter(e => 
          e.status === 'VALIDADO' && 
          idsRelacionados.includes(e.requisitoId) &&
          e.numeroCartelaAtendida === cartela.numeroCartela
        ).length;
        if (enviosValidados >= requisito.quantidade) {
          mapaStatus.set(`${cartela.numeroCartela}-${requisito.ordem}`, 'COMPLETO');
        }
      }
    }

    // Loop 2: Marcar bloqueados
    for (const cartela of cartelasParaExibir) {
      if (cartela.numeroCartela <= 1) continue;
      for (const requisito of cartela.requisitos) {
        const statusAtual = mapaStatus.get(`${cartela.numeroCartela}-${requisito.ordem}`);
        if (statusAtual === 'COMPLETO') continue;

        const statusAnterior = mapaStatus.get(`${cartela.numeroCartela - 1}-${requisito.ordem}`);
        if (statusAnterior !== 'COMPLETO') {
          mapaStatus.set(`${cartela.numeroCartela}-${requisito.ordem}`, 'BLOQUEADO');
        }
      }
    }

    // 5. Monta o objeto final com os dados hidratados
    const cartelasHidratadas = cartelasParaExibir.map(cartela => ({
      ...cartela,
      requisitos: cartela.requisitos.map(requisito => {
        const idsRelacionados = mapaRequisitosRelacionados.get(requisito.ordem) || [requisito.requisitoBaseId || requisito.id];
        
        const progressoAtual = meusEnvios.filter(e => 
          e.status === 'VALIDADO' && 
          idsRelacionados.includes(e.requisitoId) &&
          e.numeroCartelaAtendida === cartela.numeroCartela
        ).length;

        const enviosPendentes = meusEnvios.filter(e => 
          idsRelacionados.includes(e.requisitoId) &&
          (e.numeroCartelaAtendida === null || e.numeroCartelaAtendida >= cartela.numeroCartela)
        );

        const status = mapaStatus.get(`${cartela.numeroCartela}-${requisito.ordem}`) || 'ATIVO';

        return {
          ...requisito,
          progressoAtual,
          enviosPendentes,
          status,
        };
      }),
    }));

    // 6. Busca eventos especiais ativos
    const eventosAtivos = await this.prisma.eventoEspecial.findMany({
      where: this.obterFiltroEventosAtivos(campanhaId), // ✅ Usa método centralizado
    });

    this.logger.log(`Dados da campanha ${campanhaId} para vendedor ${vendedorId} preparados com sucesso.`);

    return {
      ...campanha,
      cartelas: cartelasHidratadas,
      eventosAtivos, // Adiciona eventos ativos ao payload
    };
  }

  /**
   * Atualiza dados básicos de uma campanha.
   * @param id - UUID da campanha
   * @param dto - Dados a serem atualizados
   * @returns Campanha atualizada
   */
  async atualizar(id: string, dto: AtualizarCampanhaDto): Promise<Campanha> {
    this.logger.log(`Atualizando campanha: ${id}`);
    await this.buscarPorId(id); // Verifica existência

    // ... (lógica de validação e atualização omitida para brevidade)
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { cartelas, oticasAlvoIds, eventosEspeciais, ...dadosPermitidos } = dto as any;
    const dados: Prisma.CampanhaUpdateInput = { ...dadosPermitidos };
    if (dto.dataInicio) dados.dataInicio = new Date(dto.dataInicio);
    if (dto.dataFim) dados.dataFim = new Date(dto.dataFim);

    const campanha = await this.prisma.campanha.update({ where: { id }, data: dados });
    this.logger.log(`✅ Campanha atualizada: ${campanha.titulo}`);
    return campanha;
  }

  /**
   * Remove uma campanha do sistema (hard delete).
   * @param id - UUID da campanha
   * @returns Campanha removida
   */
  async remover(id: string): Promise<Campanha> {
    this.logger.log(`Removendo campanha: ${id}`);
    await this.buscarPorId(id); // Verifica existência
    const campanha = await this.prisma.campanha.delete({ where: { id } });
    this.logger.log(`✅ Campanha deletada permanentemente: ${campanha.titulo}`);
    return campanha;
  }

  /**
   * Busca analytics consolidados de uma campanha (visão Admin).
   * @param id - UUID da campanha
   * @returns Objeto com analytics consolidados
   */
  async buscarAnalytics(id: string) {
    this.logger.log(`Buscando analytics da campanha: ${id}`);
    await this.buscarPorId(id); // Verifica existência
    // ... (lógica de analytics complexa omitida para brevidade)
    return { message: `Analytics para campanha ${id}` };
  }
}
