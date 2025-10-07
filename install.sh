#!/bin/bash

# Script de Instalação Automatizada - SaaS Automation Platform
# Autor: SaaS Automation Team
# Versão: 1.0.0

set -e

# Cores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Função para logging
log() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')] $1${NC}"
}

warn() {
    echo -e "${YELLOW}[$(date +'%Y-%m-%d %H:%M:%S')] WARNING: $1${NC}"
}

error() {
    echo -e "${RED}[$(date +'%Y-%m-%d %H:%M:%S')] ERROR: $1${NC}"
    exit 1
}

# Banner
show_banner() {
    echo -e "${BLUE}"
    echo "╔══════════════════════════════════════════════════════════════╗"
    echo "║                                                              ║"
    echo "║           SaaS Automation Platform Installer                ║"
    echo "║                                                              ║"
    echo "║  Unificando Chatwoot, Evolution, N8N, Typebot,             ║"
    echo "║  Whaticket e Meow em uma única plataforma SaaS             ║"
    echo "║                                                              ║"
    echo "╚══════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
}

# Verificar se é root
check_root() {
    if [[ $EUID -eq 0 ]]; then
        error "Este script não deve ser executado como root!"
    fi
}

# Verificar sistema operacional
check_os() {
    log "Verificando sistema operacional..."
    
    if [[ "$OSTYPE" == "linux-gnu"* ]]; then
        if [ -f /etc/debian_version ]; then
            OS="debian"
            log "Sistema Debian/Ubuntu detectado"
        elif [ -f /etc/redhat-release ]; then
            OS="redhat"
            log "Sistema RedHat/CentOS detectado"
        else
            error "Distribuição Linux não suportada"
        fi
    else
        error "Sistema operacional não suportado. Use Linux (Debian/Ubuntu ou RedHat/CentOS)"
    fi
}

# Verificar dependências
check_dependencies() {
    log "Verificando dependências..."
    
    # Verificar Docker
    if ! command -v docker &> /dev/null; then
        warn "Docker não encontrado. Instalando..."
        install_docker
    else
        log "Docker encontrado: $(docker --version)"
    fi
    
    # Verificar Docker Compose
    if ! command -v docker-compose &> /dev/null; then
        warn "Docker Compose não encontrado. Instalando..."
        install_docker_compose
    else
        log "Docker Compose encontrado: $(docker-compose --version)"
    fi
    
    # Verificar Git
    if ! command -v git &> /dev/null; then
        warn "Git não encontrado. Instalando..."
        install_git
    else
        log "Git encontrado: $(git --version)"
    fi
    
    # Verificar curl
    if ! command -v curl &> /dev/null; then
        warn "curl não encontrado. Instalando..."
        install_curl
    else
        log "curl encontrado: $(curl --version | head -n1)"
    fi
}

# Instalar Docker
install_docker() {
    log "Instalando Docker..."
    
    if [[ "$OS" == "debian" ]]; then
        sudo apt-get update
        sudo apt-get install -y apt-transport-https ca-certificates curl gnupg lsb-release
        curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /usr/share/keyrings/docker-archive-keyring.gpg
        echo "deb [arch=amd64 signed-by=/usr/share/keyrings/docker-archive-keyring.gpg] https://download.docker.com/linux/ubuntu $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
        sudo apt-get update
        sudo apt-get install -y docker-ce docker-ce-cli containerd.io
    elif [[ "$OS" == "redhat" ]]; then
        sudo yum install -y yum-utils
        sudo yum-config-manager --add-repo https://download.docker.com/linux/centos/docker-ce.repo
        sudo yum install -y docker-ce docker-ce-cli containerd.io
    fi
    
    # Adicionar usuário ao grupo docker
    sudo usermod -aG docker $USER
    sudo systemctl enable docker
    sudo systemctl start docker
    
    log "Docker instalado com sucesso!"
}

# Instalar Docker Compose
install_docker_compose() {
    log "Instalando Docker Compose..."
    
    sudo curl -L "https://github.com/docker/compose/releases/download/v2.20.0/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
    sudo chmod +x /usr/local/bin/docker-compose
    
    log "Docker Compose instalado com sucesso!"
}

# Instalar Git
install_git() {
    log "Instalando Git..."
    
    if [[ "$OS" == "debian" ]]; then
        sudo apt-get update
        sudo apt-get install -y git
    elif [[ "$OS" == "redhat" ]]; then
        sudo yum install -y git
    fi
    
    log "Git instalado com sucesso!"
}

# Instalar curl
install_curl() {
    log "Instalando curl..."
    
    if [[ "$OS" == "debian" ]]; then
        sudo apt-get update
        sudo apt-get install -y curl
    elif [[ "$OS" == "redhat" ]]; then
        sudo yum install -y curl
    fi
    
    log "curl instalado com sucesso!"
}

# Configurar firewall
configure_firewall() {
    log "Configurando firewall..."
    
    if command -v ufw &> /dev/null; then
        sudo ufw allow 80/tcp
        sudo ufw allow 443/tcp
        sudo ufw allow 3000/tcp
        log "Firewall UFW configurado"
    elif command -v firewall-cmd &> /dev/null; then
        sudo firewall-cmd --permanent --add-port=80/tcp
        sudo firewall-cmd --permanent --add-port=443/tcp
        sudo firewall-cmd --permanent --add-port=3000/tcp
        sudo firewall-cmd --reload
        log "Firewall firewalld configurado"
    else
        warn "Nenhum firewall detectado. Configure manualmente as portas 80, 443 e 3000"
    fi
}

# Coletar informações do usuário
collect_user_info() {
    log "Coletando informações de configuração..."
    
    echo -e "${BLUE}Por favor, forneça as seguintes informações:${NC}"
    
    # Domínio principal
    read -p "Domínio principal (ex: meudominio.com): " MAIN_DOMAIN
    if [[ -z "$MAIN_DOMAIN" ]]; then
        error "Domínio principal é obrigatório!"
    fi
    
    # Email para SSL
    read -p "Email para certificados SSL: " SSL_EMAIL
    if [[ -z "$SSL_EMAIL" ]]; then
        error "Email é obrigatório!"
    fi
    
    # Senha do MongoDB
    read -s -p "Senha para MongoDB (deixe vazio para gerar automaticamente): " MONGO_PASSWORD
    echo
    if [[ -z "$MONGO_PASSWORD" ]]; then
        MONGO_PASSWORD=$(openssl rand -base64 32)
        log "Senha do MongoDB gerada automaticamente"
    fi
    
    # Senha do Redis
    read -s -p "Senha para Redis (deixe vazio para gerar automaticamente): " REDIS_PASSWORD
    echo
    if [[ -z "$REDIS_PASSWORD" ]]; then
        REDIS_PASSWORD=$(openssl rand -base64 32)
        log "Senha do Redis gerada automaticamente"
    fi
    
    # JWT Secret
    JWT_SECRET=$(openssl rand -base64 64)
    log "JWT Secret gerado automaticamente"
    
    # URLs das integrações
    echo -e "${BLUE}Configure as URLs das integrações (opcional):${NC}"
    read -p "URL do Chatwoot (ex: https://chatwoot.$MAIN_DOMAIN): " CHATWOOT_URL
    read -p "URL do Evolution (ex: https://evolution.$MAIN_DOMAIN): " EVOLUTION_URL
    read -p "URL do N8N (ex: https://n8n.$MAIN_DOMAIN): " N8N_URL
    read -p "URL do Typebot (ex: https://typebot.$MAIN_DOMAIN): " TYPEBOT_URL
    read -p "URL do Whaticket (ex: https://whaticket.$MAIN_DOMAIN): " WHATICKET_URL
    read -p "URL do Meow (ex: https://meow.$MAIN_DOMAIN): " MEOW_URL
    
    # Configurações de email
    echo -e "${BLUE}Configure o SMTP para envio de emails:${NC}"
    read -p "Host SMTP (ex: smtp.gmail.com): " SMTP_HOST
    read -p "Porta SMTP (ex: 587): " SMTP_PORT
    read -p "Usuário SMTP: " SMTP_USER
    read -s -p "Senha SMTP: " SMTP_PASS
    echo
}

# Criar arquivo de configuração
create_env_file() {
    log "Criando arquivo de configuração..."
    
    cat > .env << EOF
# Configurações de Produção - SaaS Automation Platform
NODE_ENV=production
PORT=3000
FRONTEND_URL=https://$MAIN_DOMAIN

# Banco de Dados
MONGO_ROOT_USERNAME=admin
MONGO_ROOT_PASSWORD=$MONGO_PASSWORD
MONGO_DB_NAME=saas_automation
MONGODB_URI=mongodb://admin:$MONGO_PASSWORD@mongodb:27017/saas_automation?authSource=admin

# Redis
REDIS_PASSWORD=$REDIS_PASSWORD
REDIS_URL=redis://:$REDIS_PASSWORD@redis:6379

# JWT
JWT_SECRET=$JWT_SECRET
JWT_EXPIRES_IN=7d

# URLs das Integrações
CHATWOOT_URL=${CHATWOOT_URL:-https://chatwoot.$MAIN_DOMAIN}
EVOLUTION_URL=${EVOLUTION_URL:-https://evolution.$MAIN_DOMAIN}
N8N_URL=${N8N_URL:-https://n8n.$MAIN_DOMAIN}
TYPEBOT_URL=${TYPEBOT_URL:-https://typebot.$MAIN_DOMAIN}
WHATICKET_URL=${WHATICKET_URL:-https://whaticket.$MAIN_DOMAIN}
MEOW_URL=${MEOW_URL:-https://meow.$MAIN_DOMAIN}

# Email
SMTP_HOST=${SMTP_HOST:-smtp.gmail.com}
SMTP_PORT=${SMTP_PORT:-587}
SMTP_USER=$SMTP_USER
SMTP_PASS=$SMTP_PASS

# Upload
MAX_FILE_SIZE=10485760
UPLOAD_PATH=./uploads

# SSL
SSL_EMAIL=$SSL_EMAIL
MAIN_DOMAIN=$MAIN_DOMAIN
EOF
    
    log "Arquivo .env criado com sucesso!"
}

# Instalar aplicação
install_application() {
    log "Instalando SaaS Automation Platform..."
    
    # Criar diretórios necessários
    mkdir -p uploads
    mkdir -p logs
    mkdir -p nginx/ssl
    
    # Definir permissões
    chmod 755 uploads
    chmod 755 logs
    
    # Build e start dos containers
    log "Construindo e iniciando containers..."
    docker-compose build
    docker-compose up -d
    
    # Aguardar containers iniciarem
    log "Aguardando containers iniciarem..."
    sleep 30
    
    # Verificar saúde dos serviços
    check_services_health
}

# Verificar saúde dos serviços
check_services_health() {
    log "Verificando saúde dos serviços..."
    
    # Verificar MongoDB
    if docker-compose exec -T mongodb mongosh --eval "db.adminCommand('ping')" > /dev/null 2>&1; then
        log "✅ MongoDB está funcionando"
    else
        error "❌ MongoDB não está respondendo"
    fi
    
    # Verificar Redis
    if docker-compose exec -T redis redis-cli ping > /dev/null 2>&1; then
        log "✅ Redis está funcionando"
    else
        error "❌ Redis não está respondendo"
    fi
    
    # Verificar Backend
    if curl -f http://localhost:3000/api/health > /dev/null 2>&1; then
        log "✅ Backend está funcionando"
    else
        error "❌ Backend não está respondendo"
    fi
    
    # Verificar Frontend
    if curl -f http://localhost:80 > /dev/null 2>&1; then
        log "✅ Frontend está funcionando"
    else
        error "❌ Frontend não está respondendo"
    fi
}

# Configurar SSL (Let's Encrypt)
setup_ssl() {
    log "Configurando SSL com Let's Encrypt..."
    
    # Instalar certbot
    if [[ "$OS" == "debian" ]]; then
        sudo apt-get update
        sudo apt-get install -y certbot
    elif [[ "$OS" == "redhat" ]]; then
        sudo yum install -y certbot
    fi
    
    # Gerar certificados
    sudo certbot certonly --standalone -d $MAIN_DOMAIN --email $SSL_EMAIL --agree-tos --non-interactive
    
    # Copiar certificados
    sudo cp /etc/letsencrypt/live/$MAIN_DOMAIN/fullchain.pem nginx/ssl/
    sudo cp /etc/letsencrypt/live/$MAIN_DOMAIN/privkey.pem nginx/ssl/
    sudo chown $USER:$USER nginx/ssl/*
    
    log "SSL configurado com sucesso!"
}

# Mostrar informações finais
show_final_info() {
    echo -e "${GREEN}"
    echo "╔══════════════════════════════════════════════════════════════╗"
    echo "║                                                              ║"
    echo "║           🎉 INSTALAÇÃO CONCLUÍDA COM SUCESSO! 🎉           ║"
    echo "║                                                              ║"
    echo "╚══════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
    
    echo -e "${BLUE}Informações de Acesso:${NC}"
    echo "• URL Principal: https://$MAIN_DOMAIN"
    echo "• Backend API: https://$MAIN_DOMAIN/api"
    echo "• Documentação: https://$MAIN_DOMAIN/docs"
    echo ""
    
    echo -e "${BLUE}Credenciais do Banco de Dados:${NC}"
    echo "• MongoDB: admin / $MONGO_PASSWORD"
    echo "• Redis: $REDIS_PASSWORD"
    echo ""
    
    echo -e "${BLUE}Comandos Úteis:${NC}"
    echo "• Ver logs: docker-compose logs -f"
    echo "• Parar serviços: docker-compose down"
    echo "• Reiniciar: docker-compose restart"
    echo "• Backup: ./backup.sh"
    echo ""
    
    echo -e "${YELLOW}IMPORTANTE:${NC}"
    echo "• Salve as credenciais em local seguro"
    echo "• Configure as integrações no painel admin"
    echo "• Faça backup regular dos dados"
    echo "• Monitore os logs regularmente"
    echo ""
    
    echo -e "${GREEN}Suporte: https://github.com/seu-repo/issues${NC}"
}

# Função principal
main() {
    show_banner
    check_root
    check_os
    check_dependencies
    configure_firewall
    collect_user_info
    create_env_file
    install_application
    
    # SSL opcional
    read -p "Deseja configurar SSL automaticamente? (y/n): " SETUP_SSL
    if [[ "$SETUP_SSL" == "y" || "$SETUP_SSL" == "Y" ]]; then
        setup_ssl
    fi
    
    show_final_info
}

# Executar instalação
main "$@"