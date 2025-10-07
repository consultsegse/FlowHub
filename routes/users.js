const express = require('express');
const User = require('../models/User');
const { authenticateToken } = require('./auth');
const { body, validationResult } = require('express-validator');

const router = express.Router();

// Aplicar autenticação em todas as rotas
router.use(authenticateToken);

// Obter perfil do usuário
router.get('/profile', async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Usuário não encontrado'
      });
    }

    res.json({
      success: true,
      data: {
        ...user.toObject(),
        isPlanActive: user.isPlanActive(),
        planLimits: user.getPlanLimits()
      }
    });

  } catch (error) {
    console.error('Erro ao obter perfil:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
});

// Atualizar perfil do usuário
router.put('/profile', [
  body('name').optional().trim().isLength({ min: 2 }).withMessage('Nome deve ter pelo menos 2 caracteres'),
  body('email').optional().isEmail().normalizeEmail().withMessage('Email inválido'),
  body('company.name').optional().trim().isLength({ min: 2 }).withMessage('Nome da empresa deve ter pelo menos 2 caracteres'),
  body('company.phone').optional().trim().isLength({ min: 10 }).withMessage('Telefone inválido')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Dados inválidos',
        errors: errors.array()
      });
    }

    const { name, email, company, settings } = req.body;
    const updateData = {};

    if (name) updateData.name = name;
    if (email) {
      // Verificar se email já está em uso por outro usuário
      const existingUser = await User.findOne({ 
        email, 
        _id: { $ne: req.user._id } 
      });
      
      if (existingUser) {
        return res.status(400).json({
          success: false,
          message: 'Email já está em uso'
        });
      }
      
      updateData.email = email;
    }
    if (company) updateData.company = { ...req.user.company, ...company };
    if (settings) updateData.settings = { ...req.user.settings, ...settings };

    const user = await User.findByIdAndUpdate(
      req.user._id,
      updateData,
      { new: true, runValidators: true }
    ).select('-password');

    res.json({
      success: true,
      message: 'Perfil atualizado com sucesso',
      data: user
    });

  } catch (error) {
    console.error('Erro ao atualizar perfil:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
});

// Alterar senha
router.put('/change-password', [
  body('currentPassword').notEmpty().withMessage('Senha atual é obrigatória'),
  body('newPassword').isLength({ min: 6 }).withMessage('Nova senha deve ter pelo menos 6 caracteres')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Dados inválidos',
        errors: errors.array()
      });
    }

    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id);

    // Verificar senha atual
    const isCurrentPasswordValid = await user.comparePassword(currentPassword);
    if (!isCurrentPasswordValid) {
      return res.status(400).json({
        success: false,
        message: 'Senha atual incorreta'
      });
    }

    // Atualizar senha
    user.password = newPassword;
    await user.save();

    res.json({
      success: true,
      message: 'Senha alterada com sucesso'
    });

  } catch (error) {
    console.error('Erro ao alterar senha:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
});

// Obter configurações do usuário
router.get('/settings', async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('settings integrations plan planExpiry');
    
    res.json({
      success: true,
      data: {
        settings: user.settings,
        integrations: user.integrations,
        plan: {
          current: user.plan,
          expiry: user.planExpiry,
          isActive: user.isPlanActive(),
          limits: user.getPlanLimits()
        }
      }
    });

  } catch (error) {
    console.error('Erro ao obter configurações:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
});

// Atualizar configurações do usuário
router.put('/settings', async (req, res) => {
  try {
    const { notifications, theme, language } = req.body;
    const updateData = {};

    if (typeof notifications === 'boolean') {
      updateData['settings.notifications'] = notifications;
    }
    
    if (theme && ['light', 'dark'].includes(theme)) {
      updateData['settings.theme'] = theme;
    }
    
    if (language) {
      updateData['settings.language'] = language;
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      updateData,
      { new: true }
    ).select('settings');

    res.json({
      success: true,
      message: 'Configurações atualizadas com sucesso',
      data: user.settings
    });

  } catch (error) {
    console.error('Erro ao atualizar configurações:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
});

// Obter informações do plano
router.get('/plan', async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('plan planExpiry');
    
    const planInfo = {
      current: user.plan,
      expiry: user.planExpiry,
      isActive: user.isPlanActive(),
      limits: user.getPlanLimits(),
      daysRemaining: Math.ceil((user.planExpiry - new Date()) / (1000 * 60 * 60 * 24))
    };

    // Informações dos planos disponíveis
    const availablePlans = {
      free: {
        name: 'Gratuito',
        price: 0,
        features: ['10 clientes', '2 integrações', '1.000 mensagens/mês', '100MB storage']
      },
      basic: {
        name: 'Básico',
        price: 29.90,
        features: ['50 clientes', '4 integrações', '5.000 mensagens/mês', '500MB storage']
      },
      premium: {
        name: 'Premium',
        price: 79.90,
        features: ['200 clientes', '6 integrações', '20.000 mensagens/mês', '2GB storage']
      },
      enterprise: {
        name: 'Enterprise',
        price: 199.90,
        features: ['Clientes ilimitados', 'Todas as integrações', 'Mensagens ilimitadas', 'Storage ilimitado']
      }
    };

    res.json({
      success: true,
      data: {
        current: planInfo,
        available: availablePlans
      }
    });

  } catch (error) {
    console.error('Erro ao obter informações do plano:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
});

// Solicitar upgrade de plano (simulação)
router.post('/plan/upgrade', [
  body('plan').isIn(['basic', 'premium', 'enterprise']).withMessage('Plano inválido')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Dados inválidos',
        errors: errors.array()
      });
    }

    const { plan } = req.body;
    
    // Aqui você integraria com um gateway de pagamento
    // Por enquanto, vamos simular o upgrade
    
    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        plan,
        planExpiry: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 dias
      },
      { new: true }
    ).select('-password');

    res.json({
      success: true,
      message: 'Plano atualizado com sucesso',
      data: {
        plan: user.plan,
        planExpiry: user.planExpiry,
        limits: user.getPlanLimits()
      }
    });

  } catch (error) {
    console.error('Erro ao fazer upgrade do plano:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
});

// Desativar conta
router.delete('/account', [
  body('password').notEmpty().withMessage('Senha é obrigatória para desativar a conta')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Dados inválidos',
        errors: errors.array()
      });
    }

    const { password } = req.body;
    const user = await User.findById(req.user._id);

    // Verificar senha
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(400).json({
        success: false,
        message: 'Senha incorreta'
      });
    }

    // Desativar conta (não deletar, apenas marcar como inativa)
    await User.findByIdAndUpdate(req.user._id, { isActive: false });

    res.json({
      success: true,
      message: 'Conta desativada com sucesso'
    });

  } catch (error) {
    console.error('Erro ao desativar conta:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
});

// Estatísticas de uso do usuário
router.get('/usage-stats', async (req, res) => {
  try {
    const Client = require('../models/Client');
    
    const stats = {
      clients: await Client.countDocuments({ owner: req.user._id }),
      integrations: Object.values(req.user.integrations).filter(i => i.enabled).length,
      // Aqui você adicionaria outras métricas como mensagens enviadas, storage usado, etc.
    };

    const limits = req.user.getPlanLimits();

    res.json({
      success: true,
      data: {
        usage: stats,
        limits,
        percentages: {
          clients: limits.clients === -1 ? 0 : (stats.clients / limits.clients * 100),
          integrations: limits.integrations === -1 ? 0 : (stats.integrations / limits.integrations * 100)
        }
      }
    });

  } catch (error) {
    console.error('Erro ao obter estatísticas de uso:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
});

module.exports = router;