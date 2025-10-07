import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import {
  UsersIcon,
  CurrencyDollarIcon,
  ChartBarIcon,
  ClockIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  ExclamationTriangleIcon
} from '@heroicons/react/24/outline';
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import axios from 'axios';
import LoadingSpinner from '../../components/UI/LoadingSpinner';

const Dashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [performance, setPerformance] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [statsRes, performanceRes, alertsRes] = await Promise.all([
        axios.get('/dashboard/stats'),
        axios.get('/dashboard/performance'),
        axios.get('/dashboard/alerts')
      ]);

      setStats(statsRes.data.data);
      setPerformance(performanceRes.data.data);
      setAlerts(alertsRes.data.data);
    } catch (error) {
      console.error('Erro ao carregar dados do dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const statCards = [
    {
      name: 'Total de Clientes',
      value: stats?.totalClients || 0,
      change: stats?.clientsChange || 0,
      icon: UsersIcon,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50'
    },
    {
      name: 'Valor Total em Negócios',
      value: `R$ ${(stats?.totalDealsValue || 0).toLocaleString('pt-BR')}`,
      change: stats?.dealsValueChange || 0,
      icon: CurrencyDollarIcon,
      color: 'text-green-600',
      bgColor: 'bg-green-50'
    },
    {
      name: 'Integrações Ativas',
      value: stats?.activeIntegrations || 0,
      change: stats?.integrationsChange || 0,
      icon: ChartBarIcon,
      color: 'text-purple-600',
      bgColor: 'bg-purple-50'
    },
    {
      name: 'Tempo Médio de Resposta',
      value: `${stats?.avgResponseTime || 0}min`,
      change: stats?.responseTimeChange || 0,
      icon: ClockIcon,
      color: 'text-orange-600',
      bgColor: 'bg-orange-50'
    }
  ];

  const clientsOverTimeData = stats?.clientsOverTime || [];
  const integrationStatusData = [
    { name: 'Chatwoot', value: stats?.integrations?.chatwoot ? 1 : 0, color: '#3B82F6' },
    { name: 'Evolution', value: stats?.integrations?.evolution ? 1 : 0, color: '#10B981' },
    { name: 'N8N', value: stats?.integrations?.n8n ? 1 : 0, color: '#8B5CF6' },
    { name: 'Typebot', value: stats?.integrations?.typebot ? 1 : 0, color: '#F59E0B' },
    { name: 'Whaticket', value: stats?.integrations?.whaticket ? 1 : 0, color: '#EF4444' },
    { name: 'Meow', value: stats?.integrations?.meow ? 1 : 0, color: '#06B6D4' }
  ];

  return (
    <div className="px-4 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">
          Bem-vindo de volta, {user?.name}!
        </h1>
        <p className="mt-1 text-sm text-gray-600">
          Aqui está um resumo da sua plataforma de automação
        </p>
      </div>

      {/* Alertas */}
      {alerts.length > 0 && (
        <div className="mb-8">
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <div className="flex">
              <ExclamationTriangleIcon className="h-5 w-5 text-yellow-400" />
              <div className="ml-3">
                <h3 className="text-sm font-medium text-yellow-800">
                  Alertas importantes
                </h3>
                <div className="mt-2 text-sm text-yellow-700">
                  <ul className="list-disc list-inside space-y-1">
                    {alerts.map((alert, index) => (
                      <li key={index}>{alert.message}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cards de estatísticas */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 mb-8">
        {statCards.map((item) => {
          const Icon = item.icon;
          const isPositive = item.change >= 0;
          
          return (
            <div key={item.name} className="card">
              <div className="flex items-center">
                <div className={`flex-shrink-0 p-3 rounded-lg ${item.bgColor}`}>
                  <Icon className={`h-6 w-6 ${item.color}`} />
                </div>
                <div className="ml-4 flex-1">
                  <p className="text-sm font-medium text-gray-600">{item.name}</p>
                  <div className="flex items-baseline">
                    <p className="text-2xl font-semibold text-gray-900">{item.value}</p>
                    {item.change !== 0 && (
                      <div className={`ml-2 flex items-baseline text-sm font-semibold ${
                        isPositive ? 'text-green-600' : 'text-red-600'
                      }`}>
                        {isPositive ? (
                          <ArrowUpIcon className="h-3 w-3 flex-shrink-0 self-center" />
                        ) : (
                          <ArrowDownIcon className="h-3 w-3 flex-shrink-0 self-center" />
                        )}
                        <span className="ml-1">{Math.abs(item.change)}%</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        {/* Gráfico de clientes ao longo do tempo */}
        <div className="card">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Crescimento de Clientes</h3>
            <p className="text-sm text-gray-600">Últimos 30 dias</p>
          </div>
          <div className="p-6">
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={clientsOverTimeData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="clients"
                  stroke="#3B82F6"
                  fill="#3B82F6"
                  fillOpacity={0.1}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Status das integrações */}
        <div className="card">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Status das Integrações</h3>
            <p className="text-sm text-gray-600">Ferramentas conectadas</p>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-2 gap-4">
              {integrationStatusData.map((integration) => (
                <div key={integration.name} className="flex items-center">
                  <div
                    className={`w-3 h-3 rounded-full mr-3 ${
                      integration.value ? 'bg-green-500' : 'bg-gray-300'
                    }`}
                  />
                  <span className="text-sm text-gray-700">{integration.name}</span>
                  <span className={`ml-auto text-xs font-medium ${
                    integration.value ? 'text-green-600' : 'text-gray-500'
                  }`}>
                    {integration.value ? 'Ativo' : 'Inativo'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Métricas de performance */}
      {performance && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
          <div className="card">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="text-lg font-medium text-gray-900">Taxa de Conversão</h3>
            </div>
            <div className="p-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-primary-600">
                  {performance.conversionRate}%
                </div>
                <p className="text-sm text-gray-600 mt-2">
                  Leads convertidos em clientes
                </p>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="text-lg font-medium text-gray-900">Ticket Médio</h3>
            </div>
            <div className="p-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-green-600">
                  R$ {performance.avgDealValue?.toLocaleString('pt-BR')}
                </div>
                <p className="text-sm text-gray-600 mt-2">
                  Valor médio por negócio
                </p>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="text-lg font-medium text-gray-900">Clientes Ativos</h3>
            </div>
            <div className="p-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-blue-600">
                  {performance.activeClients}
                </div>
                <p className="text-sm text-gray-600 mt-2">
                  Interações nos últimos 30 dias
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Atividades recentes */}
      <div className="card">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">Atividades Recentes</h3>
        </div>
        <div className="p-6">
          {stats?.recentActivity?.length > 0 ? (
            <div className="space-y-4">
              {stats.recentActivity.map((activity, index) => (
                <div key={index} className="flex items-start space-x-3">
                  <div className="flex-shrink-0">
                    <div className="w-2 h-2 bg-primary-600 rounded-full mt-2"></div>
                  </div>
                  <div className="flex-1">
                    <p className="text-sm text-gray-900">{activity.description}</p>
                    <p className="text-xs text-gray-500">{activity.timestamp}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-8">
              Nenhuma atividade recente encontrada
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;