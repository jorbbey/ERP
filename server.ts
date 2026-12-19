import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface HistoryTurn {
  role: string;
  content: string;
  timestamp?: string;
}

interface AssistantRequestBody {
  query?: string;
  history?: HistoryTurn[];
  context?: Record<string, any>;
}

interface StructuredCardResponse {
  reply: string;
  cardType: 'none' | 'projects' | 'inventory' | 'requisitions' | 'purchaseOrders' | 'employees' | 'payroll' | 'metrics';
  cardTitle?: string;
  matchedIds?: number[];
  metrics?: Array<{ label: string; value: string }>;
  navActions?: Array<{ label: string; path: string }>;
  suggestedFollowUps?: string[];
}

const ROUTE_MODULE_MAP: Record<string, string> = {
  '/': 'dashboard',
  '/projects': 'projects',
  '/inventory': 'inventory',
  '/requisitions': 'requisitions',
  '/procurement': 'procurement',
  '/hr': 'hr',
  '/payroll': 'payroll',
  '/accounting': 'accounting',
  '/equipment': 'equipment',
  '/rmc': 'rmc',
  '/contracts': 'contracts',
  '/documents': 'documents',
  '/settings': 'settings',
};

const cleanEnvKey = (val?: string) => {
  const cleaned = (val || '').trim().replace(/^["']|["']$/g, '').trim();
  if (!cleaned || cleaned === 'MY_GEMINI_API_KEY') return '';
  return cleaned;
};

const getGeminiClient = () => {
  const apiKey =
    cleanEnvKey(process.env.GEMINI_API_KEY) ||
    cleanEnvKey(process.env.GOOGLE_API_KEY) ||
    cleanEnvKey(process.env.API_KEY);
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
};

const isPermitted = (permittedModules: string[] | undefined, key: string): boolean => {
  if (!Array.isArray(permittedModules) || permittedModules.length === 0) return true;
  if (key === 'hr' && (permittedModules.includes('hr') || permittedModules.includes('employees'))) return true;
  return permittedModules.includes(key);
};

const buildCompactErpSnapshot = (context: Record<string, any>) => {
  const company = context.activeCompany || {};
  const currency = company.currency || '₦';
  const permittedModules: string[] | undefined = Array.isArray(context.permittedModules)
    ? context.permittedModules
    : undefined;

  const snapshot: Record<string, any> = {
    company: {
      name: company.name || 'Company Workspace',
      code: company.code || '',
      currency,
      country: company.country || '',
      industry: company.industry || 'Construction',
    },
    currentUser: {
      name: context.currentUserName || 'User',
      role: context.activeRole || 'Staff',
      permittedModules: permittedModules || 'all_provided',
    },
    today: new Date().toISOString().slice(0, 10),
  };

  if (isPermitted(permittedModules, 'projects') && Array.isArray(context.projects)) {
    snapshot.projects = context.projects.slice(0, 40).map((p: any) => ({
      id: p.id,
      projectNumber: p.projectNumber,
      name: p.name,
      client: p.clientName,
      location: p.siteLocation || p.location,
      status: p.status,
      progressPercent: p.progressPercent,
      contractValue: p.contractValue,
      budget: p.budget,
      spent: p.spent,
      startDate: p.startDate,
      endDate: p.endDate,
      manager: p.manager,
    }));
  }

  if (isPermitted(permittedModules, 'inventory') && Array.isArray(context.inventory)) {
    snapshot.inventory = context.inventory.slice(0, 60).map((i: any) => ({
      id: i.id,
      itemCode: i.itemCode,
      name: i.name,
      category: i.categoryName,
      currentStock: i.currentStock,
      allocatedStock: i.allocatedStock ?? 0,
      freeStock: i.freeStock ?? i.currentStock,
      minLevel: i.minLevel,
      unit: i.unit,
      costPrice: i.costPrice,
      warehouse: i.warehouseLocation,
      isLowStock: Number(i.currentStock) <= Number(i.minLevel),
    }));
  }

  if (isPermitted(permittedModules, 'requisitions') && Array.isArray(context.requisitions)) {
    snapshot.requisitions = context.requisitions.slice(0, 40).map((r: any) => ({
      id: r.id,
      requisitionNo: r.requisitionNo,
      title: r.title,
      projectName: r.projectName,
      requestedBy: r.requestedBy,
      department: r.department,
      status: r.status,
      priority: r.priority,
      approvalStage: r.approvalStage,
      totalEstimatedAmount: r.totalEstimatedAmount ?? 0,
      requisitionDate: r.requisitionDate,
      requiredByDate: r.requiredByDate,
      itemsSummary: Array.isArray(r.items)
        ? r.items.slice(0, 5).map((it: any) => `${it.itemName} (${it.quantityRequired} ${it.unit})`)
        : [],
    }));
  }

  if (isPermitted(permittedModules, 'procurement') && Array.isArray(context.purchaseOrders)) {
    snapshot.purchaseOrders = context.purchaseOrders.slice(0, 40).map((po: any) => ({
      id: po.id,
      poNumber: po.poNumber,
      supplierName: po.supplierName,
      projectName: po.projectName,
      status: po.status,
      accountsStatus: po.accountsStatus,
      paymentStatus: po.paymentStatus,
      totalAmount: po.totalAmount,
      totalPaidAmount: po.totalPaidAmount ?? 0,
      orderDate: po.orderDate,
      expectedDelivery: po.expectedDelivery,
      paymentTerms: po.paymentTerms,
    }));
  }

  if (isPermitted(permittedModules, 'procurement') && Array.isArray(context.suppliers)) {
    snapshot.suppliers = context.suppliers.slice(0, 30).map((s: any) => ({
      id: s.id,
      supplierCode: s.supplierCode,
      companyName: s.companyName,
      category: s.category,
      balance: s.balance,
      status: s.status,
      contactPerson: s.contactPerson,
    }));
  }

  if (isPermitted(permittedModules, 'hr') && Array.isArray(context.employees)) {
    snapshot.employees = context.employees.slice(0, 60).map((e: any) => ({
      id: e.id,
      code: e.code,
      name: e.name || `${e.firstName || ''} ${e.lastName || ''}`.trim(),
      department: e.department,
      position: e.position || e.designation || e.role,
      role: e.role,
      status: e.status,
      hireDate: e.hireDate,
    }));
  }

  if (isPermitted(permittedModules, 'hr') && Array.isArray(context.salaryAdvances)) {
    snapshot.salaryAdvances = context.salaryAdvances.slice(0, 25).map((a: any) => ({
      id: a.id,
      advanceNo: a.advanceNo,
      employeeName: a.employeeName,
      amount: a.amount,
      status: a.status,
      deductionMonth: a.deductionMonth,
      currentStageName: a.currentStageName,
      requestDate: a.requestDate,
    }));
  }

  if (isPermitted(permittedModules, 'hr') && Array.isArray(context.staffLoanApplications)) {
    snapshot.staffLoanApplications = context.staffLoanApplications.slice(0, 25).map((l: any) => ({
      id: l.id,
      applicationNo: l.applicationNo,
      employeeName: l.employeeName,
      department: l.department,
      requestedAmount: l.requestedAmount,
      repaymentMonths: l.repaymentMonths,
      monthlyInstallment: l.monthlyInstallment,
      status: l.status,
      currentStageName: l.currentStageName,
    }));
  }

  if (isPermitted(permittedModules, 'hr') && Array.isArray(context.leaves)) {
    snapshot.leaveRequests = context.leaves.slice(0, 25).map((lv: any) => ({
      id: lv.id,
      employeeName: lv.employeeName,
      department: lv.department,
      leaveType: lv.leaveType,
      daysCount: lv.daysCount,
      startDate: lv.startDate,
      endDate: lv.endDate,
      status: lv.status,
    }));
  }

  if (isPermitted(permittedModules, 'payroll') && Array.isArray(context.payrollRuns)) {
    snapshot.payrollRuns = context.payrollRuns.slice(0, 12).map((pr: any) => ({
      id: pr.id,
      monthYear: pr.monthYear,
      employeeCount: pr.employeeCount,
      totalGross: pr.totalGross,
      totalDeductions: pr.totalDeductions,
      totalNet: pr.totalNet,
      status: pr.status,
      processedDate: pr.processedDate,
    }));
  }

  if (isPermitted(permittedModules, 'accounting') && Array.isArray(context.accountsLedger)) {
    snapshot.accountsLedger = context.accountsLedger.slice(0, 40).map((acc: any) => ({
      id: acc.id,
      accountCode: acc.accountCode,
      name: acc.name,
      type: acc.type,
      balance: acc.balance,
    }));
  }

  if (isPermitted(permittedModules, 'accounting') && Array.isArray(context.paymentVouchers)) {
    snapshot.paymentVouchers = context.paymentVouchers.slice(0, 25).map((pv: any) => ({
      id: pv.id,
      voucherNumber: pv.voucherNumber,
      vendorName: pv.vendorName,
      amount: pv.amount,
      status: pv.status,
      paymentMethod: pv.paymentMethod,
      voucherDate: pv.voucherDate,
      poNumber: pv.poNumber,
    }));
  }

  if (isPermitted(permittedModules, 'equipment')) {
    if (Array.isArray(context.equipment)) {
      snapshot.equipment = context.equipment.slice(0, 30).map((eq: any) => ({
        id: eq.id,
        equipmentCode: eq.equipmentCode,
        name: eq.name,
        type: eq.type,
        status: eq.status,
        projectName: eq.projectName,
        operatorName: eq.operatorName,
      }));
    }
    if (Array.isArray(context.vehicles)) {
      snapshot.vehicles = context.vehicles.slice(0, 30).map((v: any) => ({
        id: v.id,
        vehicleCode: v.vehicleCode,
        plateNumber: v.plateNumber,
        model: v.model,
        type: v.type,
        status: v.status,
        driverName: v.driverName,
      }));
    }
  }

  if (isPermitted(permittedModules, 'rmc') && Array.isArray(context.batchRecords)) {
    snapshot.rmcBatches = context.batchRecords.slice(0, 20).map((b: any) => ({
      id: b.id,
      ticketNo: b.ticketNo,
      mixDesignCode: b.mixDesignCode,
      volumeCuM: b.volumeCuM,
      clientProject: b.clientProject,
      status: b.status,
      batchTime: b.batchTime,
    }));
  }

  if (isPermitted(permittedModules, 'inventory') && Array.isArray(context.waybills)) {
    snapshot.waybills = context.waybills.slice(0, 20).map((w: any) => ({
      id: w.id,
      waybillNumber: w.waybillNumber,
      projectName: w.projectName,
      sourceWarehouseName: w.sourceWarehouseName,
      carrierName: w.carrierName,
      status: w.status,
      dispatchDate: w.dispatchDate,
    }));
  }

  return snapshot;
};

const isProjectDelayed = (p: any): boolean => {
  if (p.status === 'completed' || p.status === 'cancelled') return false;
  if (p.endDate && new Date(p.endDate) < new Date() && Number(p.progressPercent) < 100) return true;
  return Number(p.progressPercent) < 35 && p.status === 'in_progress';
};

const buildStructuredDataFromModelOutput = (
  parsed: StructuredCardResponse,
  context: Record<string, any>
) => {
  const permittedModules: string[] | undefined = Array.isArray(context.permittedModules)
    ? context.permittedModules
    : undefined;
  const matchedIds = Array.isArray(parsed.matchedIds) ? parsed.matchedIds.map(Number) : [];
  const cardType = parsed.cardType || 'none';

  if (cardType === 'none') return undefined;

  if (cardType === 'projects' && isPermitted(permittedModules, 'projects')) {
    const all = Array.isArray(context.projects) ? context.projects : [];
    const selected = (matchedIds.length > 0
      ? all.filter((p: any) => matchedIds.includes(Number(p.id)))
      : all
    ).slice(0, 6);
    if (selected.length === 0) return undefined;
    return {
      type: 'projects',
      title: parsed.cardTitle || 'Projects Overview',
      projects: selected.map((p: any) => ({
        id: p.id,
        name: p.name,
        client: p.clientName || 'Client',
        location: p.siteLocation || p.location || '',
        progress: Number(p.progressPercent ?? 0),
        status: p.status || 'in_progress',
        budget: Number(p.budget ?? 0),
        spent: Number(p.spent ?? 0),
        contractValue: Number(p.contractValue ?? 0),
        isBehindSchedule: isProjectDelayed(p),
      })),
    };
  }

  if (cardType === 'inventory' && isPermitted(permittedModules, 'inventory')) {
    const all = Array.isArray(context.inventory) ? context.inventory : [];
    const selected = (matchedIds.length > 0
      ? all.filter((i: any) => matchedIds.includes(Number(i.id)))
      : all
    ).slice(0, 6);
    if (selected.length === 0) return undefined;
    return {
      type: 'inventory',
      title: parsed.cardTitle || 'Inventory Items',
      inventory: selected.map((i: any) => ({
        id: i.id,
        name: i.name,
        sku: i.itemCode || `SKU-${i.id}`,
        currentStock: Number(i.currentStock ?? 0),
        minLevel: Number(i.minLevel ?? 0),
        unit: i.unit || 'units',
        category: i.categoryName || 'Materials',
        warehouse: i.warehouseLocation,
        isLow: Number(i.currentStock) <= Number(i.minLevel),
      })),
    };
  }

  if (cardType === 'requisitions' && isPermitted(permittedModules, 'requisitions')) {
    const all = Array.isArray(context.requisitions) ? context.requisitions : [];
    const selected = (matchedIds.length > 0
      ? all.filter((r: any) => matchedIds.includes(Number(r.id)))
      : all
    ).slice(0, 6);
    if (selected.length === 0) return undefined;
    return {
      type: 'requisitions',
      title: parsed.cardTitle || 'Material & Site Requisitions',
      requisitions: selected.map((r: any) => ({
        id: r.id,
        requisitionNo: r.requisitionNo,
        requestedBy: r.requestedBy || 'Site Team',
        projectName: r.projectName || 'General',
        totalAmount: Number(r.totalEstimatedAmount ?? 0),
        status: r.status,
        itemsCount: Array.isArray(r.items) ? r.items.length : 0,
        date: r.requisitionDate || '',
      })),
    };
  }

  if (cardType === 'purchaseOrders' && isPermitted(permittedModules, 'procurement')) {
    const all = Array.isArray(context.purchaseOrders) ? context.purchaseOrders : [];
    const selected = (matchedIds.length > 0
      ? all.filter((po: any) => matchedIds.includes(Number(po.id)))
      : all
    ).slice(0, 6);
    if (selected.length === 0) return undefined;
    return {
      type: 'purchaseOrders',
      title: parsed.cardTitle || 'Purchase Orders',
      purchaseOrders: selected.map((po: any) => ({
        id: po.id,
        poNumber: po.poNumber,
        supplierName: po.supplierName || 'Vendor',
        totalAmount: Number(po.totalAmount ?? 0),
        status: po.status,
        deliveryStatus: po.expectedDelivery ? `Due ${po.expectedDelivery}` : po.status,
        date: po.orderDate || '',
      })),
    };
  }

  if (cardType === 'employees' && isPermitted(permittedModules, 'hr')) {
    const all = Array.isArray(context.employees) ? context.employees : [];
    const selected = (matchedIds.length > 0
      ? all.filter((e: any) => matchedIds.includes(Number(e.id)))
      : all
    ).slice(0, 6);
    if (selected.length === 0) return undefined;
    return {
      type: 'employees',
      title: parsed.cardTitle || 'Workforce Directory',
      employees: selected.map((e: any) => ({
        id: e.id,
        name: e.name || `${e.firstName || ''} ${e.lastName || ''}`.trim() || 'Employee',
        department: e.department || 'Operations',
        position: e.position || e.designation || e.role || 'Staff',
        status: e.status || 'Active',
        code: e.code || '',
        phone: e.phone,
      })),
    };
  }

  if (cardType === 'payroll' && isPermitted(permittedModules, 'payroll')) {
    const all = Array.isArray(context.payrollRuns) ? context.payrollRuns : [];
    const selected = (matchedIds.length > 0
      ? all.find((pr: any) => matchedIds.includes(Number(pr.id)))
      : all[0]) || all[0];
    if (!selected) return undefined;
    return {
      type: 'payroll',
      title: parsed.cardTitle || 'Payroll Run Summary',
      payroll: {
        monthYear: selected.monthYear,
        totalEmployees: Number(selected.employeeCount ?? 0),
        totalGross: Number(selected.totalGross ?? 0),
        totalDeductions: Number(selected.totalDeductions ?? 0),
        totalNet: Number(selected.totalNet ?? 0),
        status: selected.status || 'Draft',
      },
    };
  }

  if (cardType === 'metrics' && Array.isArray(parsed.metrics) && parsed.metrics.length > 0) {
    return {
      type: 'metrics',
      title: parsed.cardTitle || 'Operational Metrics',
      metrics: parsed.metrics.slice(0, 4).map((m) => ({
        label: String(m.label || ''),
        value: String(m.value ?? ''),
      })),
    };
  }

  return undefined;
};

async function callGeminiWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastErr: any;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: any) {
      lastErr = err;
      const status = err?.status || err?.statusCode || 0;
      const isTransient = status === 429 || status === 503 || status === 500 || err?.code === 'ECONNRESET';
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * Math.pow(2, attempt)));
    }
  }
  throw lastErr;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    const mem = process.memoryUsage();
    res.json({
      ok: true,
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      nodeVersion: process.version,
      memoryUsageMb: Math.round(mem.rss / (1024 * 1024)),
      assistantConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim())
    });
  });

  app.post('/api/assistant/chat', async (req, res) => {
    try {
      const body = (req.body || {}) as AssistantRequestBody;
      const query = typeof body.query === 'string' ? body.query.trim() : '';
      if (!query) {
        return res.status(400).json({ error: 'Query message cannot be empty.' });
      }

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in the server environment. Add it in Settings > Secrets to enable the ERP Assistant.',
          code: 'MISSING_API_KEY',
        });
      }

      const context = body.context || {};
      const history = Array.isArray(body.history) ? body.history : [];
      const permittedModules: string[] | undefined = Array.isArray(context.permittedModules)
        ? context.permittedModules
        : undefined;

      const erpSnapshot = buildCompactErpSnapshot(context);
      const recentHistory = history
        .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
        .slice(-14)
        .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
        .join('\n\n');

      const companyName = erpSnapshot.company.name;
      const currency = erpSnapshot.company.currency;
      const userRole = erpSnapshot.currentUser.role;
      const userName = erpSnapshot.currentUser.name;

      const systemInstruction = `You are the conversational ERP Operations Assistant for "${companyName}" (a construction & engineering enterprise).
You are speaking with ${userName} (Role: ${userRole}).
Active currency symbol: "${currency}".

CONVERSATIONAL BEHAVIOR:
1. Be genuinely conversational, intelligent, concise, and helpful. Handle greetings, multi-turn follow-up questions ("what about the second project?", "compare those two", "break that down"), analytical questions, cost/margin calculations, operational risk checks, drafting memos/emails/site notices, and general construction ERP guidance naturally.
2. STRICT DATA GROUNDING: Base all company metrics, names, IDs, amounts, dates, stock counts, approvals, and statuses ONLY on the Live ERP Snapshot provided below. Never invent projects, POs, staff, or figures. If a slice is empty or not present because of the user's role permissions, clearly explain that no records exist or that their role (${userRole}) does not have module access—never guess or leak restricted data.
3. STRUCTURED VISUAL CARDS:
   - Set "cardType" to "projects", "inventory", "requisitions", "purchaseOrders", "employees", "payroll", or "metrics" ONLY when showing concrete ERP records or summary KPIs directly adds clarity to your answer.
   - Populate "matchedIds" with the exact numeric "id" fields from the Live ERP Snapshot so the UI renders authentic record cards (max 6 IDs).
   - For general chit-chat, greetings, advice, explanations, drafting emails/memos, or follow-up commentary where the user doesn't need cards repeated, set "cardType" to "none" and omit matchedIds.
4. NAVIGATION SHORTCUTS: Only include routes the user is allowed to visit from: /projects, /inventory, /requisitions, /procurement, /hr, /payroll, /accounting, /equipment, /rmc, /contracts, /documents, /settings.
5. FORMATTING: Write crisp, clear replies using short paragraphs, bullet points ("- ..."), and **bold** for key figures or record codes. Keep answers focused and easy to scan.`;

      const promptInput = `LIVE ERP SNAPSHOT (Role-Filtered for ${userRole}):
${JSON.stringify(erpSnapshot)}

${recentHistory ? `RECENT CONVERSATION HISTORY:\n${recentHistory}\n\n` : ''}CURRENT USER MESSAGE:
${query}`;

      const interaction = await callGeminiWithRetry(() =>
        ai.interactions.create({
          model: 'gemini-4-hydrogen',
          system_instruction: systemInstruction,
          input: promptInput,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                reply: { type: 'string' },
                cardType: {
                  type: 'string',
                  enum: ['none', 'projects', 'inventory', 'requisitions', 'purchaseOrders', 'employees', 'payroll', 'metrics'],
                },
                cardTitle: { type: 'string' },
                matchedIds: {
                  type: 'array',
                  items: { type: 'number' },
                },
                metrics: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      label: { type: 'string' },
                      value: { type: 'string' },
                    },
                    required: ['label', 'value'],
                  },
                },
                navActions: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      label: { type: 'string' },
                      path: { type: 'string' },
                    },
                    required: ['label', 'path'],
                  },
                },
                suggestedFollowUps: {
                  type: 'array',
                  items: { type: 'string' },
                },
              },
              required: ['reply', 'cardType', 'suggestedFollowUps'],
            },
          },
        })
      );

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        return res.status(502).json({
          error: 'Assistant returned an empty response. Please try asking again.',
        });
      }

      let parsed: StructuredCardResponse;
      try {
        parsed = JSON.parse(rawText) as StructuredCardResponse;
      } catch {
        // If JSON parsing fails on edge output, still return the natural text safely
        return res.json({
          message: rawText,
          suggestedFollowUps: [
            'Summarize active project statuses',
            'Any low-stock materials to reorder?',
            'Pending approvals across modules',
          ],
        });
      }

      const structuredData = buildStructuredDataFromModelOutput(parsed, context);

      const actions = Array.isArray(parsed.navActions)
        ? parsed.navActions
            .filter((a) => {
              if (!a?.path || !a?.label) return false;
              const modKey = ROUTE_MODULE_MAP[a.path];
              if (!modKey) return false;
              return isPermitted(permittedModules, modKey);
            })
            .slice(0, 3)
            .map((a, idx) => ({
              id: `nav-${Date.now()}-${idx}`,
              type: 'navigate' as const,
              label: a.label,
              path: a.path,
            }))
        : [];

      const suggestedFollowUps = Array.isArray(parsed.suggestedFollowUps)
        ? parsed.suggestedFollowUps.filter((s) => typeof s === 'string' && s.trim()).slice(0, 3)
        : [];

      return res.json({
        message: parsed.reply,
        structuredData,
        actions: actions.length > 0 ? actions : undefined,
        suggestedFollowUps,
      });
    } catch (err: any) {
      let detailMessage = err?.message || 'Failed to reach assistant service.';
      let apiStatus = '';
      let errorReason = '';

      const candidatePayloads = [
        err?.body,
        err?.cause?.body,
        err?.error,
        err?.cause?.error,
      ];

      for (const p of candidatePayloads) {
        if (typeof p === 'string' && p.trim().length > 0) {
          try {
            const rawParsed = JSON.parse(p);
            const firstObj = Array.isArray(rawParsed) ? rawParsed[0] : rawParsed;
            if (firstObj?.error?.message) {
              detailMessage = firstObj.error.message;
              apiStatus = firstObj.error.status || apiStatus;
              if (Array.isArray(firstObj.error.details)) {
                const reasonEntry = firstObj.error.details.find((d: any) => typeof d?.reason === 'string');
                if (reasonEntry?.reason) errorReason = reasonEntry.reason;
              }
              break;
            }
          } catch {
            detailMessage = p;
            break;
          }
        }
      }

      const status = Number(err?.status || err?.statusCode || 500);
      console.warn(`[ERP Assistant API] ${status} ${apiStatus || errorReason || ''}: ${detailMessage}`);

      if (
        status === 403 ||
        errorReason === 'API_KEY_INVALID' ||
        String(detailMessage).includes('API_KEY_INVALID') ||
        String(detailMessage).includes('API key not valid') ||
        String(apiStatus).includes('PERMISSION_DENIED')
      ) {
        return res.status(status >= 400 && status < 500 ? status : 403).json({
          error: 'The configured GEMINI_API_KEY is invalid or missing. Please select or update your key in Settings > Secrets.',
          code: 'API_KEY_ERROR',
        });
      }
      if (
        status === 429 ||
        String(detailMessage).includes('RESOURCE_EXHAUSTED') ||
        String(apiStatus).includes('RESOURCE_EXHAUSTED')
      ) {
        return res.status(429).json({
          error: 'Assistant rate limit reached momentarily. Please wait a moment and try again.',
          code: 'RATE_LIMITED',
        });
      }
      return res.status(status >= 400 && status < 600 ? status : 500).json({
        error: detailMessage,
        code: apiStatus || errorReason || 'UPSTREAM_ERROR',
      });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Civanta ERP server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
