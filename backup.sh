#!/bin/bash

# Script de Backup Automatizado - SaaS Automation Platform
# Autor: SaaS Automation Team
# Versão: 1.0.0

set -e

# Configurações
BACKUP_DIR="/var/backups/saas-automation"
DATE=$(date +%Y%m%d_%H%M%S)
RETENTION_DAYS=30

# Cores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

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
    echo "║              SaaS Automation Platform Backup                ║"
    echo "║                                                              ║"
    echo "╚══════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
}

# Verificar se Docker está rodando
check_docker() {
    if ! docker info > /dev/null 2>&1; then
        error "Docker não está rodando!"
    fi
    log "Docker está funcionando"
}

# Criar diretório de backup
create_backup_dir() {
    log "Criando diretório de backup..."
    sudo mkdir -p "$BACKUP_DIR/$DATE"
    sudo chown $USER:$USER "$BACKUP_DIR/$DATE"
    log "Diretório criado: $BACKUP_DIR/$DATE"
}

# Backup do MongoDB
backup_mongodb() {
    log "Iniciando backup do MongoDB..."
    
    # Verificar se container está rodando
    if ! docker-compose ps mongodb | grep -q "Up"; then
        error "Container MongoDB não está rodando!"
    fi
    
    # Fazer backup
    docker-compose exec -T mongodb mongodump \
        --host localhost:27017 \
        --username admin \
        --password "$MONGO_ROOT_PASSWORD" \
        --authenticationDatabase admin \
        --db saas_automation \
        --out /tmp/backup
    
    # Copiar backup do container
    docker cp $(docker-compose ps -q mongodb):/tmp/backup "$BACKUP_DIR/$DATE/mongodb"
    
    # Comprimir backup
    cd "$BACKUP_DIR/$DATE"
    tar -czf mongodb_backup_$DATE.tar.gz mongodb/
    rm -rf mongodb/
    
    log "✅ Backup do MongoDB concluído"
}

# Backup do Redis
backup_redis() {
    log "Iniciando backup do Redis..."
    
    # Verificar se container está rodando
    if ! docker-compose ps redis | grep -q "Up"; then
        error "Container Redis não está rodando!"
    fi
    
    # Fazer backup
    docker-compose exec -T redis redis-cli --rdb /tmp/dump.rdb
    docker cp $(docker-compose ps -q redis):/tmp/dump.rdb "$BACKUP_DIR/$DATE/redis_backup_$DATE.rdb"
    
    log "✅ Backup do Redis concluído"
}

# Backup dos uploads
backup_uploads() {
    log "Iniciando backup dos uploads..."
    
    if [ -d "./uploads" ]; then
        cd "$BACKUP_DIR/$DATE"
        tar -czf uploads_backup_$DATE.tar.gz -C "$(pwd)" uploads/
        log "✅ Backup dos uploads concluído"
    else
        warn "Diretório uploads não encontrado"
    fi
}

# Backup dos logs
backup_logs() {
    log "Iniciando backup dos logs..."
    
    if [ -d "./logs" ]; then
        cd "$BACKUP_DIR/$DATE"
        tar -czf logs_backup_$DATE.tar.gz -C "$(pwd)" logs/
        log "✅ Backup dos logs concluído"
    else
        warn "Diretório logs não encontrado"
    fi
}

# Backup das configurações
backup_configs() {
    log "Iniciando backup das configurações..."
    
    cd "$BACKUP_DIR/$DATE"
    
    # Backup do .env
    if [ -f ".env" ]; then
        cp .env env_backup_$DATE
        log "✅ Backup do .env concluído"
    fi
    
    # Backup do docker-compose.yml
    if [ -f "docker-compose.yml" ]; then
        cp docker-compose.yml docker-compose_backup_$DATE.yml
        log "✅ Backup do docker-compose.yml concluído"
    fi
    
    # Backup das configurações do nginx
    if [ -d "./nginx" ]; then
        tar -czf nginx_backup_$DATE.tar.gz nginx/
        log "✅ Backup das configurações nginx concluído"
    fi
}

# Backup completo do código fonte
backup_source_code() {
    log "Iniciando backup do código fonte..."
    
    cd "$BACKUP_DIR/$DATE"
    
    # Excluir node_modules e outros arquivos desnecessários
    tar -czf source_code_backup_$DATE.tar.gz \
        --exclude='node_modules' \
        --exclude='.git' \
        --exclude='uploads' \
        --exclude='logs' \
        --exclude='*.log' \
        -C "$(pwd)" .
    
    log "✅ Backup do código fonte concluído"
}

# Criar manifesto do backup
create_manifest() {
    log "Criando manifesto do backup..."
    
    cat > "$BACKUP_DIR/$DATE/backup_manifest.txt" << EOF
SaaS Automation Platform - Backup Manifest
==========================================

Data do Backup: $(date)
Versão: 1.0.0
Tipo: Backup Completo

Arquivos incluídos:
- mongodb_backup_$DATE.tar.gz (Banco de dados MongoDB)
- redis_backup_$DATE.rdb (Cache Redis)
- uploads_backup_$DATE.tar.gz (Arquivos de upload)
- logs_backup_$DATE.tar.gz (Logs da aplicação)
- env_backup_$DATE (Configurações de ambiente)
- docker-compose_backup_$DATE.yml (Configuração Docker)
- nginx_backup_$DATE.tar.gz (Configurações Nginx)
- source_code_backup_$DATE.tar.gz (Código fonte)

Instruções de Restauração:
1. Extrair arquivos no diretório da aplicação
2. Restaurar banco de dados: mongorestore
3. Restaurar Redis: copiar dump.rdb
4. Restaurar configurações e reiniciar serviços

Contato: suporte@seudominio.com
EOF
    
    log "✅ Manifesto criado"
}

# Calcular tamanho do backup
calculate_backup_size() {
    BACKUP_SIZE=$(du -sh "$BACKUP_DIR/$DATE" | cut -f1)
    log "Tamanho total do backup: $BACKUP_SIZE"
}

# Limpar backups antigos
cleanup_old_backups() {
    log "Limpando backups antigos (mais de $RETENTION_DAYS dias)..."
    
    find "$BACKUP_DIR" -type d -name "20*" -mtime +$RETENTION_DAYS -exec rm -rf {} \; 2>/dev/null || true
    
    REMAINING_BACKUPS=$(find "$BACKUP_DIR" -type d -name "20*" | wc -l)
    log "Backups restantes: $REMAINING_BACKUPS"
}

# Verificar integridade do backup
verify_backup() {
    log "Verificando integridade do backup..."
    
    cd "$BACKUP_DIR/$DATE"
    
    # Verificar se todos os arquivos esperados existem
    EXPECTED_FILES=(
        "mongodb_backup_$DATE.tar.gz"
        "redis_backup_$DATE.rdb"
        "backup_manifest.txt"
    )
    
    for file in "${EXPECTED_FILES[@]}"; do
        if [ -f "$file" ]; then
            log "✅ $file - OK"
        else
            error "❌ $file - FALTANDO"
        fi
    done
    
    # Verificar integridade dos arquivos tar.gz
    for file in *.tar.gz; do
        if [ -f "$file" ]; then
            if tar -tzf "$file" > /dev/null 2>&1; then
                log "✅ $file - Integridade OK"
            else
                error "❌ $file - Arquivo corrompido"
            fi
        fi
    done
}

# Enviar notificação (opcional)
send_notification() {
    if [ ! -z "$WEBHOOK_URL" ]; then
        log "Enviando notificação..."
        
        curl -X POST "$WEBHOOK_URL" \
            -H "Content-Type: application/json" \
            -d "{
                \"text\": \"✅ Backup da SaaS Automation Platform concluído com sucesso!\",
                \"attachments\": [{
                    \"color\": \"good\",
                    \"fields\": [{
                        \"title\": \"Data\",
                        \"value\": \"$(date)\",
                        \"short\": true
                    }, {
                        \"title\": \"Tamanho\",
                        \"value\": \"$BACKUP_SIZE\",
                        \"short\": true
                    }, {
                        \"title\": \"Local\",
                        \"value\": \"$BACKUP_DIR/$DATE\",
                        \"short\": false
                    }]
                }]
            }" > /dev/null 2>&1
        
        log "✅ Notificação enviada"
    fi
}

# Mostrar resumo
show_summary() {
    echo -e "${GREEN}"
    echo "╔══════════════════════════════════════════════════════════════╗"
    echo "║                                                              ║"
    echo "║              🎉 BACKUP CONCLUÍDO COM SUCESSO! 🎉            ║"
    echo "║                                                              ║"
    echo "╚══════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
    
    echo -e "${BLUE}Resumo do Backup:${NC}"
    echo "• Data: $(date)"
    echo "• Local: $BACKUP_DIR/$DATE"
    echo "• Tamanho: $BACKUP_SIZE"
    echo ""
    
    echo -e "${BLUE}Arquivos criados:${NC}"
    ls -la "$BACKUP_DIR/$DATE"
    echo ""
    
    echo -e "${YELLOW}Para restaurar o backup:${NC}"
    echo "1. ./restore.sh $DATE"
    echo "2. Ou siga as instruções no backup_manifest.txt"
}

# Função principal
main() {
    show_banner
    
    # Carregar variáveis de ambiente
    if [ -f ".env" ]; then
        source .env
    else
        warn "Arquivo .env não encontrado"
    fi
    
    check_docker
    create_backup_dir
    
    # Executar backups
    backup_mongodb
    backup_redis
    backup_uploads
    backup_logs
    backup_configs
    backup_source_code
    
    create_manifest
    calculate_backup_size
    verify_backup
    cleanup_old_backups
    send_notification
    show_summary
    
    log "Backup concluído com sucesso!"
}

# Verificar argumentos
case "${1:-}" in
    --help|-h)
        echo "Uso: $0 [opções]"
        echo ""
        echo "Opções:"
        echo "  --help, -h     Mostrar esta ajuda"
        echo "  --verify       Apenas verificar integridade dos backups"
        echo "  --cleanup      Apenas limpar backups antigos"
        echo ""
        echo "Variáveis de ambiente:"
        echo "  BACKUP_DIR     Diretório de backup (padrão: /var/backups/saas-automation)"
        echo "  RETENTION_DAYS Dias para manter backups (padrão: 30)"
        echo "  WEBHOOK_URL    URL para notificações (opcional)"
        exit 0
        ;;
    --verify)
        if [ -z "$2" ]; then
            error "Especifique a data do backup (formato: YYYYMMDD_HHMMSS)"
        fi
        DATE="$2"
        verify_backup
        exit 0
        ;;
    --cleanup)
        cleanup_old_backups
        exit 0
        ;;
esac

# Executar backup
main "$@"