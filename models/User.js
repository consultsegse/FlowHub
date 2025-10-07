const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Nome é obrigatório'],
    trim: true,
    maxlength: [100, 'Nome deve ter no máximo 100 caracteres']
  },
  email: {
    type: String,
    required: [true, 'Email é obrigatório'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Email inválido']
  },
  password: {
    type: String,
    required: [true, 'Senha é obrigatória'],
    minlength: [6, 'Senha deve ter no mínimo 6 caracteres']
  },
  role: {
    type: String,
    enum: ['admin', 'user', 'client'],
    default: 'user'
  },
  plan: {
    type: String,
    enum: ['free', 'basic', 'premium', 'enterprise'],
    default: 'free'
  },
  planExpiry: {
    type: Date,
    default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 dias
  },
  company: {
    name: String,
    cnpj: String,
    phone: String,
    address: String
  },
  integrations: {
    chatwoot: {
      enabled: { type: Boolean, default: false },
      url: String,
      token: String,
      accountId: String
    },
    evolution: {
      enabled: { type: Boolean, default: false },
      url: String,
      apiKey: String,
      instanceName: String
    },
    n8n: {
      enabled: { type: Boolean, default: false },
      url: String,
      apiKey: String
    },
    typebot: {
      enabled: { type: Boolean, default: false },
      url: String,
      token: String
    },
    whaticket: {
      enabled: { type: Boolean, default: false },
      url: String,
      token: String
    },
    meow: {
      enabled: { type: Boolean, default: false },
      url: String,
      apiKey: String
    }
  },
  settings: {
    notifications: { type: Boolean, default: true },
    theme: { type: String, enum: ['light', 'dark'], default: 'light' },
    language: { type: String, default: 'pt-BR' }
  },
  lastLogin: Date,
  isActive: { type: Boolean, default: true },
  emailVerified: { type: Boolean, default: false },
  verificationToken: String,
  resetPasswordToken: String,
  resetPasswordExpiry: Date
}, {
  timestamps: true
});

// Middleware para hash da senha antes de salvar
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Método para comparar senhas
userSchema.methods.comparePassword = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Método para verificar se o plano está ativo
userSchema.methods.isPlanActive = function() {
  return this.planExpiry > new Date();
};

// Método para obter limites do plano
userSchema.methods.getPlanLimits = function() {
  const limits = {
    free: {
      clients: 10,
      integrations: 2,
      messages: 1000,
      storage: 100 // MB
    },
    basic: {
      clients: 50,
      integrations: 4,
      messages: 5000,
      storage: 500
    },
    premium: {
      clients: 200,
      integrations: 6,
      messages: 20000,
      storage: 2000
    },
    enterprise: {
      clients: -1, // ilimitado
      integrations: -1,
      messages: -1,
      storage: -1
    }
  };
  
  return limits[this.plan] || limits.free;
};

// Índices para performance
userSchema.index({ email: 1 });
userSchema.index({ plan: 1 });
userSchema.index({ createdAt: -1 });

module.exports = mongoose.model('User', userSchema);