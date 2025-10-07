# Dockerfile para o backend da aplicação SaaS
FROM node:18-alpine

# Definir diretório de trabalho
WORKDIR /app

# Copiar arquivos de dependências do backend
COPY backend/package*.json ./

# Instalar dependências
RUN npm install --only=production

# Copiar código fonte
COPY . .

# Criar diretório para uploads
RUN mkdir -p /app/uploads

# Expor porta
EXPOSE 3000

# Comando de inicialização
CMD ["npm", "start"]