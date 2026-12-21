import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Provider } from './theme/provider';
import { ERPProvider } from './context/ERPContext';
import { AppLayout } from './layouts/AppLayout';
import { RouteSeo } from './components/common/RouteSeo';

const ScrollToTop: React.FC = () => {
  const { pathname, search } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [pathname, search]);
  return null;
};

import { DashboardPage } from './features/dashboard/DashboardPage';
import { ProjectsPage } from './features/projects/ProjectsPage';
import { ProjectDetailPage } from './features/projects/ProjectDetailPage';
import { ProjectCreatePage } from './features/projects/ProjectCreatePage';
import { RequisitionsPage } from './features/requisitions/RequisitionsPage';
import { InventoryPage } from './features/inventory/InventoryPage';
import { ProcurementPage } from './features/procurement/ProcurementPage';
import { HRPage } from './features/hr/HRPage';
import { PayrollPage } from './features/payroll/PayrollPage';
import { RmcPage } from './features/rmc/RmcPage';
import { ContractAdminPage } from './features/contracts/ContractAdminPage';
import { AccountingPage } from './features/accounting/AccountingPage';
import { ChatPage } from './features/chat/ChatPage';
import { WorkflowPage } from './features/workflow/WorkflowPage';
import { PortalsPage } from './features/portals/PortalsPage';
import { DocumentsPage } from './features/documents/DocumentsPage';
import { EquipmentPage } from './features/equipment/EquipmentPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { AuditLogsPage } from './features/audit/AuditLogsPage';
import { SuperAdminGate } from './features/superadmin/SuperAdminGate';
import { LoginPage } from './features/auth/LoginPage';
import { LandingPage } from './features/landing/LandingPage';
import { FeaturesPage } from './features/landing/pages/FeaturesPage';
import { ModulesPage } from './features/landing/pages/ModulesPage';
import { WorkflowPublicPage } from './features/landing/pages/WorkflowPublicPage';
import { BenefitsPage } from './features/landing/pages/BenefitsPage';
import { SecurityPage } from './features/landing/pages/SecurityPage';
import { PreviewPublicPage } from './features/landing/pages/PreviewPublicPage';
import { AIAssistantPage } from './features/assistant/AIAssistantPage';
import { AccessDeniedPage } from './components/common/AccessDeniedPage';
import { useERP } from './context/ERPContext';
import type { ModuleKey } from './types';

const ModuleGuard: React.FC<{
  moduleKey: ModuleKey | ModuleKey[];
  moduleName: string;
  children: React.ReactNode;
}> = ({ moduleKey, moduleName, children }) => {
  const { canAccessModule, authLoading } = useERP();
  if (authLoading) return null;
  const keys = Array.isArray(moduleKey) ? moduleKey : [moduleKey];
  const allowed = keys.some(k => canAccessModule(k));
  if (!allowed) {
    return <AccessDeniedPage moduleName={moduleName} />;
  }
  return <>{children}</>;
};

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.warn('Unhandled UI Error caught by boundary:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  handleHardReset = () => {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('erp_')) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach(k => localStorage.removeItem(k));
    } catch {
      // ignore
    }
    window.location.href = '/login';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8fafc', padding: '24px', fontFamily: 'system-ui, sans-serif' }}>
          <div style={{ maxWidth: '520px', width: '100%', backgroundColor: '#ffffff', borderRadius: '16px', padding: '32px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', border: '1px solid #e2e8f0', textAlign: 'center' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '50%', backgroundColor: '#fee2e2', color: '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', fontSize: '24px' }}>
              !
            </div>
            <h2 style={{ fontSize: '20px', fontWeight: 'bold', color: '#0f172a', marginBottom: '8px' }}>Application Workspace Notice</h2>
            <p style={{ fontSize: '14px', color: '#64748b', marginBottom: '24px', lineHeight: '1.5' }}>
              A temporary display or state synchronization anomaly was caught. You can refresh the session or restore system state.
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                onClick={this.handleReset}
                style={{ backgroundColor: '#2563eb', color: '#ffffff', border: 'none', padding: '10px 20px', borderRadius: '8px', fontWeight: '600', cursor: 'pointer', fontSize: '14px' }}
              >
                Reload Page
              </button>
              <button
                onClick={this.handleHardReset}
                style={{ backgroundColor: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1', padding: '10px 20px', borderRadius: '8px', fontWeight: '600', cursor: 'pointer', fontSize: '14px' }}
              >
                Reset App Data
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <Provider>
        <ERPProvider>
          <BrowserRouter>
          <ScrollToTop />
          <RouteSeo />
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/landing" element={<LandingPage />} />
            <Route path="/features" element={<FeaturesPage />} />
            <Route path="/modules" element={<ModulesPage />} />
            <Route path="/workflows" element={<WorkflowPublicPage />} />
            <Route path="/benefits" element={<BenefitsPage />} />
            <Route path="/security" element={<SecurityPage />} />
            <Route path="/preview" element={<PreviewPublicPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<LoginPage />} />
            <Route path="/super-admin" element={<SuperAdminGate />} />
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<ModuleGuard moduleKey="dashboard" moduleName="Dashboard"><DashboardPage /></ModuleGuard>} />
              <Route path="/assistant" element={<ModuleGuard moduleKey="assistant" moduleName="ERP Assistant"><AIAssistantPage /></ModuleGuard>} />
              <Route path="/projects" element={<ModuleGuard moduleKey="projects" moduleName="Projects & Sites"><ProjectsPage /></ModuleGuard>} />
              <Route path="/projects/new" element={<ModuleGuard moduleKey="projects" moduleName="Create Project"><ProjectCreatePage /></ModuleGuard>} />
              <Route path="/projects/:id" element={<ModuleGuard moduleKey="projects" moduleName="Project Management"><ProjectDetailPage /></ModuleGuard>} />
              <Route path="/requisitions" element={<ModuleGuard moduleKey="requisitions" moduleName="Requisitions"><RequisitionsPage /></ModuleGuard>} />
              <Route path="/inventory" element={<ModuleGuard moduleKey="inventory" moduleName="Warehouse & Stock"><InventoryPage /></ModuleGuard>} />
              <Route path="/procurement" element={<ModuleGuard moduleKey="procurement" moduleName="Purchasing & POs"><ProcurementPage /></ModuleGuard>} />
              <Route path="/hr" element={<ModuleGuard moduleKey="hr" moduleName="Human Resources (HR)"><HRPage /></ModuleGuard>} />
              <Route path="/payroll" element={<ModuleGuard moduleKey="payroll" moduleName="Salaries & Payroll"><PayrollPage /></ModuleGuard>} />
              <Route path="/rmc" element={<ModuleGuard moduleKey="rmc" moduleName="Concrete Batching (RMC)"><RmcPage /></ModuleGuard>} />
              <Route path="/contract-admin" element={<ModuleGuard moduleKey="contracts" moduleName="Contracts & Legal (FIDIC)"><ContractAdminPage /></ModuleGuard>} />
              <Route path="/accounting" element={<ModuleGuard moduleKey="accounting" moduleName="Money & Accounts"><AccountingPage /></ModuleGuard>} />
              <Route path="/equipment" element={<ModuleGuard moduleKey="equipment" moduleName="Machinery & Fleet"><EquipmentPage /></ModuleGuard>} />
              <Route path="/documents" element={<ModuleGuard moduleKey="documents" moduleName="Company Files & Vault"><DocumentsPage /></ModuleGuard>} />
              <Route path="/chat" element={<ModuleGuard moduleKey="chat" moduleName="Team Live Chat"><ChatPage /></ModuleGuard>} />
              <Route path="/workflow" element={<ModuleGuard moduleKey="workflow" moduleName="Approval Workflows"><WorkflowPage /></ModuleGuard>} />
              <Route path="/portals" element={<ModuleGuard moduleKey="portals" moduleName="Role Portals Hub"><PortalsPage /></ModuleGuard>} />
              <Route path="/audit-logs" element={<ModuleGuard moduleKey={['audit_logs', 'settings']} moduleName="Audit Logs"><AuditLogsPage /></ModuleGuard>} />
              <Route path="/settings" element={<ModuleGuard moduleKey={['settings', 'users', 'roles']} moduleName="Company Settings & Access Control"><SettingsPage /></ModuleGuard>} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ERPProvider>
    </Provider>
    </ErrorBoundary>
  );
}
