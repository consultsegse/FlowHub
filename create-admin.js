const mongoose = require('mongoose');
const User = require('./models/User');
require('dotenv').config();

async function createSuperAdmin() {
  try {
    // Conectar ao MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/saas_automation');
    console.log('Conectado ao MongoDB');

    // Dados do super admin
    const adminData = {
      name: 'Super Admin',
      email: 'admin@saas-platform.com',
      password: 'admin123456',
      role: 'admin',
      plan: 'enterprise',
      planExpiry: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 ano
      emailVerified: true,
      isActive: true,
      company: {
        name: 'SaaS Platform Admin',
        phone: '(11) 99999-9999'
      }
    };

    // Verificar se já existe um admin
    const existingAdmin = await User.findOne({ email: adminData.email });
    if (existingAdmin) {
      console.log('❌ Super admin já existe com este email!');
      console.log('📧 Email:', adminData.email);
      process.exit(1);
    }

    // Criar o super admin
    const admin = new User(adminData);
    await admin.save();

    console.log('✅ Super admin criado com sucesso!');
    console.log('📧 Email:', adminData.email);
    console.log('🔑 Senha:', adminData.password);
    console.log('👤 Role:', adminData.role);
    console.log('📦 Plano:', adminData.plan);
    console.log('');
    console.log('🌐 Acesse: http://localhost:3001');
    console.log('');
    console.log('⚠️  IMPORTANTE: Altere a senha após o primeiro login!');

  } catch (error) {
    console.error('❌ Erro ao criar super admin:', error.message);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

// Executar se chamado diretamente
if (require.main === module) {
  createSuperAdmin();
}

module.exports = createSuperAdmin;