const express = require('express');
const Client = require('../models/Client');
const { authenticateToken } = require('./auth');
const { body, validationResult } = require('express-validator');

const router = express.Router();

// Aplicar autenticação em todas as rotas
router.use(authenticateToken);

// Validações
const validateClient = [
  body('name').trim().isLength({ min: 2 }).withMessage('Nome deve ter pelo menos 2 caracteres'),
  body('phone').notEmpty().withMessage('Telefone é obrigatório'),
  body('email').optional().isEmail().withMessage('Email inválido')
];

// Listar clientes
router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 10, status, search, sortBy = 'createdAt', sortOrder = 'desc' } = req.query;
    
    const query = { owner: req.user._id };
    
    // Filtros
    if (status) {
      query.status = status;
    }
    
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
        { company: { $regex: search, $options: 'i' } }
      ];
    }

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: { [sortBy]: sortOrder === 'desc' ? -1 : 1 },
      populate: {
        path: 'owner',
        select: 'name email'
      }
    };

    const clients = await Client.paginate(query, options);

    res.json({
      success: true,
      data: clients.docs,
      pagination: {
        currentPage: clients.page,
        totalPages: clients.totalPages,
        totalDocs: clients.totalDocs,
        limit: clients.limit,
        hasNextPage: clients.hasNextPage,
        hasPrevPage: clients.hasPrevPage
      }
    });

  } catch (error) {
    console.error('Erro ao listar clientes:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
});

// Obter cliente por ID
router.get('/:id', async (req, res) => {
  try {
    const client = await Client.findOne({
      _id: req.params.id,
      owner: req.user._id
    }).populate('owner', 'name email');

    if (!client) {
      return res.status(404).json({
        success: false,
        message: 'Cliente não encontrado'
      });
    }

    res.json({
      success: true,
      data: client
    });

  } catch (error) {
    console.error('Erro ao obter cliente:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
});

// Criar cliente
router.post('/', validateClient, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Dados inválidos',
        errors: errors.array()
      });
    }

    // Verificar limites do plano
    const clientCount = await Client.countDocuments({ owner: req.user._id });
    const planLimits = req.user.getPlanLimits();
    
    if (planLimits.clients !== -1 && clientCount >= planLimits.clients) {
      return res.status(403).json({
        success: false,
        message: 'Limite de clientes atingido para seu plano'
      });
    }

    const clientData = {
      ...req.body,
      owner: req.user._id
    };

    const client = new Client(clientData);
    await client.save();

    res.status(201).json({
      success: true,
      message: 'Cliente criado com sucesso',
      data: client
    });

  } catch (error) {
    console.error('Erro ao criar cliente:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
});

// Atualizar cliente
router.put('/:id', validateClient, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Dados inválidos',
        errors: errors.array()
      });
    }

    const client = await Client.findOneAndUpdate(
      { _id: req.params.id, owner: req.user._id },
      req.body,
      { new: true, runValidators: true }
    );

    if (!client) {
      return res.status(404).json({
        success: false,
        message: 'Cliente não encontrado'
      });
    }

    res.json({
      success: true,
      message: 'Cliente atualizado com sucesso',
      data: client
    });

  } catch (error) {
    console.error('Erro ao atualizar cliente:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
});

// Deletar cliente
router.delete('/:id', async (req, res) => {
  try {
    const client = await Client.findOneAndDelete({
      _id: req.params.id,
      owner: req.user._id
    });

    if (!client) {
      return res.status(404).json({
        success: false,
        message: 'Cliente não encontrado'
      });
    }

    res.json({
      success: true,
      message: 'Cliente deletado com sucesso'
    });

  } catch (error) {
    console.error('Erro ao deletar cliente:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
});

// Adicionar nota ao cliente
router.post('/:id/notes', async (req, res) => {
  try {
    const { content } = req.body;

    if (!content || content.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Conteúdo da nota é obrigatório'
      });
    }

    const client = await Client.findOne({
      _id: req.params.id,
      owner: req.user._id
    });

    if (!client) {
      return res.status(404).json({
        success: false,
        message: 'Cliente não encontrado'
      });
    }

    client.notes.push({
      content: content.trim(),
      createdBy: req.user._id
    });

    await client.save();

    res.json({
      success: true,
      message: 'Nota adicionada com sucesso',
      data: client.notes[client.notes.length - 1]
    });

  } catch (error) {
    console.error('Erro ao adicionar nota:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
});

// Adicionar interação ao cliente
router.post('/:id/interactions', async (req, res) => {
  try {
    const { type, description, date } = req.body;

    if (!type || !description) {
      return res.status(400).json({
        success: false,
        message: 'Tipo e descrição são obrigatórios'
      });
    }

    const client = await Client.findOne({
      _id: req.params.id,
      owner: req.user._id
    });

    if (!client) {
      return res.status(404).json({
        success: false,
        message: 'Cliente não encontrado'
      });
    }

    client.interactions.push({
      type,
      description,
      date: date || new Date(),
      createdBy: req.user._id
    });

    await client.save();

    res.json({
      success: true,
      message: 'Interação adicionada com sucesso',
      data: client.interactions[client.interactions.length - 1]
    });

  } catch (error) {
    console.error('Erro ao adicionar interação:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
});

// Estatísticas dos clientes
router.get('/stats/overview', async (req, res) => {
  try {
    const stats = await Client.aggregate([
      { $match: { owner: req.user._id } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalDealsValue: {
            $sum: {
              $reduce: {
                input: '$deals',
                initialValue: 0,
                in: {
                  $cond: [
                    { $eq: ['$$this.status', 'won'] },
                    { $add: ['$$value', '$$this.value'] },
                    '$$value'
                  ]
                }
              }
            }
          }
        }
      }
    ]);

    const totalClients = await Client.countDocuments({ owner: req.user._id });
    
    res.json({
      success: true,
      data: {
        totalClients,
        byStatus: stats,
        planLimits: req.user.getPlanLimits()
      }
    });

  } catch (error) {
    console.error('Erro ao obter estatísticas:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
});

module.exports = router;