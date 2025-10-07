#!/bin/bash

# Script de Monitoramento - SaaS Automation Platform
# Autor: SaaS Automation Team
# Versão: 1.0.0

set -e

# Configurações
ALERT_EMAIL=""
WEBHOOK_URL=""
LOG_FILE="/var/log/saas-monitor.log"
CHECK_INTERVAL=60  # segundos
MAX_CPU_USAGE=80   # porcentagem
MAX_MEMORY_USAGE=80 # porcentagem
MAX_DISK_USAGE=85  # porcentagem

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
    echo "$message" >> "$LOG_FILE"
}

warn() {
    local message="[$(date +'%Y-%m-%d %H:%M:%S')] WARNING: $1"
    echo -e "${YELLOW}$message${NC}"
    echo "$message" >> "$LOG_FILE"
}

error() {
    local message="[$(date +'%Y-%m-%d %H:%M:%S')] ERROR: $1"
    echo -e "${RED}$message${NC}"
    echo "$message" >> "$LOG_FILE"
}

# Banner
show_banner() {
    echo -e "${BLUE}"
    echo "╔══════════════════════════════════════════════════════════════╗"
    echo "║                                                              ║"
    echo "║            SaaS Automation Platform Monitor                 ║"
    echo "║                                                              ║"
    echo "╚══════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
}

# Verificar se Docker está rodando
check_docker() {
    if ! docker info > /dev/null 2>&1; then
        error "Docker não está rodando!"
        send_alert "CRITICAL" "Docker não está rodando no servidor"
        return 1
    fi
    return 0
}

# Verificar status dos containers
check_containers() {
    log "Verificando status dos containers..."
    
    local containers=("mongodb" "redis" "backend" "frontend")
    local failed_containers=()
    
    for container in "${containers[@]}"; do
        if ! docker-compose ps "$container" | grep -q "Up"; then
            error "Container $container não está rodando!"
            failed_containers+=("$container")
        else
            log "✅ Container $container está rodando"
        fi
    done
    
    if [ ${#failed_containers[@]} -gt 0 ]; then
        send_alert "HIGH" "Containers não estão rodando: ${failed_containers[*]}"
        return 1
    fi
    
    return 0
}

# Verificar saúde dos serviços
check_services_health() {
    log "Verificando saúde dos serviços..."
    
    local failed_services=()
    
    # Verificar MongoDB
    if ! docker-compose exec -T mongodb mongosh --eval "db.adminCommand('ping')" > /dev/null 2>&1; then
        error "MongoDB não está respondendo!"
        failed_services+=("MongoDB")
    else
        log "✅ MongoDB está saudável"
    fi
    
    # Verificar Redis
    if ! docker-compose exec -T redis redis-cli ping > /dev/null 2>&1; then
        error "Redis não está respondendo!"
        failed_services+=("Redis")
    else
        log "✅ Redis está saudável"
    fi
    
    # Verificar Backend API
    if ! curl -f -s http://localhost:3000/api/health > /dev/null 2>&1; then
        error "Backend API não está respondendo!"
        failed_services+=("Backend API")
    else
        log "✅ Backend API está saudável"
    fi
    
    # Verificar Frontend
    if ! curl -f -s http://localhost:80 > /dev/null 2>&1; then
        error "Frontend não está respondendo!"
        failed_services+=("Frontend")
    else
        log "✅ Frontend está saudável"
    fi
    
    if [ ${#failed_services[@]} -gt 0 ]; then
        send_alert "HIGH" "Serviços não estão saudáveis: ${failed_services[*]}"
        return 1
    fi
    
    return 0
}

# Verificar uso de recursos
check_resource_usage() {
    log "Verificando uso de recursos..."
    
    # CPU Usage
    local cpu_usage=$(top -bn1 | grep "Cpu(s)" | awk '{print $2}' | awk -F'%' '{print $1}')
    cpu_usage=${cpu_usage%.*}  # Remove decimal
    
    if [ "$cpu_usage" -gt "$MAX_CPU_USAGE" ]; then
        warn "Alto uso de CPU: ${cpu_usage}%"
        send_alert "MEDIUM" "Alto uso de CPU detectado: ${cpu_usage}%"
    else
        log "✅ Uso de CPU normal: ${cpu_usage}%"
    fi
    
    # Memory Usage
    local memory_info=$(free | grep Mem)
    local total_memory=$(echo $memory_info | awk '{print $2}')
    local used_memory=$(echo $memory_info | awk '{print $3}')
    local memory_usage=$((used_memory * 100 / total_memory))
    
    if [ "$memory_usage" -gt "$MAX_MEMORY_USAGE" ]; then
        warn "Alto uso de memória: ${memory_usage}%"
        send_alert "MEDIUM" "Alto uso de memória detectado: ${memory_usage}%"
    else
        log "✅ Uso de memória normal: ${memory_usage}%"
    fi
    
    # Disk Usage
    local disk_usage=$(df / | tail -1 | awk '{print $5}' | sed 's/%//')
    
    if [ "$disk_usage" -gt "$MAX_DISK_USAGE" ]; then
        warn "Alto uso de disco: ${disk_usage}%"
        send_alert "MEDIUM" "Alto uso de disco detectado: ${disk_usage}%"
    else
        log "✅ Uso de disco normal: ${disk_usage}%"
    fi
}

# Verificar logs de erro
check_error_logs() {
    log "Verificando logs de erro..."
    
    # Verificar logs do backend
    local backend_errors=$(docker-compose logs backend --since="5m" 2>/dev/null | grep -i "error\|exception\|fatal" | wc -l)
    
    if [ "$backend_errors" -gt 5 ]; then
        warn "Muitos erros no backend: $backend_errors erros nos últimos 5 minutos"
        send_alert "MEDIUM" "Alto número de erros no backend: $backend_errors erros"
    fi
    
    # Verificar logs do MongoDB
    local mongo_errors=$(docker-compose logs mongodb --since="5m" 2>/dev/null | grep -i "error\|exception\|fatal" | wc -l)
    
    if [ "$mongo_errors" -gt 3 ]; then
        warn "Erros no MongoDB: $mongo_errors erros nos últimos 5 minutos"
        send_alert "MEDIUM" "Erros detectados no MongoDB: $mongo_errors erros"
    fi
}

# Verificar conectividade de rede
check_network_connectivity() {
    log "Verificando conectividade de rede..."
    
    # Verificar conectividade externa
    if ! ping -c 1 8.8.8.8 > /dev/null 2>&1; then
        error "Sem conectividade com a internet!"
        send_alert "HIGH" "Servidor sem conectividade com a internet"
        return 1
    fi
    
    # Verificar conectividade entre containers
    if ! docker-compose exec -T backend ping -c 1 mongodb > /dev/null 2>&1; then
        error "Backend não consegue conectar ao MongoDB!"
        send_alert "HIGH" "Problema de conectividade entre Backend e MongoDB"
        return 1
    fi
    
    if ! docker-compose exec -T backend ping -c 1 redis > /dev/null 2>&1; then
        error "Backend não consegue conectar ao Redis!"
        send_alert "HIGH" "Problema de conectividade entre Backend e Redis"
        return 1
    fi
    
    log "✅ Conectividade de rede OK"
    return 0
}

# Verificar espaço em disco
check_disk_space() {
    log "Verificando espaço em disco..."
    
    # Verificar diretório de uploads
    if [ -d "./uploads" ]; then
        local uploads_size=$(du -sh ./uploads | cut -f1)
        log "Tamanho do diretório uploads: $uploads_size"
    fi
    
    # Verificar diretório de logs
    if [ -d "./logs" ]; then
        local logs_size=$(du -sh ./logs | cut -f1)
        log "Tamanho do diretório logs: $logs_size"
        
        # Limpar logs antigos se necessário
        find ./logs -name "*.log" -mtime +30 -delete 2>/dev/null || true
    fi
    
    # Verificar volumes do Docker
    local docker_volumes_size=$(docker system df | grep "Local Volumes" | awk '{print $3}')
    log "Tamanho dos volumes Docker: $docker_volumes_size"
}

# Verificar certificados SSL
check_ssl_certificates() {
    if [ -f "nginx/ssl/fullchain.pem" ]; then
        log "Verificando certificados SSL..."
        
        local cert_expiry=$(openssl x509 -in nginx/ssl/fullchain.pem -noout -enddate | cut -d= -f2)
        local cert_expiry_epoch=$(date -d "$cert_expiry" +%s)
        local current_epoch=$(date +%s)
        local days_until_expiry=$(( (cert_expiry_epoch - current_epoch) / 86400 ))
        
        if [ "$days_until_expiry" -lt 30 ]; then
            warn "Certificado SSL expira em $days_until_expiry dias!"
            send_alert "MEDIUM" "Certificado SSL expira em $days_until_expiry dias"
        else
            log "✅ Certificado SSL válido por $days_until_expiry dias"
        fi
    fi
}

# Verificar performance da aplicação
check_application_performance() {
    log "Verificando performance da aplicação..."
    
    # Verificar tempo de resposta da API
    local api_response_time=$(curl -o /dev/null -s -w '%{time_total}' http://localhost:3000/api/health)
    local api_response_ms=$(echo "$api_response_time * 1000" | bc)
    
    if (( $(echo "$api_response_time > 2.0" | bc -l) )); then
        warn "API com tempo de resposta alto: ${api_response_ms}ms"
        send_alert "LOW" "API com tempo de resposta alto: ${api_response_ms}ms"
    else
        log "✅ Tempo de resposta da API: ${api_response_ms}ms"
    fi
    
    # Verificar tempo de resposta do frontend
    local frontend_response_time=$(curl -o /dev/null -s -w '%{time_total}' http://localhost:80)
    local frontend_response_ms=$(echo "$frontend_response_time * 1000" | bc)
    
    if (( $(echo "$frontend_response_time > 3.0" | bc -l) )); then
        warn "Frontend com tempo de resposta alto: ${frontend_response_ms}ms"
    else
        log "✅ Tempo de resposta do frontend: ${frontend_response_ms}ms"
    fi
}

# Enviar alerta
send_alert() {
    local severity="$1"
    local message="$2"
    local timestamp=$(date +'%Y-%m-%d %H:%M:%S')
    
    # Enviar por email se configurado
    if [ ! -z "$ALERT_EMAIL" ]; then
        echo "[$severity] $message - $timestamp" | mail -s "SaaS Platform Alert" "$ALERT_EMAIL" 2>/dev/null || true
    fi
    
    # Enviar por webhook se configurado
    if [ ! -z "$WEBHOOK_URL" ]; then
        local color="good"
        case "$severity" in
            "CRITICAL") color="danger" ;;
            "HIGH") color="warning" ;;
            "MEDIUM") color="warning" ;;
            "LOW") color="good" ;;
        esac
        
        curl -X POST "$WEBHOOK_URL" \
            -H "Content-Type: application/json" \
            -d "{
                \"text\": \"🚨 SaaS Platform Alert\",
                \"attachments\": [{
                    \"color\": \"$color\",
                    \"fields\": [{
                        \"title\": \"Severidade\",
                        \"value\": \"$severity\",
                        \"short\": true
                    }, {
                        \"title\": \"Timestamp\",
                        \"value\": \"$timestamp\",
                        \"short\": true
                    }, {
                        \"title\": \"Mensagem\",
                        \"value\": \"$message\",
                        \"short\": false
                    }]
                }]
            }" > /dev/null 2>&1 || true
    fi
}

# Gerar relatório de status
generate_status_report() {
    local report_file="/tmp/saas_status_report_$(date +%Y%m%d_%H%M%S).txt"
    
    cat > "$report_file" << EOF
SaaS Automation Platform - Status Report
========================================

Data: $(date)
Servidor: $(hostname)
Uptime: $(uptime)

CONTAINERS:
$(docker-compose ps)

RECURSOS DO SISTEMA:
CPU: $(top -bn1 | grep "Cpu(s)" | awk '{print $2}')
Memória: $(free -h | grep Mem)
Disco: $(df -h /)

LOGS RECENTES (últimas 10 linhas):
$(tail -10 "$LOG_FILE" 2>/dev/null || echo "Nenhum log encontrado")

VOLUMES DOCKER:
$(docker system df)

PROCESSOS TOP:
$(ps aux --sort=-%cpu | head -10)

CONECTIVIDADE:
$(ping -c 3 8.8.8.8 2>/dev/null || echo "Sem conectividade externa")
EOF
    
    echo "$report_file"
}

# Executar verificação completa
run_full_check() {
    log "Iniciando verificação completa do sistema..."
    
    local checks_passed=0
    local total_checks=8
    
    check_docker && ((checks_passed++))
    check_containers && ((checks_passed++))
    check_services_health && ((checks_passed++))
    check_resource_usage && ((checks_passed++))
    check_error_logs && ((checks_passed++))
    check_network_connectivity && ((checks_passed++))
    check_disk_space && ((checks_passed++))
    check_ssl_certificates && ((checks_passed++))
    check_application_performance
    
    log "Verificação completa finalizada: $checks_passed/$total_checks verificações passaram"
    
    if [ "$checks_passed" -eq "$total_checks" ]; then
        log "✅ Sistema está saudável!"
        return 0
    else
        warn "⚠️ Sistema apresenta problemas!"
        return 1
    fi
}

# Modo de monitoramento contínuo
continuous_monitoring() {
    log "Iniciando monitoramento contínuo (intervalo: ${CHECK_INTERVAL}s)"
    
    while true; do
        run_full_check
        sleep "$CHECK_INTERVAL"
    done
}

# Mostrar ajuda
show_help() {
    echo "Uso: $0 [opções]"
    echo ""
    echo "Opções:"
    echo "  --help, -h          Mostrar esta ajuda"
    echo "  --check             Executar verificação única"
    echo "  --monitor           Monitoramento contínuo"
    echo "  --report            Gerar relatório de status"
    echo "  --containers        Verificar apenas containers"
    echo "  --services          Verificar apenas serviços"
    echo "  --resources         Verificar apenas recursos"
    echo "  --logs              Verificar apenas logs"
    echo "  --network           Verificar apenas rede"
    echo "  --ssl               Verificar apenas SSL"
    echo "  --performance       Verificar apenas performance"
    echo ""
    echo "Variáveis de ambiente:"
    echo "  ALERT_EMAIL         Email para alertas"
    echo "  WEBHOOK_URL         URL do webhook para alertas"
    echo "  CHECK_INTERVAL      Intervalo entre verificações (segundos)"
    echo "  MAX_CPU_USAGE       Limite de uso de CPU (%)"
    echo "  MAX_MEMORY_USAGE    Limite de uso de memória (%)"
    echo "  MAX_DISK_USAGE      Limite de uso de disco (%)"
}

# Função principal
main() {
    # Carregar configurações do .env se existir
    if [ -f ".env" ]; then
        source .env
    fi
    
    # Criar diretório de log se não existir
    sudo mkdir -p "$(dirname "$LOG_FILE")"
    sudo touch "$LOG_FILE"
    sudo chown $USER:$USER "$LOG_FILE"
    
    case "${1:-}" in
        --help|-h)
            show_help
            exit 0
            ;;
        --check)
            show_banner
            run_full_check
            ;;
        --monitor)
            show_banner
            continuous_monitoring
            ;;
        --report)
            show_banner
            local report=$(generate_status_report)
            log "Relatório gerado: $report"
            cat "$report"
            ;;
        --containers)
            check_containers
            ;;
        --services)
            check_services_health
            ;;
        --resources)
            check_resource_usage
            ;;
        --logs)
            check_error_logs
            ;;
        --network)
            check_network_connectivity
            ;;
        --ssl)
            check_ssl_certificates
            ;;
        --performance)
            check_application_performance
            ;;
        *)
            show_banner
            run_full_check
            ;;
    esac
}

# Executar script
main "$@"