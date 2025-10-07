#!/bin/bash

# Script de Restauração Automatizada - SaaS Automation Platform
# Autor: SaaS Automation Team
# Versão: 1.0.0

set -e

# Configurações
BACKUP_DIR="/var/backups/saas-automation"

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
    echo "║             SaaS Automation Platform Restore                ║"
    echo "║                                                              ║"
    echo "╚══════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
}

# Mostrar ajuda
show_help() {
    echo "Uso: $0 <DATA_BACKUP> [opções]"
    echo ""
    echo "Argumentos:"
    echo "  DATA_BACKUP    Data do backup no formato YYYYMMDD_HHMMSS"
    echo ""
    echo "Opções:"
    echo "  --help, -h           Mostrar esta ajuda"
    echo "  --list               Listar backups disponíveis"
    echo "  --mongodb-only       Restaurar apenas MongoDB"
    echo "  --redis-only         Restaurar apenas Redis"
    echo "  --files-only         Restaurar apenas arquivos"
    echo "  --config-only        Restaurar apenas configurações"
    echo "  --force              Forçar restauração sem confirmação"
    echo ""
    echo "Exemplos:"
    echo "  $0 20231201_143000                    # Restauração completa"
    echo "  $0 20231201_143000 --mongodb-only     # Apenas MongoDB"
    echo "  $0 --list                             # Listar backups"
}

# Listar backups disponíveis
list_backups() {
    log "Backups disponíveis:"
    echo ""
    
    if [ ! -d "$BACKUP_DIR" ]; then
        warn "Diretório de backup não encontrado: $BACKUP_DIR"
        return
    fi
    
    for backup in $(find "$BACKUP_DIR" -type d -name "20*" | sort -r); do
        backup_date=$(basename "$backup")
        backup_size=$(du -sh "$backup" 2>/dev/null | cut -f1 || echo "N/A")
        
        echo -e "${BLUE}📦 $backup_date${NC}"
        echo "   Tamanho: $backup_size"
        echo "   Local: $backup"
        
        # Mostrar manifesto se existir
        if [ -f "$backup/backup_manifest.txt" ]; then
            echo "   Manifesto: ✅"
        else
            echo "   Manifesto: ❌"
        fi
        echo ""
    done
}

# Verificar se backup existe
check_backup_exists() {
    if [ -z "$BACKUP_DATE" ]; then
        error "Data do backup não especificada!"
    fi
    
    BACKUP_PATH="$BACKUP_DIR/$BACKUP_DATE"
    
    if [ ! -d "$BACKUP_PATH" ]; then
        error "Backup não encontrado: $BACKUP_PATH"
    fi
    
    log "Backup encontrado: $BACKUP_PATH"
}

# Verificar integridade do backup
verify_backup_integrity() {
    log "Verificando integridade do backup..."
    
    cd "$BACKUP_PATH"
    
    # Verificar arquivos tar.gz
    for file in *.tar.gz; do
        if [ -f "$file" ]; then
            if tar -tzf "$file" > /dev/null 2>&1; then
                log "✅ $file - Integridade OK"
            else
                error "❌ $file - Arquivo corrompido"
            fi
        fi
    done
    
    log "✅ Integridade do backup verificada"
}

# Confirmar restauração
confirm_restore() {
    if [ "$FORCE_RESTORE" = true ]; then
        return
    fi
    
    echo -e "${YELLOW}"
    echo "⚠️  ATENÇÃO: Esta operação irá substituir os dados atuais!"
    echo "⚠️  Certifique-se de ter um backup dos dados atuais antes de continuar."
    echo -e "${NC}"
    
    read -p "Deseja continuar com a restauração? (digite 'CONFIRMO' para continuar): " confirmation
    
    if [ "$confirmation" != "CONFIRMO" ]; then
        log "Restauração cancelada pelo usuário"
        exit 0
    fi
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

# Restaurar MongoDB
restore_mongodb() {
    log "Restaurando MongoDB..."
    
    cd "$BACKUP_PATH"
    
    if [ ! -f "mongodb_backup_$BACKUP_DATE.tar.gz" ]; then
        warn "Backup do MongoDB não encontrado"
        return
    fi
    
    # Extrair backup
    tar -xzf "mongodb_backup_$BACKUP_DATE.tar.gz"
    
    # Iniciar apenas MongoDB temporariamente
    docker-compose up -d mongodb
    sleep 10
    
    # Restaurar dados
    docker-compose exec -T mongodb mongorestore \
        --host localhost:27017 \
        --username admin \
        --password "$MONGO_ROOT_PASSWORD" \
        --authenticationDatabase admin \
        --db saas_automation \
        --drop \
        /tmp/restore/saas_automation
    
    # Copiar dados para o container
    docker cp mongodb/saas_automation $(docker-compose ps -q mongodb):/tmp/restore/
    
    # Executar restore
    docker-compose exec -T mongodb mongorestore \
        --host localhost:27017 \
        --username admin \
        --password "$MONGO_ROOT_PASSWORD" \
        --authenticationDatabase admin \
        --drop \
        /tmp/restore
    
    # Limpar arquivos temporários
    rm -rf mongodb/
    
    log "✅ MongoDB restaurado com sucesso"
}

# Restaurar Redis
restore_redis() {
    log "Restaurando Redis..."
    
    cd "$BACKUP_PATH"
    
    if [ ! -f "redis_backup_$BACKUP_DATE.rdb" ]; then
        warn "Backup do Redis não encontrado"
        return
    fi
    
    # Iniciar apenas Redis temporariamente
    docker-compose up -d redis
    sleep 5
    
    # Parar Redis para substituir arquivo
    docker-compose stop redis
    
    # Copiar backup para o container
    docker cp "redis_backup_$BACKUP_DATE.rdb" $(docker-compose ps -q redis):/data/dump.rdb
    
    # Reiniciar Redis
    docker-compose start redis
    sleep 5
    
    log "✅ Redis restaurado com sucesso"
}

# Restaurar uploads
restore_uploads() {
    log "Restaurando uploads..."
    
    cd "$BACKUP_PATH"
    
    if [ ! -f "uploads_backup_$BACKUP_DATE.tar.gz" ]; then
        warn "Backup dos uploads não encontrado"
        return
    fi
    
    # Fazer backup dos uploads atuais
    if [ -d "../../uploads" ]; then
        mv ../../uploads ../../uploads_backup_$(date +%Y%m%d_%H%M%S)
        log "Uploads atuais salvos como backup"
    fi
    
    # Restaurar uploads
    cd ../..
    tar -xzf "$BACKUP_PATH/uploads_backup_$BACKUP_DATE.tar.gz"
    
    log "✅ Uploads restaurados com sucesso"
}

# Restaurar logs
restore_logs() {
    log "Restaurando logs..."
    
    cd "$BACKUP_PATH"
    
    if [ ! -f "logs_backup_$BACKUP_DATE.tar.gz" ]; then
        warn "Backup dos logs não encontrado"
        return
    fi
    
    # Fazer backup dos logs atuais
    if [ -d "../../logs" ]; then
        mv ../../logs ../../logs_backup_$(date +%Y%m%d_%H%M%S)
        log "Logs atuais salvos como backup"
    fi
    
    # Restaurar logs
    cd ../..
    tar -xzf "$BACKUP_PATH/logs_backup_$BACKUP_DATE.tar.gz"
    
    log "✅ Logs restaurados com sucesso"
}

# Restaurar configurações
restore_configs() {
    log "Restaurando configurações..."
    
    cd "$BACKUP_PATH"
    
    # Restaurar .env
    if [ -f "env_backup_$BACKUP_DATE" ]; then
        cp "env_backup_$BACKUP_DATE" ../../.env
        log "✅ Arquivo .env restaurado"
    else
        warn "Backup do .env não encontrado"
    fi
    
    # Restaurar docker-compose.yml
    if [ -f "docker-compose_backup_$BACKUP_DATE.yml" ]; then
        cp "docker-compose_backup_$BACKUP_DATE.yml" ../../docker-compose.yml
        log "✅ Arquivo docker-compose.yml restaurado"
    else
        warn "Backup do docker-compose.yml não encontrado"
    fi
    
    # Restaurar configurações nginx
    if [ -f "nginx_backup_$BACKUP_DATE.tar.gz" ]; then
        cd ../..
        tar -xzf "$BACKUP_PATH/nginx_backup_$BACKUP_DATE.tar.gz"
        log "✅ Configurações nginx restauradas"
    else
        warn "Backup das configurações nginx não encontrado"
    fi
}

# Restaurar código fonte
restore_source_code() {
    log "Restaurando código fonte..."
    
    cd "$BACKUP_PATH"
    
    if [ ! -f "source_code_backup_$BACKUP_DATE.tar.gz" ]; then
        warn "Backup do código fonte não encontrado"
        return
    fi
    
    # Fazer backup do código atual
    cd ../..
    tar -czf "source_backup_$(date +%Y%m%d_%H%M%S).tar.gz" \
        --exclude='node_modules' \
        --exclude='.git' \
        --exclude='uploads' \
        --exclude='logs' \
        --exclude='*.log' \
        .
    
    # Restaurar código fonte
    tar -xzf "$BACKUP_PATH/source_code_backup_$BACKUP_DATE.tar.gz"
    
    log "✅ Código fonte restaurado com sucesso"
}

# Iniciar serviços
start_services() {
    log "Iniciando serviços..."
    
    # Rebuild se necessário
    docker-compose build --no-cache
    
    # Iniciar todos os serviços
    docker-compose up -d
    
    # Aguardar inicialização
    log "Aguardando serviços iniciarem..."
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
    sleep 10
    if curl -f http://localhost:3000/api/health > /dev/null 2>&1; then
        log "✅ Backend está funcionando"
    else
        warn "⚠️ Backend pode estar iniciando ainda"
    fi
    
    # Verificar Frontend
    if curl -f http://localhost:80 > /dev/null 2>&1; then
        log "✅ Frontend está funcionando"
    else
        warn "⚠️ Frontend pode estar iniciando ainda"
    fi
}

# Mostrar resumo da restauração
show_summary() {
    echo -e "${GREEN}"
    echo "╔══════════════════════════════════════════════════════════════╗"
    echo "║                                                              ║"
    echo "║            🎉 RESTAURAÇÃO CONCLUÍDA COM SUCESSO! 🎉         ║"
    echo "║                                                              ║"
    echo "╚══════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
    
    echo -e "${BLUE}Resumo da Restauração:${NC}"
    echo "• Backup restaurado: $BACKUP_DATE"
    echo "• Data da restauração: $(date)"
    echo "• Componentes restaurados:"
    
    if [ "$MONGODB_ONLY" = true ] || [ "$FULL_RESTORE" = true ]; then
        echo "  ✅ MongoDB"
    fi
    
    if [ "$REDIS_ONLY" = true ] || [ "$FULL_RESTORE" = true ]; then
        echo "  ✅ Redis"
    fi
    
    if [ "$FILES_ONLY" = true ] || [ "$FULL_RESTORE" = true ]; then
        echo "  ✅ Uploads e Logs"
    fi
    
    if [ "$CONFIG_ONLY" = true ] || [ "$FULL_RESTORE" = true ]; then
        echo "  ✅ Configurações"
    fi
    
    echo ""
    echo -e "${YELLOW}Próximos passos:${NC}"
    echo "• Verificar se todos os serviços estão funcionando"
    echo "• Testar funcionalidades críticas"
    echo "• Verificar integrações externas"
    echo "• Monitorar logs por possíveis erros"
}

# Função principal
main() {
    show_banner
    
    # Carregar variáveis de ambiente
    if [ -f ".env" ]; then
        source .env
    fi
    
    check_backup_exists
    verify_backup_integrity
    confirm_restore
    stop_services
    
    # Executar restauração baseada nas opções
    if [ "$MONGODB_ONLY" = true ]; then
        restore_mongodb
    elif [ "$REDIS_ONLY" = true ]; then
        restore_redis
    elif [ "$FILES_ONLY" = true ]; then
        restore_uploads
        restore_logs
    elif [ "$CONFIG_ONLY" = true ]; then
        restore_configs
    else
        # Restauração completa
        FULL_RESTORE=true
        restore_mongodb
        restore_redis
        restore_uploads
        restore_logs
        restore_configs
    fi
    
    start_services
    show_summary
    
    log "Restauração concluída com sucesso!"
}

# Processar argumentos
MONGODB_ONLY=false
REDIS_ONLY=false
FILES_ONLY=false
CONFIG_ONLY=false
FORCE_RESTORE=false

while [[ $# -gt 0 ]]; do
    case $1 in
        --help|-h)
            show_help
            exit 0
            ;;
        --list)
            list_backups
            exit 0
            ;;
        --mongodb-only)
            MONGODB_ONLY=true
            shift
            ;;
        --redis-only)
            REDIS_ONLY=true
            shift
            ;;
        --files-only)
            FILES_ONLY=true
            shift
            ;;
        --config-only)
            CONFIG_ONLY=true
            shift
            ;;
        --force)
            FORCE_RESTORE=true
            shift
            ;;
        *)
            if [ -z "$BACKUP_DATE" ]; then
                BACKUP_DATE="$1"
            else
                error "Argumento desconhecido: $1"
            fi
            shift
            ;;
    esac
done

# Executar restauração
main "$@"