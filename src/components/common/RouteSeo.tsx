import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const SITE_ORIGIN = 'https://civanta.ng';
const DEFAULT_TITLE = 'Civanta – Construction ERP Platform for Modern Builders';
const DEFAULT_DESCRIPTION =
  'Manage construction projects, procurement, inventory, HR, payroll, and accounting in one isolated workspace with Civanta ERP. Start your free trial today.';

interface RouteMeta {
  title: string;
  description: string;
  canonicalPath: string;
  robots?: string;
}

const PUBLIC_ROUTE_META: Record<string, RouteMeta> = {
  '/': {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    canonicalPath: '/',
  },
  '/landing': {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    canonicalPath: '/',
  },
  '/features': {
    title: 'Features – Civanta Construction ERP',
    description:
      'Explore project tracking, BOQ management, requisition approvals, inventory control, procurement, HR, payroll, and accounting built for construction firms.',
    canonicalPath: '/features',
  },
  '/modules': {
    title: 'ERP Modules – Civanta Construction ERP',
    description:
      'Discover Civanta’s integrated modules for projects, procurement, warehouse stock, HR, payroll, RMC batching, fleet, contracts, and financial accounting.',
    canonicalPath: '/modules',
  },
  '/workflows': {
    title: 'Approval Workflows – Civanta Construction ERP',
    description:
      'Automate multi-stage site requisitions, purchase orders, payment vouchers, leave approvals, and material dispatches with full audit accountability.',
    canonicalPath: '/workflows',
  },
  '/benefits': {
    title: 'Benefits for Builders – Civanta Construction ERP',
    description:
      'Cut project overspending, prevent stock loss, speed up approvals, and manage multi-site construction operations from one secure ERP workspace.',
    canonicalPath: '/benefits',
  },
  '/security': {
    title: 'Security & Data Isolation – Civanta Construction ERP',
    description:
      'Strict multi-company data isolation, role-based access control, row-level database security, and private company storage built into Civanta ERP.',
    canonicalPath: '/security',
  },
  '/preview': {
    title: 'Platform Preview – Civanta Construction ERP',
    description:
      'Preview the Civanta Construction ERP workspace across executive dashboards, site tracking, inventory control, procurement, and payroll management.',
    canonicalPath: '/preview',
  },
  '/signup': {
    title: 'Register Your Company – Civanta Construction ERP',
    description:
      'Create your isolated Civanta Construction ERP company workspace and start your 14-day enterprise trial in minutes.',
    canonicalPath: '/signup',
  },
  '/login': {
    title: 'Sign In – Civanta Construction ERP',
    description:
      'Sign in to your Civanta Construction ERP company workspace to manage projects, procurement, inventory, HR, payroll, and accounting.',
    canonicalPath: '/login',
  },
};

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export const RouteSeo: React.FC = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : '/';
    const publicMeta = PUBLIC_ROUTE_META[normalized];

    if (publicMeta) {
      const canonicalUrl = `${SITE_ORIGIN}${publicMeta.canonicalPath}`;
      document.title = publicMeta.title;
      upsertMeta('name', 'title', publicMeta.title);
      upsertMeta('name', 'description', publicMeta.description);
      upsertMeta('name', 'robots', publicMeta.robots || 'index, follow');
      upsertMeta('property', 'og:title', publicMeta.title);
      upsertMeta('property', 'og:description', publicMeta.description);
      upsertMeta('property', 'og:url', canonicalUrl);
      upsertMeta('name', 'twitter:title', publicMeta.title);
      upsertMeta('name', 'twitter:description', publicMeta.description);
      upsertMeta('name', 'twitter:url', canonicalUrl);
      upsertCanonical(canonicalUrl);
    } else {
      const privateUrl = `${SITE_ORIGIN}${normalized}`;
      upsertMeta('name', 'robots', 'noindex, nofollow');
      upsertCanonical(privateUrl);
    }
  }, [pathname]);

  return null;
};
