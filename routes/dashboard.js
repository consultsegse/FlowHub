const express = require('express');
const User = require('../models/User');
const Client = require('../models/Client');
const { authenticateToken } = require('./auth');

const router = express.Router();

// Aplicar autenticação em todas as rotas
router.use(authenticateToken);

// Dashboard principal - estatísticas gerais
router.get('/stats', async (req, res) => {
  try {
    const userId = req.user._id;
    const { period = '30' } = req.query; // período em dias
    
    const periodDate = new Date();
    periodDate.setDate(periodDate.getDate() - parseInt(period));

    // Estatísticas de clientes
    const clientStats = await Client.aggregate([
      { $match: { owner: userId } },
      {
        $facet: {
          total: [{ $count: 'count' }],
          byStatus: [
            { $group: { _id: '$status', count: { $sum: 1 } } }
          ],
          recent: [
            { $match: { createdAt: { $gte: periodDate } } },
            { $count: 'count' }
          ],
          bySource: [
            { $group: { _id: '$source', count: { $sum: 1 } } }
          ]
        }
      }
    ]);

    // Estatísticas de deals
    const dealStats = await Client.aggregate([
      { $match: { owner: userId } },
      { $unwind: '$deals' },
      {
        $facet: {
          total: [
            {
              $group: {
                _id: null,
                count: { $sum: 1 },
                totalValue: { $sum: '$deals.value' }
              }
            }
          ],
          won: [
            { $match: { 'deals.status': 'won' } },
            {
              $group: {
                _id: null,
                count: { $sum: 1 },
                totalValue: { $sum: '$deals.value' }
              }
            }
          ],
          open: [
            { $match: { 'deals.status': 'open' } },
            {
              $group: {
                _id: null,
                count: { $sum: 1 },
                totalValue: { $sum: '$deals.value' }
              }
            }
          ],
          recent: [
            { $match: { 'deals.createdAt': { $gte: periodDate } } },
            {
              $group: {
                _id: null,
                count: { $sum: 1 },
                totalValue: { $sum: '$deals.value' }
              }
            }
          ]
        }
      }
    ]);

    // Integrações ativas
    const user = await User.findById(userId);
    const activeIntegrations = Object.entries(user.integrations)
      .filter(([key, integration]) => integration.enabled)
      .map(([key, integration]) => ({
        name: key,
        configured: !!(integration.url && (integration.token || integration.apiKey))
      }));

    // Atividade recente (últimas interações)
    const recentActivity = await Client.aggregate([
      { $match: { owner: userId } },
      { $unwind: '$interactions' },
      { $sort: { 'interactions.date': -1 } },
      { $limit: 10 },
      {
        $project: {
          clientName: '$name',
          clientId: '$_id',
          interaction: '$interactions'
        }
      }
    ]);

    // Clientes por período (para gráfico)
    const clientsOverTime = await Client.aggregate([
      { $match: { owner: userId, createdAt: { $gte: periodDate } } },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$createdAt'
            }
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id': 1 } }
    ]);

    res.json({
      success: true,
      data: {
        clients: {
          total: clientStats[0]?.total[0]?.count || 0,
          recent: clientStats[0]?.recent[0]?.count || 0,
          byStatus: clientStats[0]?.byStatus || [],
          bySource: clientStats[0]?.bySource || [],
          overTime: clientsOverTime
        },
        deals: {
          total: {
            count: dealStats[0]?.total[0]?.count || 0,
            value: dealStats[0]?.total[0]?.totalValue || 0
          },
          won: {
            count: dealStats[0]?.won[0]?.count || 0,
            value: dealStats[0]?.won[0]?.totalValue || 0
          },
          open: {
            count: dealStats[0]?.open[0]?.count || 0,
            value: dealStats[0]?.open[0]?.totalValue || 0
          },
          recent: {
            count: dealStats[0]?.recent[0]?.count || 0,
            value: dealStats[0]?.recent[0]?.totalValue || 0
          }
        },
        integrations: {
          active: activeIntegrations.filter(i => i.configured).length,
          total: activeIntegrations.length,
          list: activeIntegrations
        },
        recentActivity,
        user: {
          plan: user.plan,
          planExpiry: user.planExpiry,
          isPlanActive: user.isPlanActive(),
          limits: user.getPlanLimits()
        }
      }
    });

  } catch (error) {
    console.error('Erro ao obter estatísticas do dashboard:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
});

// Métricas de performance
router.get('/performance', async (req, res) => {
  try {
    const userId = req.user._id;
    const { period = '30' } = req.query;
    
    const periodDate = new Date();
    periodDate.setDate(periodDate.getDate() - parseInt(period));

    // Dados de performance básicos
    const performanceData = {
      responseTime: Math.floor(Math.random() * 500) + 100, // ms
      uptime: 99.9,
      throughput: Math.floor(Math.random() * 1000) + 500,
      errorRate: Math.random() * 2,
      activeUsers: Math.floor(Math.random() * 100) + 50,
      systemLoad: Math.random() * 80 + 10
    };

    res.json({
      success: true,
      data: performanceData
    });
  } catch (error) {
    console.error('Erro ao buscar dados de performance:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
});

router.get('/metrics', async (req, res) => {
  try {
    const userId = req.user._id;
    const { period = '30' } = req.query;
    
    const periodDate = new Date();
    periodDate.setDate(periodDate.getDate() - parseInt(period));

    // Taxa de conversão (leads para customers)
    const conversionRate = await Client.aggregate([
      { $match: { owner: userId } },
      {
        $group: {
          _id: null,
          totalLeads: {
            $sum: { $cond: [{ $eq: ['$status', 'lead'] }, 1, 0] }
          },
          totalCustomers: {
            $sum: { $cond: [{ $eq: ['$status', 'customer'] }, 1, 0] }
          }
        }
      }
    ]);

    // Tempo médio de resposta (baseado em interações)
    const responseTime = await Client.aggregate([
      { $match: { owner: userId } },
      { $unwind: '$interactions' },
      { $match: { 'interactions.date': { $gte: periodDate } } },
      {
        $group: {
          _id: '$_id',
          interactions: { $push: '$interactions.date' }
        }
      },
      {
        $project: {
          avgResponseTime: {
            $avg: {
              $map: {
                input: { $range: [1, { $size: '$interactions' }] },
                as: 'i',
                in: {
                  $subtract: [
                    { $arrayElemAt: ['$interactions', '$$i'] },
                    { $arrayElemAt: ['$interactions', { $subtract: ['$$i', 1] }] }
                  ]
                }
              }
            }
          }
        }
      },
      {
        $group: {
          _id: null,
          avgResponseTime: { $avg: '$avgResponseTime' }
        }
      }
    ]);

    // Valor médio de deals
    const avgDealValue = await Client.aggregate([
      { $match: { owner: userId } },
      { $unwind: '$deals' },
      { $match: { 'deals.status': 'won' } },
      {
        $group: {
          _id: null,
          avgValue: { $avg: '$deals.value' },
          totalDeals: { $sum: 1 }
        }
      }
    ]);

    // Clientes mais ativos (mais interações)
    const topClients = await Client.aggregate([
      { $match: { owner: userId } },
      {
        $project: {
          name: 1,
          email: 1,
          phone: 1,
          status: 1,
          interactionCount: { $size: '$interactions' },
          totalDealsValue: {
            $sum: {
              $map: {
                input: { $filter: { input: '$deals', cond: { $eq: ['$$this.status', 'won'] } } },
                as: 'deal',
                in: '$$deal.value'
              }
            }
          }
        }
      },
      { $sort: { interactionCount: -1 } },
      { $limit: 5 }
    ]);

    res.json({
      success: true,
      data: {
        conversionRate: {
          leads: conversionRate[0]?.totalLeads || 0,
          customers: conversionRate[0]?.totalCustomers || 0,
          rate: conversionRate[0]?.totalLeads > 0 
            ? ((conversionRate[0]?.totalCustomers || 0) / conversionRate[0].totalLeads * 100).toFixed(2)
            : 0
        },
        avgResponseTime: {
          milliseconds: responseTime[0]?.avgResponseTime || 0,
          hours: responseTime[0]?.avgResponseTime 
            ? (responseTime[0].avgResponseTime / (1000 * 60 * 60)).toFixed(2)
            : 0
        },
        avgDealValue: {
          value: avgDealValue[0]?.avgValue || 0,
          totalDeals: avgDealValue[0]?.totalDeals || 0
        },
        topClients
      }
    });

  } catch (error) {
    console.error('Erro ao obter métricas:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
});

// Relatório de vendas
router.get('/sales-report', async (req, res) => {
  try {
    const userId = req.user._id;
    const { startDate, endDate, groupBy = 'day' } = req.query;
    
    let matchCondition = { owner: userId };
    
    if (startDate && endDate) {
      matchCondition['deals.createdAt'] = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    const groupFormat = {
      day: '%Y-%m-%d',
      week: '%Y-%U',
      month: '%Y-%m',
      year: '%Y'
    };

    const salesReport = await Client.aggregate([
      { $match: { owner: userId } },
      { $unwind: '$deals' },
      { $match: matchCondition },
      {
        $group: {
          _id: {
            period: {
              $dateToString: {
                format: groupFormat[groupBy] || groupFormat.day,
                date: '$deals.createdAt'
              }
            },
            status: '$deals.status'
          },
          count: { $sum: 1 },
          totalValue: { $sum: '$deals.value' }
        }
      },
      {
        $group: {
          _id: '$_id.period',
          deals: {
            $push: {
              status: '$_id.status',
              count: '$count',
              totalValue: '$totalValue'
            }
          }
        }
      },
      { $sort: { '_id': 1 } }
    ]);

    res.json({
      success: true,
      data: salesReport
    });

  } catch (error) {
    console.error('Erro ao gerar relatório de vendas:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
});

// Alertas e notificações
router.get('/alerts', async (req, res) => {
  try {
    const userId = req.user._id;
    const user = await User.findById(userId);
    const alerts = [];

    // Verificar expiração do plano
    const daysUntilExpiry = Math.ceil((user.planExpiry - new Date()) / (1000 * 60 * 60 * 24));
    if (daysUntilExpiry <= 7 && daysUntilExpiry > 0) {
      alerts.push({
        type: 'warning',
        title: 'Plano expirando',
        message: `Seu plano expira em ${daysUntilExpiry} dias`,
        action: 'upgrade'
      });
    } else if (daysUntilExpiry <= 0) {
      alerts.push({
        type: 'error',
        title: 'Plano expirado',
        message: 'Seu plano expirou. Renove para continuar usando todos os recursos',
        action: 'renew'
      });
    }

    // Verificar limites do plano
    const clientCount = await Client.countDocuments({ owner: userId });
    const planLimits = user.getPlanLimits();
    
    if (planLimits.clients !== -1 && clientCount >= planLimits.clients * 0.9) {
      alerts.push({
        type: 'warning',
        title: 'Limite de clientes',
        message: `Você está próximo do limite de clientes (${clientCount}/${planLimits.clients})`,
        action: 'upgrade'
      });
    }

    // Verificar integrações não configuradas
    const unconfiguredIntegrations = Object.entries(user.integrations)
      .filter(([key, integration]) => integration.enabled && !(integration.url && (integration.token || integration.apiKey)))
      .map(([key]) => key);
    
    if (unconfiguredIntegrations.length > 0) {
      alerts.push({
        type: 'info',
        title: 'Integrações pendentes',
        message: `Configure as integrações: ${unconfiguredIntegrations.join(', ')}`,
        action: 'configure'
      });
    }

    // Clientes sem interação recente
    const inactiveClients = await Client.countDocuments({
      owner: userId,
      lastContact: { $lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
      status: { $in: ['lead', 'prospect'] }
    });

    if (inactiveClients > 0) {
      alerts.push({
        type: 'info',
        title: 'Clientes inativos',
        message: `${inactiveClients} clientes sem contato há mais de 30 dias`,
        action: 'follow-up'
      });
    }

    res.json({
      success: true,
      data: alerts
    });

  } catch (error) {
    console.error('Erro ao obter alertas:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
});

module.exports = router;