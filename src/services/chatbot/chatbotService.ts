import { ChatMessage, ChatRequest, ChatResponse, ERPContextData } from './types';

const MODULE_KEYS = [
  'dashboard',
  'projects',
  'inventory',
  'requisitions',
  'procurement',
  'hr',
  'payroll',
  'accounting',
  'equipment',
  'rmc',
  'contracts',
  'documents',
  'settings',
];

export interface ScopedERPSource {
  activeCompany: ERPContextData['activeCompany'];
  activeRole: ERPContextData['activeRole'];
  currentUserName: string;
  canAccessModule: (moduleKey: string) => boolean;
  projects: ERPContextData['projects'];
  inventory: ERPContextData['inventory'];
  requisitions: ERPContextData['requisitions'];
  purchaseOrders: ERPContextData['purchaseOrders'];
  employees: ERPContextData['employees'];
  payrollRuns: ERPContextData['payrollRuns'];
  accountsLedger: ERPContextData['accountsLedger'];
  salaryAdvances?: ERPContextData['salaryAdvances'];
  staffLoanApplications?: ERPContextData['staffLoanApplications'];
  leaves?: ERPContextData['leaves'];
  suppliers?: ERPContextData['suppliers'];
  equipment?: ERPContextData['equipment'];
  vehicles?: ERPContextData['vehicles'];
  batchRecords?: ERPContextData['batchRecords'];
  waybills?: ERPContextData['waybills'];
  paymentVouchers?: ERPContextData['paymentVouchers'];
}

export const buildScopedERPContext = (erp: ScopedERPSource): ERPContextData => {
  const permittedModules = MODULE_KEYS.filter((k) => {
    if (k === 'hr') return erp.canAccessModule('hr') || erp.canAccessModule('employees');
    return erp.canAccessModule(k);
  });

  const canHR = erp.canAccessModule('hr') || erp.canAccessModule('employees');

  return {
    activeCompany: erp.activeCompany,
    activeRole: erp.activeRole,
    currentUserName: erp.currentUserName,
    permittedModules,
    projects: erp.canAccessModule('projects') ? erp.projects : [],
    inventory: erp.canAccessModule('inventory') ? erp.inventory : [],
    waybills: erp.canAccessModule('inventory') ? erp.waybills || [] : [],
    requisitions: erp.canAccessModule('requisitions') ? erp.requisitions : [],
    purchaseOrders: erp.canAccessModule('procurement') ? erp.purchaseOrders : [],
    suppliers: erp.canAccessModule('procurement') ? erp.suppliers || [] : [],
    employees: canHR ? erp.employees : [],
    leaves: canHR ? erp.leaves || [] : [],
    salaryAdvances: canHR ? erp.salaryAdvances || [] : [],
    staffLoanApplications: canHR ? erp.staffLoanApplications || [] : [],
    payrollRuns: erp.canAccessModule('payroll') ? erp.payrollRuns : [],
    accountsLedger: erp.canAccessModule('accounting') ? erp.accountsLedger : [],
    paymentVouchers: erp.canAccessModule('accounting') ? erp.paymentVouchers || [] : [],
    equipment: erp.canAccessModule('equipment') ? erp.equipment || [] : [],
    vehicles: erp.canAccessModule('equipment') ? erp.vehicles || [] : [],
    batchRecords: erp.canAccessModule('rmc') ? erp.batchRecords || [] : [],
  };
};

const STORAGE_PREFIX = 'erp_assistant_thread_v1';

export const getAssistantThreadKey = (companyId?: number, role?: string) =>
  `${STORAGE_PREFIX}_${companyId || 0}_${(role || 'user').replace(/\s+/g, '_')}`;

export const loadAssistantThread = (companyId?: number, role?: string): ChatMessage[] => {
  try {
    const raw = sessionStorage.getItem(getAssistantThreadKey(companyId, role));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveAssistantThread = (
  messages: ChatMessage[],
  companyId?: number,
  role?: string
) => {
  try {
    const trimmed = messages.slice(-40);
    sessionStorage.setItem(getAssistantThreadKey(companyId, role), JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
};

class ChatbotService {
  async sendMessage(request: ChatRequest): Promise<ChatResponse> {
    const cleanHistory = (request.history || [])
      .filter((m) => !m.isError && (m.role === 'user' || m.role === 'assistant') && m.content?.trim())
      .slice(-14)
      .map((m) => ({
        role: m.role,
        content: m.content,
        timestamp: m.timestamp,
      }));

    const res = await fetch('/api/assistant/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: request.query,
        history: cleanHistory,
        context: request.context,
      }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new Error(data?.error || `Assistant request failed (${res.status})`);
    }

    return {
      message: data.message,
      structuredData: data.structuredData,
      suggestedFollowUps: data.suggestedFollowUps,
      actions: data.actions,
    };
  }
}

export const chatbotService = new ChatbotService();
