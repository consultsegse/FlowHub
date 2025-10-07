# FlowHub

Uma plataforma completa que unifica todas as ferramentas de automação e redes sociais (Chatwoot, Evolution, N8N, Typebot, Whaticket, Meow) em uma única solução com CRM integrado.

## 🚀 Funcionalidades

### Core Features
- **Dashboard Unificado**: Interface moderna para gerenciar todas as ferramentas
- **CRM Completo**: Gestão de clientes, negócios e interações
- **Sistema de Autenticação**: Login/registro seguro com JWT
- **Planos de Assinatura**: Sistema de planos (Free, Basic, Pro, Premium)
- **Integrações**: Conecte-se com todas as ferramentas de automação

### Integrações Suportadas
- **Chatwoot**: Atendimento ao cliente
- **Evolution API**: WhatsApp Business API
- **N8N**: Automação de workflows
- **Typebot**: Chatbots conversacionais
- **Whaticket**: Sistema de tickets
- **Meow (Wuzapi)**: API WhatsApp alternativa

### Recursos Técnicos
- **Backend**: Node.js + Express + MongoDB
- **Frontend**: React + Tailwind CSS
- **Containerização**: Docker + Docker Compose
- **Cache**: Redis
- **Segurança**: Helmet, Rate Limiting, CORS
- **Monitoramento**: Health checks e logs

## 📋 Pré-requisitos

- Docker e Docker Compose
- Node.js 18+ (para desenvolvimento)
- MongoDB (containerizado)
- Redis (containerizado)

## 🛠️ Instalação

### 1. Clone o repositório
```bash
git clone <repository-url>
cd flowhub
```

### 2. Configurar variáveis de ambiente
```bash
# Copiar arquivo de exemplo
cp .env.example .env

# Editar configurações
nano .env
```

### 3. Executar com Docker Compose
```bash
# Desenvolvimento
docker-compose up -d

# Produção
docker-compose --profile production up -d
```

### 4. Verificar instalação
```bash
# Backend health check
curl http://localhost:3000/api/health

# Frontend
curl http://localhost:80
```

## 🔧 Configuração

### Variáveis de Ambiente Principais

```env
# Servidor
NODE_ENV=production
PORT=3000
FRONTEND_URL=https://seu-dominio.com

# Banco de Dados
MONGODB_URI=mongodb://user:pass@mongodb:27017/saas_automation
REDIS_URL=redis://:password@redis:6379

# JWT
JWT_SECRET=sua-chave-secreta
JWT_EXPIRES_IN=7d

# Integrações
CHATWOOT_URL=https://chatwoot.seu-dominio.com
EVOLUTION_URL=https://evolution.seu-dominio.com
N8N_URL=https://n8n.seu-dominio.com
TYPEBOT_URL=https://typebot.seu-dominio.com
WHATICKET_URL=https://whaticket.seu-dominio.com
MEOW_URL=https://meow.seu-dominio.com
```

### Configuração das Integrações

1. **Chatwoot**
   - Configure a URL e API key
   - Webhook para sincronização de contatos

2. **Evolution API**
   - Configure instância WhatsApp
   - Webhook para mensagens

3. **N8N**
   - Configure workflows de automação
   - API key para execução

4. **Typebot**
   - Configure chatbots
   - Integração com CRM

5. **Whaticket**
   - Sistema de tickets
   - Sincronização de atendimentos

6. **Meow (Wuzapi)**
   - API WhatsApp alternativa
   - Backup para Evolution

## 🏗️ Arquitetura

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   Backend API   │    │   Database      │
│   (React)       │◄──►│   (Node.js)     │◄──►│   (MongoDB)     │
│   Port: 80      │    │   Port: 3000    │    │   Port: 27017   │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                                │
                                ▼
                       ┌─────────────────┐
                       │   Cache         │
                       │   (Redis)       │
                       │   Port: 6379    │
                       └─────────────────┘
                                │
                                ▼
                       ┌─────────────────┐
                       │   Integrations  │
                       │   (External)    │
                       └─────────────────┘
```

## 📊 Estrutura do Projeto

```
flowhub/
├── backend/
│   ├── models/          # Modelos do banco de dados
│   ├── routes/          # Rotas da API
│   ├── middleware/      # Middlewares
│   ├── utils/           # Utilitários
│   └── server.js        # Servidor principal
├── frontend/
│   ├── src/
│   │   ├── components/  # Componentes React
│   │   ├── pages/       # Páginas
│   │   ├── contexts/    # Contextos React
│   │   └── utils/       # Utilitários
│   └── public/          # Arquivos públicos
├── docker-compose.yml   # Orquestração
├── Dockerfile          # Container backend
└── README.md           # Documentação
```

## 🔐 Segurança

- **Autenticação JWT**: Tokens seguros com expiração
- **Rate Limiting**: Proteção contra ataques
- **CORS**: Configuração de origens permitidas
- **Helmet**: Headers de segurança
- **Validação**: Sanitização de dados de entrada
- **HTTPS**: SSL/TLS em produção

## 📈 Monitoramento

### Health Checks
```bash
# Backend
GET /api/health

# Métricas
GET /api/metrics
```

### Logs
- Logs estruturados em JSON
- Níveis: error, warn, info, debug
- Rotação automática de logs

## 🚀 Deploy em Produção

### 1. Configurar domínio e SSL
```bash
# Configurar certificados SSL
mkdir -p nginx/ssl
# Copiar certificados para nginx/ssl/
```

### 2. Configurar variáveis de produção
```bash
cp .env.production .env
# Editar com dados reais
```

### 3. Deploy
```bash
docker-compose --profile production up -d
```

### 4. Backup
```bash
# Backup MongoDB
docker exec saas-mongodb mongodump --out /backup

# Backup Redis
docker exec saas-redis redis-cli BGSAVE
```

## 🔄 Desenvolvimento

### Executar localmente
```bash
# Backend
npm install
npm run dev

# Frontend
cd frontend
npm install
npm start
```

### Testes
```bash
# Backend
npm test

# Frontend
cd frontend
npm test
```

## 📝 API Documentation

### Autenticação
- `POST /api/auth/register` - Registrar usuário
- `POST /api/auth/login` - Login
- `GET /api/auth/verify` - Verificar token

### Clientes (CRM)
- `GET /api/clients` - Listar clientes
- `POST /api/clients` - Criar cliente
- `GET /api/clients/:id` - Obter cliente
- `PUT /api/clients/:id` - Atualizar cliente
- `DELETE /api/clients/:id` - Deletar cliente

### Integrações
- `GET /api/integrations` - Listar integrações
- `POST /api/integrations/:type/configure` - Configurar integração
- `POST /api/integrations/:type/test` - Testar conexão

### Dashboard
- `GET /api/dashboard/stats` - Estatísticas gerais
- `GET /api/dashboard/performance` - Métricas de performance
- `GET /api/dashboard/alerts` - Alertas do sistema

## 🤝 Contribuição

1. Fork o projeto
2. Crie uma branch para sua feature
3. Commit suas mudanças
4. Push para a branch
5. Abra um Pull Request

## 📄 Licença

Este projeto está sob a licença MIT. Veja o arquivo [LICENSE](LICENSE) para mais detalhes.

## 🆘 Suporte

- **Documentação**: [Wiki do projeto]
- **Issues**: [GitHub Issues]
- **Email**: suporte@seudominio.com
- **Discord**: [Link do servidor]

## 🔄 Changelog

### v1.0.0
- ✅ Sistema de autenticação completo
- ✅ CRM com gestão de clientes
- ✅ Dashboard com métricas
- ✅ Integrações com 6 ferramentas
- ✅ Sistema de planos
- ✅ Containerização completa

---

**Desenvolvido com ❤️ para automatizar e simplificar seu negócio digital**