// Script de inicialização do MongoDB para SaaS Automation Platform

// Conectar ao banco de dados
db = db.getSiblingDB('saas_automation');

// Criar usuário para a aplicação
db.createUser({
  user: 'saas_user',
  pwd: 'saas_password_123',
  roles: [
    {
      role: 'readWrite',
      db: 'saas_automation'
    }
  ]
});

// Criar índices para otimização
db.users.createIndex({ email: 1 }, { unique: true });
db.users.createIndex({ 'plan.expiresAt': 1 });
db.users.createIndex({ createdAt: 1 });

db.clients.createIndex({ userId: 1 });
db.clients.createIndex({ email: 1 });
db.clients.createIndex({ phone: 1 });
db.clients.createIndex({ status: 1 });
db.clients.createIndex({ createdAt: 1 });
db.clients.createIndex({ lastContact: 1 });

// Criar coleções iniciais
db.createCollection('users');
db.createCollection('clients');
db.createCollection('integrations');
db.createCollection('logs');

print('MongoDB inicializado com sucesso para SaaS Automation Platform');