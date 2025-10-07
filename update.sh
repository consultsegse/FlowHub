#!/bin/bash

# Script de Atualização - SaaS Automation Platform
# Autor: SaaS Automation Team
# Versão: 1.0.0

set -e

# Configurações
BACKUP_DIR="/var/backups/saas-automation"
UPDATE_LOG="/var/log/saas-update.log"
ROLLBACK_ENABLED=true

# Cores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Função para logging
log() {
    local message="[$(date +'%Y-%m-%d %H:%M:%S')] $1"
    echo -e "${GREEN}$message${NC}"
    echo "$message" >> "$UPDATE_LOG"
}

warn() {
    local message="[$(date +'%Y-%m-%d %H:%M:%S')] WARNING: $1"
    echo -e "${YELLOW}$message${NC}"
    echo "$message" >> "$UPDATE_LOG"
}

error() {
    local message="[$(date +'%Y-%m-%d %H:%M:%S')] ERROR: $1"
    echo -e "${RED}$message${NC}"
    echo "$message" >> "$UPDATE_LOG"
    exit 1
}

# Banner
show_banner() {
    echo -e "${BLUE}"
    echo "╔══════════════════════════════════════════════════════════════╗"
    echo "║                                                              ║"
    echo "║             SaaS Automation Platform Update                 ║"
    echo "║                                                              ║"
    echo "╚══════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
}

# Verificar pré-requisitos
check_prerequisites() {
    log "Verificando pré-requisitos..."
    
    # Verificar se é root
    if [[ $EUID -eq 0 ]]; then
        error "Este script não deve ser executado como root!"
    fi
    
    # Verificar Docker
    if ! command -v docker &> /dev/null; then
        error "Docker não está instalado!"
    fi
    
    # Verificar Docker Compose
    if ! command -v docker-compose &> /dev/null; then
        error "Docker Compose não está instalado!"
    fi
    
    # Verificar Git
    if ! command -v git &> /dev/null; then
        error "Git não está instalado!"
    fi
    
    # Verificar se está no diretório correto
    if [ ! -f "docker-compose.yml" ]; then
        error "Execute este script no diretório raiz da aplicação!"
    fi
    
    log "✅ Pré-requisitos verificados"
}

# Verificar versão atual
check_current_version() {
    log "Verificando versão atual..."
    
    if [ -f "VERSION" ]; then
        CURRENT_VERSION=$(cat VERSION)
        log "Versão atual: $CURRENT_VERSION"
    else
        CURRENT_VERSION="unknown"
        warn "Arquivo VERSION não encontrado"
    fi
}

# Verificar atualizações disponíveis
check_updates() {
    log "Verificando atualizações disponíveis..."
    
    # Fetch latest changes
    git fetch origin main
    
    # Check if there are updates
    LOCAL_COMMIT=$(git rev-parse HEAD)
    REMOTE_COMMIT=$(git rev-parse origin/main)
    
    if [ "$LOCAL_COMMIT" = "$REMOTE_COMMIT" ]; then
        log "Sistema já está atualizado!"
        exit 0
    else
        log "Atualizações disponíveis!"
        log "Commit local: $LOCAL_COMMIT"
        log "Commit remoto: $REMOTE_COMMIT"
    fi
}

# Criar backup pré-atualização
create_pre_update_backup() {
    log "Criando backup pré-atualização..."
    
    local backup_date=$(date +%Y%m%d_%H%M%S)
    local backup_path="$BACKUP_DIR/pre_update_$backup_date"
    
    # Executar script de backup
    if [ -f "./backup.sh" ]; then
        ./backup.sh
        log "✅ Backup pré-atualização criado"
    else
        warn "Script de backup não encontrado, criando backup manual..."
        
        mkdir -p "$backup_path"
        
        # Backup das configurações
        cp .env "$backup_path/" 2>/dev/null || true
        cp docker-compose.yml "$backup_path/" 2>/dev/null || true
        
        # Backup dos uploads
        if [ -d "uploads" ]; then
            tar -czf "$backup_path/uploads.tar.gz" uploads/
        fi
        
        log "✅ Backup manual criado em $backup_path"
    fi
    
    BACKUP_PATH="$backup_path"
}

# Parar serviços
stop_services() {
    log "Parando serviços..."
    
    if docker-compose ps | grep -q "Up"; then
        docker-compose down
        log "✅ Serviços parados"
    else
        log "Serviços já estão parados"
    fi
}

# Atualizar código fonte
update_source_code() {
    log "Atualizando código fonte..."
    
    # Stash local changes if any
    if ! git diff-index --quiet HEAD --; then
        warn "Alterações locais detectadas, fazendo stash..."
        git stash push -m "Auto-stash before update $(date)"
    fi
    
    # Pull latest changes
    git pull origin main
    
    # Update submodules if any
    git submodule update --init --recursive
    
    log "✅ Código fonte atualizado"
}

# Verificar mudanças na configuração
check_config_changes() {
    log "Verificando mudanças na configuração..."
    
    # Check if .env.example was updated
    if git diff HEAD~1 HEAD --name-only | grep -q ".env.example"; then
        warn "Arquivo .env.example foi atualizado!"
        warn "Verifique se há novas variáveis de ambiente necessárias"
        
        echo -e "${YELLOW}Novas variáveis em .env.example:${NC}"
        git diff HEAD~1 HEAD .env.example | grep "^+" | grep -v "^+++" || true
    fi
    
    # Check if docker-compose.yml was updated
    if git diff HEAD~1 HEAD --name-only | grep -q "docker-compose.yml"; then
        warn "Arquivo docker-compose.yml foi atualizado!"
        warn "Pode ser necessário recriar os containers"
        RECREATE_CONTAINERS=true
    fi
}

# Atualizar dependências
update_dependencies() {
    log "Atualizando dependências..."
    
    # Backend dependencies
    if [ -f "backend/package.json" ]; then
        if git diff HEAD~1 HEAD --name-only | grep -q "backend/package.json"; then
            log "Dependências do backend foram atualizadas"
            REBUILD_BACKEND=true
        fi
    fi
    
    # Frontend dependencies
    if [ -f "frontend/package.json" ]; then
        if git diff HEAD~1 HEAD --name-only | grep -q "frontend/package.json"; then
            log "Dependências do frontend foram atualizadas"
            REBUILD_FRONTEND=true
        fi
    fi
}

# Executar migrações de banco de dados
run_database_migrations() {
    log "Verificando migrações de banco de dados..."
    
    # Check if there are migration files
    if [ -d "backend/migrations" ]; then
        local migration_files=$(find backend/migrations -name "*.js" -newer VERSION 2>/dev/null | wc -l)
        
        if [ "$migration_files" -gt 0 ]; then
            log "Executando $migration_files migrações..."
            
            # Start only database services
            docker-compose up -d mongodb redis
            sleep 10
            
            # Run migrations
            docker-compose run --rm backend npm run migrate
            
            log "✅ Migrações executadas"
        else
            log "Nenhuma migração nova encontrada"
        fi
    fi
}

# Rebuild containers se necessário
rebuild_containers() {
    log "Verificando necessidade de rebuild dos containers..."
    
    local rebuild_needed=false
    
    # Check if Dockerfiles were updated
    if git diff HEAD~1 HEAD --name-only | grep -q "Dockerfile"; then
        log "Dockerfiles foram atualizados"
        rebuild_needed=true
    fi
    
    # Check if package.json files were updated
    if [ "$REBUILD_BACKEND" = true ] || [ "$REBUILD_FRONTEND" = true ]; then
        rebuild_needed=true
    fi
    
    # Check if docker-compose.yml was updated
    if [ "$RECREATE_CONTAINERS" = true ]; then
        rebuild_needed=true
    fi
    
    if [ "$rebuild_needed" = true ]; then
        log "Fazendo rebuild dos containers..."
        docker-compose build --no-cache
        log "✅ Containers rebuilded"
    else
        log "Rebuild não necessário"
    fi
}

# Iniciar serviços
start_services() {
    log "Iniciando serviços..."
    
    # Start all services
    docker-compose up -d
    
    # Wait for services to be ready
    log "Aguardando serviços iniciarem..."
    sleep 30
    
    # Check services health
    check_services_health
}

# Verificar saúde dos serviços
check_services_health() {
    log "Verificando saúde dos serviços..."
    
    local max_attempts=10
    local attempt=1
    
    while [ $attempt -le $max_attempts ]; do
        log "Tentativa $attempt/$max_attempts..."
        
        local healthy_services=0
        
        # Check MongoDB
        if docker-compose exec -T mongodb mongosh --eval "db.adminCommand('ping')" > /dev/null 2>&1; then
            ((healthy_services++))
        fi
        
        # Check Redis
        if docker-compose exec -T redis redis-cli ping > /dev/null 2>&1; then
            ((healthy_services++))
        fi
        
        # Check Backend
        if curl -f -s http://localhost:3000/api/health > /dev/null 2>&1; then
            ((healthy_services++))
        fi
        
        # Check Frontend
        if curl -f -s http://localhost:80 > /dev/null 2>&1; then
            ((healthy_services++))
        fi
        
        if [ $healthy_services -eq 4 ]; then
            log "✅ Todos os serviços estão saudáveis"
            return 0
        fi
        
        log "Apenas $healthy_services/4 serviços estão saudáveis, aguardando..."
        sleep 10
        ((attempt++))
    done
    
    error "Falha na verificação de saúde dos serviços após $max_attempts tentativas"
}

# Executar testes pós-atualização
run_post_update_tests() {
    log "Executando testes pós-atualização..."
    
    # Test API endpoints
    local api_tests_passed=0
    local total_api_tests=3
    
    # Test health endpoint
    if curl -f -s http://localhost:3000/api/health | grep -q "ok"; then
        ((api_tests_passed++))
        log "✅ Health endpoint OK"
    else
        warn "❌ Health endpoint falhou"
    fi
    
    # Test auth endpoint
    if curl -f -s http://localhost:3000/api/auth/check > /dev/null 2>&1; then
        ((api_tests_passed++))
        log "✅ Auth endpoint OK"
    else
        warn "❌ Auth endpoint falhou"
    fi
    
    # Test database connection
    if curl -f -s http://localhost:3000/api/health/db | grep -q "connected"; then
        ((api_tests_passed++))
        log "✅ Database connection OK"
    else
        warn "❌ Database connection falhou"
    fi
    
    log "Testes da API: $api_tests_passed/$total_api_tests passaram"
    
    if [ $api_tests_passed -lt $total_api_tests ]; then
        warn "Alguns testes falharam, mas a atualização continuará"
    fi
}

# Atualizar versão
update_version() {
    log "Atualizando arquivo de versão..."
    
    local new_version=$(git describe --tags --always)
    echo "$new_version" > VERSION
    
    log "✅ Versão atualizada para: $new_version"
}

# Limpar recursos antigos
cleanup_old_resources() {
    log "Limpando recursos antigos..."
    
    # Remove unused Docker images
    docker image prune -f > /dev/null 2>&1 || true
    
    # Remove unused volumes
    docker volume prune -f > /dev/null 2>&1 || true
    
    # Remove old log files
    find ./logs -name "*.log" -mtime +7 -delete 2>/dev/null || true
    
    log "✅ Limpeza concluída"
}

# Rollback em caso de falha
rollback() {
    error "Falha na atualização, iniciando rollback..."
    
    if [ "$ROLLBACK_ENABLED" = true ] && [ ! -z "$BACKUP_PATH" ]; then
        log "Restaurando backup..."
        
        # Stop services
        docker-compose down
        
        # Restore from backup
        if [ -f "./restore.sh" ]; then
            ./restore.sh "$(basename "$BACKUP_PATH")"
        else
            warn "Script de restore não encontrado, rollback manual necessário"
        fi
        
        log "Rollback concluído"
    else
        warn "Rollback não habilitado ou backup não disponível"
    fi
}

# Enviar notificação de atualização
send_update_notification() {
    local status="$1"
    local message="$2"
    
    if [ ! -z "$WEBHOOK_URL" ]; then
        local color="good"
        if [ "$status" = "error" ]; then
            color="danger"
        elif [ "$status" = "warning" ]; then
            color="warning"
        fi
        
        curl -X POST "$WEBHOOK_URL" \
            -H "Content-Type: application/json" \
            -d "{
                \"text\": \"🔄 SaaS Platform Update\",
                \"attachments\": [{
                    \"color\": \"$color\",
                    \"fields\": [{
                        \"title\": \"Status\",
                        \"value\": \"$status\",
                        \"short\": true
                    }, {
                        \"title\": \"Timestamp\",
                        \"value\": \"$(date)\",
                        \"short\": true
                    }, {
                        \"title\": \"Mensagem\",
                        \"value\": \"$message\",
                        \"short\": false
                    }, {
                        \"title\": \"Versão Anterior\",
                        \"value\": \"$CURRENT_VERSION\",
                        \"short\": true
                    }, {
                        \"title\": \"Nova Versão\",
                        \"value\": \"$(cat VERSION 2>/dev/null || echo 'unknown')\",
                        \"short\": true
                    }]
                }]
            }" > /dev/null 2>&1 || true
    fi
}

# Mostrar resumo da atualização
show_update_summary() {
    local new_version=$(cat VERSION 2>/dev/null || echo "unknown")
    
    echo -e "${GREEN}"
    echo "╔══════════════════════════════════════════════════════════════╗"
    echo "║                                                              ║"
    echo "║            🎉 ATUALIZAÇÃO CONCLUÍDA COM SUCESSO! 🎉         ║"
    echo "║                                                              ║"
    echo "╚══════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
    
    echo -e "${BLUE}Resumo da Atualização:${NC}"
    echo "• Versão anterior: $CURRENT_VERSION"
    echo "• Nova versão: $new_version"
    echo "• Data da atualização: $(date)"
    echo "• Backup criado em: $BACKUP_PATH"
    echo ""
    
    echo -e "${BLUE}Mudanças aplicadas:${NC}"
    git log --oneline HEAD~5..HEAD
    echo ""
    
    echo -e "${YELLOW}Próximos passos:${NC}"
    echo "• Verificar se todas as funcionalidades estão operando corretamente"
    echo "• Monitorar logs por possíveis erros"
    echo "• Testar integrações críticas"
    echo "• Notificar usuários sobre novas funcionalidades (se aplicável)"
}

# Mostrar ajuda
show_help() {
    echo "Uso: $0 [opções]"
    echo ""
    echo "Opções:"
    echo "  --help, -h          Mostrar esta ajuda"
    echo "  --check             Apenas verificar atualizações disponíveis"
    echo "  --force             Forçar atualização mesmo se não houver mudanças"
    echo "  --no-backup         Pular criação de backup"
    echo "  --no-rollback       Desabilitar rollback automático"
    echo "  --dry-run           Simular atualização sem aplicar mudanças"
    echo ""
    echo "Variáveis de ambiente:"
    echo "  WEBHOOK_URL         URL do webhook para notificações"
    echo "  BACKUP_DIR          Diretório para backups"
}

# Função principal
main() {
    # Configurar trap para rollback em caso de erro
    trap rollback ERR
    
    show_banner
    
    # Carregar configurações
    if [ -f ".env" ]; then
        source .env
    fi
    
    # Criar log de atualização
    sudo mkdir -p "$(dirname "$UPDATE_LOG")"
    sudo touch "$UPDATE_LOG"
    sudo chown $USER:$USER "$UPDATE_LOG"
    
    log "Iniciando processo de atualização..."
    
    check_prerequisites
    check_current_version
    check_updates
    
    if [ "$DRY_RUN" != true ]; then
        if [ "$NO_BACKUP" != true ]; then
            create_pre_update_backup
        fi
        
        stop_services
        update_source_code
        check_config_changes
        update_dependencies
        run_database_migrations
        rebuild_containers
        start_services
        run_post_update_tests
        update_version
        cleanup_old_resources
        
        send_update_notification "success" "Atualização concluída com sucesso"
        show_update_summary
    else
        log "Modo dry-run: simulação concluída"
    fi
    
    log "Atualização concluída com sucesso!"
}

# Processar argumentos
CHECK_ONLY=false
FORCE_UPDATE=false
NO_BACKUP=false
NO_ROLLBACK=false
DRY_RUN=false

while [[ $# -gt 0 ]]; do
    case $1 in
        --help|-h)
            show_help
            exit 0
            ;;
        --check)
            CHECK_ONLY=true
            shift
            ;;
        --force)
            FORCE_UPDATE=true
            shift
            ;;
        --no-backup)
            NO_BACKUP=true
            shift
            ;;
        --no-rollback)
            ROLLBACK_ENABLED=false
            shift
            ;;
        --dry-run)
            DRY_RUN=true
            shift
            ;;
        *)
            error "Argumento desconhecido: $1"
            ;;
    esac
done

# Executar apenas verificação se solicitado
if [ "$CHECK_ONLY" = true ]; then
    check_prerequisites
    check_current_version
    check_updates
    exit 0
fi

# Executar atualização
main "$@"