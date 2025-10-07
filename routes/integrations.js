const express = require('express');
const axios = require('axios');
const User = require('../models/User');
const { authenticateToken } = require('./auth');

const router = express.Router();

// Aplicar autenticação em todas as rotas
router.use(authenticateToken);

// Listar integrações disponíveis
router.get('/', async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    
    const integrations = {
      chatwoot: {
        name: 'Chatwoot',
        description: 'Plataforma de atendimento ao cliente open source',
        enabled: user.integrations.chatwoot.enabled,
        configured: !!(user.integrations.chatwoot.url && user.integrations.chatwoot.token),
        features: ['Chat ao vivo', 'Tickets', 'Relatórios', 'Automação']
      },
      evolution: {
        name: 'Evolution API',
        description: 'API para WhatsApp Business usando Baileys',
        enabled: user.integrations.evolution.enabled,
        configured: !!(user.integrations.evolution.url && user.integrations.evolution.apiKey),
        features: ['WhatsApp Business', 'Mensagens automáticas', 'Webhooks', 'Multi-instância']
      },
      n8n: {
        name: 'N8N',
        description: 'Plataforma de automação de workflows',
        enabled: user.integrations.n8n.enabled,
        configured: !!(user.integrations.n8n.url && user.integrations.n8n.apiKey),
        features: ['Automação de processos', 'Integrações', 'Workflows visuais', 'Triggers']
      },
      typebot: {
        name: 'Typebot',
        description: 'Construtor de chatbots conversacionais',
        enabled: user.integrations.typebot.enabled,
        configured: !!(user.integrations.typebot.url && user.integrations.typebot.token),
        features: ['Chatbots visuais', 'Formulários interativos', 'Coleta de dados', 'Integrações']
      },
      whaticket: {
        name: 'Whaticket',
        description: 'Sistema de tickets para WhatsApp',
        enabled: user.integrations.whaticket.enabled,
        configured: !!(user.integrations.whaticket.url && user.integrations.whaticket.token),
        features: ['Gestão de tickets', 'Atendimento em equipe', 'Relatórios', 'Automação']
      },
      meow: {
        name: 'Meow API',
        description: 'API alternativa para WhatsApp',
        enabled: user.integrations.meow.enabled,
        configured: !!(user.integrations.meow.url && user.integrations.meow.apiKey),
        features: ['WhatsApp API', 'Mensagens em massa', 'Webhooks', 'Gestão de contatos']
      }
    };

    res.json({
      success: true,
      data: integrations,
      planLimits: user.getPlanLimits()
    });

  } catch (error) {
    console.error('Erro ao listar integrações:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
});

// Configurar integração
router.post('/:integration/configure', async (req, res) => {
  try {
    const { integration } = req.params;
    const { url, token, apiKey, accountId, instanceName } = req.body;

    const validIntegrations = ['chatwoot', 'evolution', 'n8n', 'typebot', 'whaticket', 'meow'];
    
    if (!validIntegrations.includes(integration)) {
      return res.status(400).json({
        success: false,
        message: 'Integração inválida'
      });
    }

    const user = await User.findById(req.user._id);
    
    // Verificar limites do plano
    const enabledIntegrations = Object.values(user.integrations).filter(int => int.enabled).length;
    const planLimits = user.getPlanLimits();
    
    if (!user.integrations[integration].enabled && 
        planLimits.integrations !== -1 && 
        enabledIntegrations >= planLimits.integrations) {
      return res.status(403).json({
        success: false,
        message: 'Limite de integrações atingido para seu plano'
      });
    }

    // Testar conexão antes de salvar
    let connectionTest = false;
    try {
      connectionTest = await testIntegrationConnection(integration, { url, token, apiKey });
    } catch (testError) {
      console.error(`Erro ao testar ${integration}:`, testError.message);
    }

    // Atualizar configurações
    const updateData = {};
    updateData[`integrations.${integration}.url`] = url;
    
    if (token) updateData[`integrations.${integration}.token`] = token;
    if (apiKey) updateData[`integrations.${integration}.apiKey`] = apiKey;
    if (accountId) updateData[`integrations.${integration}.accountId`] = accountId;
    if (instanceName) updateData[`integrations.${integration}.instanceName`] = instanceName;

    await User.findByIdAndUpdate(req.user._id, updateData);

    res.json({
      success: true,
      message: 'Integração configurada com sucesso',
      connectionTest: connectionTest ? 'success' : 'failed'
    });

  } catch (error) {
    console.error('Erro ao configurar integração:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
});

// Ativar/desativar integração
router.post('/:integration/toggle', async (req, res) => {
  try {
    const { integration } = req.params;
    const { enabled } = req.body;

    const validIntegrations = ['chatwoot', 'evolution', 'n8n', 'typebot', 'whaticket', 'meow'];
    
    if (!validIntegrations.includes(integration)) {
      return res.status(400).json({
        success: false,
        message: 'Integração inválida'
      });
    }

    const user = await User.findById(req.user._id);
    
    // Se está ativando, verificar limites
    if (enabled && !user.integrations[integration].enabled) {
      const enabledIntegrations = Object.values(user.integrations).filter(int => int.enabled).length;
      const planLimits = user.getPlanLimits();
      
      if (planLimits.integrations !== -1 && enabledIntegrations >= planLimits.integrations) {
        return res.status(403).json({
          success: false,
          message: 'Limite de integrações atingido para seu plano'
        });
      }
    }

    const updateData = {};
    updateData[`integrations.${integration}.enabled`] = enabled;

    await User.findByIdAndUpdate(req.user._id, updateData);

    res.json({
      success: true,
      message: `Integração ${enabled ? 'ativada' : 'desativada'} com sucesso`
    });

  } catch (error) {
    console.error('Erro ao alterar status da integração:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
});

// Testar conexão com integração
router.post('/:integration/test', async (req, res) => {
  try {
    const { integration } = req.params;
    const user = await User.findById(req.user._id);
    
    const integrationConfig = user.integrations[integration];
    
    if (!integrationConfig || !integrationConfig.enabled) {
      return res.status(400).json({
        success: false,
        message: 'Integração não configurada ou desabilitada'
      });
    }

    const result = await testIntegrationConnection(integration, integrationConfig);

    res.json({
      success: true,
      message: 'Conexão testada com sucesso',
      result
    });

  } catch (error) {
    console.error('Erro ao testar integração:', error);
    res.status(500).json({
      success: false,
      message: 'Erro ao testar conexão: ' + error.message
    });
  }
});

// Obter dados da integração
router.get('/:integration/data', async (req, res) => {
  try {
    const { integration } = req.params;
    const user = await User.findById(req.user._id);
    
    const integrationConfig = user.integrations[integration];
    
    if (!integrationConfig || !integrationConfig.enabled) {
      return res.status(400).json({
        success: false,
        message: 'Integração não configurada ou desabilitada'
      });
    }

    const data = await getIntegrationData(integration, integrationConfig);

    res.json({
      success: true,
      data
    });

  } catch (error) {
    console.error('Erro ao obter dados da integração:', error);
    res.status(500).json({
      success: false,
      message: 'Erro ao obter dados: ' + error.message
    });
  }
});

// Função auxiliar para testar conexão
async function testIntegrationConnection(integration, config) {
  const timeout = 5000; // 5 segundos
  
  try {
    switch (integration) {
      case 'chatwoot':
        const chatwootResponse = await axios.get(`${config.url}/api/v1/accounts`, {
          headers: { 'api_access_token': config.token },
          timeout
        });
        return chatwootResponse.status === 200;

      case 'evolution':
        const evolutionResponse = await axios.get(`${config.url}/instance/fetchInstances`, {
          headers: { 'apikey': config.apiKey },
          timeout
        });
        return evolutionResponse.status === 200;

      case 'n8n':
        const n8nResponse = await axios.get(`${config.url}/rest/workflows`, {
          headers: { 'X-N8N-API-KEY': config.apiKey },
          timeout
        });
        return n8nResponse.status === 200;

      case 'typebot':
        const typebotResponse = await axios.get(`${config.url}/api/typebots`, {
          headers: { 'Authorization': `Bearer ${config.token}` },
          timeout
        });
        return typebotResponse.status === 200;

      case 'whaticket':
        const whaticketResponse = await axios.get(`${config.url}/api/auth/refresh`, {
          headers: { 'Authorization': `Bearer ${config.token}` },
          timeout
        });
        return whaticketResponse.status === 200;

      case 'meow':
        const meowResponse = await axios.get(`${config.url}/api/status`, {
          headers: { 'Authorization': `Bearer ${config.apiKey}` },
          timeout
        });
        return meowResponse.status === 200;

      default:
        throw new Error('Integração não suportada');
    }
  } catch (error) {
    throw new Error(`Falha na conexão: ${error.message}`);
  }
}

// Função auxiliar para obter dados da integração
async function getIntegrationData(integration, config) {
  const timeout = 10000; // 10 segundos
  
  try {
    switch (integration) {
      case 'chatwoot':
        const chatwootData = await axios.get(`${config.url}/api/v1/accounts/${config.accountId}/conversations`, {
          headers: { 'api_access_token': config.token },
          timeout,
          params: { status: 'open', page: 1 }
        });
        return {
          conversations: chatwootData.data.data.payload || [],
          total: chatwootData.data.data.meta?.count || 0
        };

      case 'evolution':
        const evolutionData = await axios.get(`${config.url}/instance/fetchInstances`, {
          headers: { 'apikey': config.apiKey },
          timeout
        });
        return {
          instances: evolutionData.data || [],
          total: evolutionData.data?.length || 0
        };

      default:
        return { message: 'Dados não disponíveis para esta integração' };
    }
  } catch (error) {
    throw new Error(`Erro ao obter dados: ${error.message}`);
  }
}

module.exports = router;