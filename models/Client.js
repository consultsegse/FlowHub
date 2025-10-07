const mongoose = require('mongoose');

const clientSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Nome do cliente é obrigatório'],
    trim: true,
    maxlength: [100, 'Nome deve ter no máximo 100 caracteres']
  },
  email: {
    type: String,
    trim: true,
    lowercase: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Email inválido']
  },
  phone: {
    type: String,
    required: [true, 'Telefone é obrigatório'],
    trim: true
  },
  whatsapp: {
    type: String,
    trim: true
  },
  company: {
    type: String,
    trim: true
  },
  document: {
    type: String, // CPF ou CNPJ
    trim: true
  },
  address: {
    street: String,
    number: String,
    complement: String,
    neighborhood: String,
    city: String,
    state: String,
    zipCode: String,
    country: { type: String, default: 'Brasil' }
  },
  status: {
    type: String,
    enum: ['lead', 'prospect', 'customer', 'inactive'],
    default: 'lead'
  },
  source: {
    type: String,
    enum: ['website', 'whatsapp', 'facebook', 'instagram', 'referral', 'other'],
    default: 'other'
  },
  tags: [{
    type: String,
    trim: true
  }],
  notes: [{
    content: String,
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  interactions: [{
    type: {
      type: String,
      enum: ['call', 'email', 'whatsapp', 'meeting', 'other']
    },
    description: String,
    date: Date,
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  }],
  deals: [{
    title: String,
    value: Number,
    status: {
      type: String,
      enum: ['open', 'won', 'lost'],
      default: 'open'
    },
    probability: {
      type: Number,
      min: 0,
      max: 100,
      default: 50
    },
    expectedCloseDate: Date,
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  integrationData: {
    chatwootContactId: String,
    evolutionContactId: String,
    whaticketContactId: String,
    meowContactId: String
  },
  customFields: [{
    name: String,
    value: mongoose.Schema.Types.Mixed
  }],
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  lastContact: Date,
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Middleware para atualizar lastContact
clientSchema.pre('save', function(next) {
  if (this.isModified('interactions') && this.interactions.length > 0) {
    this.lastContact = new Date();
  }
  next();
});

// Método para calcular valor total de deals
clientSchema.methods.getTotalDealsValue = function() {
  return this.deals.reduce((total, deal) => {
    if (deal.status === 'won') {
      return total + (deal.value || 0);
    }
    return total;
  }, 0);
};

// Método para obter deals em aberto
clientSchema.methods.getOpenDeals = function() {
  return this.deals.filter(deal => deal.status === 'open');
};

// Índices para performance
clientSchema.index({ owner: 1 });
clientSchema.index({ status: 1 });
clientSchema.index({ phone: 1 });
clientSchema.index({ email: 1 });
clientSchema.index({ createdAt: -1 });
clientSchema.index({ lastContact: -1 });

module.exports = mongoose.model('Client', clientSchema);