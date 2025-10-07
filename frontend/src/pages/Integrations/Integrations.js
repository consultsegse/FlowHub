import React, { useState, useEffect } from 'react';
import { 
  PlusIcon, 
  Cog6ToothIcon, 
  CheckCircleIcon, 
  XCircleIcon,
  ExclamationTriangleIcon,
  ArrowPathIcon
} from '@heroicons/react/24/outline';
import LoadingSpinner from '../../components/UI/LoadingSpinner';
import toast from 'react-hot-toast';
import axios from 'axios';

const Integrations = () => {
  const [integrations, setIntegrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [selectedIntegration, setSelectedIntegration] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    type: '',
    config: {},
    status: 'inactive'
  });

  // Tipos de integração disponíveis
  const integrationTypes = [
    {
      id: 'chatwoot',
      name: 'Chatwoot',
      description: 'Plataforma de atendimento ao cliente',
      icon: '💬',
      fields: [
        { name: 'url', label: 'URL da API', type: 'url', required: true },
        { name: 'token', label: 'Token de Acesso', type: 'password', required: true },
        { name: 'accountId', label: 'ID da Conta', type: 'text', required: true }
      ]
    },
    {
      id: 'evolution',
      name: 'Evolution API',
      description: 'API para WhatsApp Business',
      icon: '📱',
      fields: [
        { name: 'url', label: 'URL da API', type: 'url', required: true },
        { name: 'apiKey', label: 'Chave da API', type: 'password', required: true },
        { name: 'instance', label: 'Nome da Instância', type: 'text', required: true }
      ]
    },
    {
      id: 'n8n',
      name: 'N8N',
      description: 'Automação de workflows',
      icon: '🔄',
      fields: [
        { name: 'url', label: 'URL do N8N', type: 'url', required: true },
        { name: 'username', label: 'Usuário', type: 'text', required: true },
        { name: 'password', label: 'Senha', type: 'password', required: true }
      ]
    },
    {
      id: 'typebot',
      name: 'Typebot',
      description: 'Chatbots conversacionais',
      icon: '🤖',
      fields: [
        { name: 'url', label: 'URL do Typebot', type: 'url', required: true },
        { name: 'token', label: 'Token de API', type: 'password', required: true }
      ]
    },
    {
      id: 'whaticket',
      name: 'Whaticket',
      description: 'Sistema de tickets para WhatsApp',
      icon: '🎫',
      fields: [
        { name: 'url', label: 'URL da API', type: 'url', required: true },
        { name: 'token', label: 'Token JWT', type: 'password', required: true }
      ]
    },
    {
      id: 'meow',
      name: 'Meow',
      description: 'Plataforma de comunicação',
      icon: '🐱',
      fields: [
        { name: 'url', label: 'URL da API', type: 'url', required: true },
        { name: 'apiKey', label: 'Chave da API', type: 'password', required: true }
      ]
    }
  ];

  useEffect(() => {
    fetchIntegrations();
  }, []);

  const fetchIntegrations = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('/integrations', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setIntegrations(response.data);
    } catch (error) {
      toast.error('Erro ao carregar integrações');
      console.error('Error fetching integrations:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      const token = localStorage.getItem('token');
      
      if (selectedIntegration) {
        // Editar integração existente
        await axios.put(`/integrations/${selectedIntegration._id}`, formData, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success('Integração atualizada com sucesso!');
      } else {
        // Criar nova integração
        await axios.post('/integrations', formData, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success('Integração criada com sucesso!');
      }
      
      setShowModal(false);
      resetForm();
      fetchIntegrations();
    } catch (error) {
      toast.error('Erro ao salvar integração');
      console.error('Error saving integration:', error);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Tem certeza que deseja excluir esta integração?')) {
      try {
        const token = localStorage.getItem('token');
        await axios.delete(`/integrations/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success('Integração excluída com sucesso!');
        fetchIntegrations();
      } catch (error) {
        toast.error('Erro ao excluir integração');
        console.error('Error deleting integration:', error);
      }
    }
  };

  const handleTestConnection = async (integration) => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(`/integrations/${integration._id}/test`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Conexão testada com sucesso!');
      fetchIntegrations();
    } catch (error) {
      toast.error('Falha no teste de conexão');
      console.error('Error testing connection:', error);
    }
  };

  const toggleStatus = async (integration) => {
    try {
      const token = localStorage.getItem('token');
      const newStatus = integration.status === 'active' ? 'inactive' : 'active';
      
      await axios.patch(`/integrations/${integration._id}/status`, 
        { status: newStatus },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      toast.success(`Integração ${newStatus === 'active' ? 'ativada' : 'desativada'} com sucesso!`);
      fetchIntegrations();
    } catch (error) {
      toast.error('Erro ao alterar status da integração');
      console.error('Error toggling status:', error);
    }
  };

  const openModal = (integration = null) => {
    if (integration) {
      setSelectedIntegration(integration);
      setFormData({
        name: integration.name,
        type: integration.type,
        config: integration.config,
        status: integration.status
      });
    } else {
      setSelectedIntegration(null);
      resetForm();
    }
    setShowModal(true);
  };

  const resetForm = () => {
    setFormData({
      name: '',
      type: '',
      config: {},
      status: 'inactive'
    });
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'active':
        return <CheckCircleIcon className="h-5 w-5 text-green-500" />;
      case 'error':
        return <XCircleIcon className="h-5 w-5 text-red-500" />;
      case 'warning':
        return <ExclamationTriangleIcon className="h-5 w-5 text-yellow-500" />;
      default:
        return <XCircleIcon className="h-5 w-5 text-gray-400" />;
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'active':
        return 'Ativo';
      case 'error':
        return 'Erro';
      case 'warning':
        return 'Aviso';
      default:
        return 'Inativo';
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Integrações</h1>
          <p className="text-gray-600">Gerencie suas integrações com serviços externos</p>
        </div>
        <button
          onClick={() => openModal()}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2"
        >
          <PlusIcon className="h-5 w-5" />
          Nova Integração
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              <CheckCircleIcon className="h-6 w-6 text-green-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Ativas</p>
              <p className="text-2xl font-bold text-gray-900">
                {integrations.filter(i => i.status === 'active').length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-2 bg-red-100 rounded-lg">
              <XCircleIcon className="h-6 w-6 text-red-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Inativas</p>
              <p className="text-2xl font-bold text-gray-900">
                {integrations.filter(i => i.status === 'inactive').length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-2 bg-yellow-100 rounded-lg">
              <ExclamationTriangleIcon className="h-6 w-6 text-yellow-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Com Erro</p>
              <p className="text-2xl font-bold text-gray-900">
                {integrations.filter(i => i.status === 'error').length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Cog6ToothIcon className="h-6 w-6 text-blue-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total</p>
              <p className="text-2xl font-bold text-gray-900">{integrations.length}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Integrations Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {integrations.map((integration) => {
          const typeInfo = integrationTypes.find(t => t.id === integration.type);
          
          return (
            <div key={integration._id} className="bg-white rounded-lg shadow p-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center">
                  <div className="text-2xl mr-3">
                    {typeInfo?.icon || '🔗'}
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">
                      {integration.name}
                    </h3>
                    <p className="text-sm text-gray-600">
                      {typeInfo?.name || integration.type}
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-1">
                  {getStatusIcon(integration.status)}
                </div>
              </div>

              <p className="text-sm text-gray-600 mb-4">
                {typeInfo?.description || 'Integração personalizada'}
              </p>

              <div className="flex items-center justify-between mb-4">
                <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                  integration.status === 'active' 
                    ? 'bg-green-100 text-green-800'
                    : integration.status === 'error'
                    ? 'bg-red-100 text-red-800'
                    : integration.status === 'warning'
                    ? 'bg-yellow-100 text-yellow-800'
                    : 'bg-gray-100 text-gray-800'
                }`}>
                  {getStatusText(integration.status)}
                </span>
                
                <div className="flex space-x-2">
                  <button
                    onClick={() => handleTestConnection(integration)}
                    className="p-1 text-gray-600 hover:text-blue-600"
                    title="Testar Conexão"
                  >
                    <ArrowPathIcon className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => openModal(integration)}
                    className="p-1 text-gray-600 hover:text-blue-600"
                    title="Configurar"
                  >
                    <Cog6ToothIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex space-x-2">
                <button
                  onClick={() => toggleStatus(integration)}
                  className={`flex-1 px-3 py-2 text-sm rounded-lg ${
                    integration.status === 'active'
                      ? 'bg-red-100 text-red-700 hover:bg-red-200'
                      : 'bg-green-100 text-green-700 hover:bg-green-200'
                  }`}
                >
                  {integration.status === 'active' ? 'Desativar' : 'Ativar'}
                </button>
                <button
                  onClick={() => handleDelete(integration._id)}
                  className="px-3 py-2 text-sm bg-red-100 text-red-700 rounded-lg hover:bg-red-200"
                >
                  Excluir
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {integrations.length === 0 && (
        <div className="text-center py-12">
          <Cog6ToothIcon className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">Nenhuma integração</h3>
          <p className="mt-1 text-sm text-gray-500">
            Comece criando sua primeira integração.
          </p>
          <div className="mt-6">
            <button
              onClick={() => openModal()}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2 mx-auto"
            >
              <PlusIcon className="h-5 w-5" />
              Nova Integração
            </button>
          </div>
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-semibold mb-4">
              {selectedIntegration ? 'Editar Integração' : 'Nova Integração'}
            </h2>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nome da Integração
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tipo de Integração
                </label>
                <select
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value, config: {} })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                >
                  <option value="">Selecione um tipo</option>
                  {integrationTypes.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.name}
                    </option>
                  ))}
                </select>
              </div>

              {formData.type && (
                <div className="space-y-3">
                  <h3 className="text-sm font-medium text-gray-700">Configurações</h3>
                  {integrationTypes
                    .find(t => t.id === formData.type)
                    ?.fields.map((field) => (
                      <div key={field.name}>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          {field.label}
                        </label>
                        <input
                          type={field.type}
                          value={formData.config[field.name] || ''}
                          onChange={(e) => setFormData({
                            ...formData,
                            config: {
                              ...formData.config,
                              [field.name]: e.target.value
                            }
                          })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          required={field.required}
                        />
                      </div>
                    ))}
                </div>
              )}

              <div className="flex justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    resetForm();
                  }}
                  className="px-4 py-2 text-gray-700 bg-gray-200 rounded-lg hover:bg-gray-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  {selectedIntegration ? 'Atualizar' : 'Criar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Integrations;