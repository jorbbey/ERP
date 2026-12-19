import React, { useState, useEffect } from 'react';
import { Building2 } from 'lucide-react';
import type { Company } from '../../types';

interface CompanyLogoProps {
  company?: Partial<Company> | null;
  size?: number;
  borderRadius?: number | string;
  showBorder?: boolean;
  alt?: string;
}

const isSafeLogoSrc = (src?: string): boolean => {
  if (!src) return false;
  const trimmed = src.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('data:image/')
  );
};

/**
 * Neutral multi-tenant company logo component.
 * Displays the company's uploaded logo when present and valid.
 * Never falls back to the parent software brand (Civanta) logo.
 */
export const CompanyLogo: React.FC<CompanyLogoProps> = ({
  company,
  size = 32,
  borderRadius = 8,
  showBorder = true,
  alt
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const src = company?.logoPath;

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const showImage = isSafeLogoSrc(src) && !imgFailed;
  const initials = (company?.code || company?.name || 'CO')
    .trim()
    .replace(/[^A-Za-z0-9]/g, '')
    .slice(0, 2)
    .toUpperCase();

  if (showImage) {
    return (
      <div
        style={{
          width: size,
          height: size,
          borderRadius,
          overflow: 'hidden',
          backgroundColor: '#ffffff',
          border: showBorder ? '1px solid #e2e8f0' : 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          padding: Math.max(2, Math.floor(size * 0.08))
        }}
      >
        <img
          src={src}
          alt={alt || `${company?.name || 'Company'} Logo`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
        />
      </div>
    );
  }

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius,
        backgroundColor: '#f1f5f9',
        border: showBorder ? '1px dashed #cbd5e1' : 'none',
        color: '#475569',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        fontSize: Math.max(10, Math.floor(size * 0.34)),
        fontWeight: 700,
        letterSpacing: '0.02em'
      }}
      title={company?.name ? `${company.name} (No logo uploaded)` : 'Upload company logo in Settings'}
    >
      {size >= 28 ? <Building2 size={Math.max(14, Math.floor(size * 0.52))} strokeWidth={1.75} /> : initials}
    </div>
  );
};
