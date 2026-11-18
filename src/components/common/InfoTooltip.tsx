import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle } from 'lucide-react';

interface InfoTooltipProps {
  text?: string;
  label?: string;
  title?: string;
  children: React.ReactNode;
  placement?: 'top' | 'bottom' | 'right' | 'left';
  maxWidth?: number;
  className?: string;
  fullWidth?: boolean;
}

export const InfoTooltip: React.FC<InfoTooltipProps> = ({
  text,
  label,
  title,
  children,
  placement = 'top',
  maxWidth = 210,
  className = '',
  fullWidth = false
}) => {
  const displayText = text ?? label ?? '';
  const [visible, setVisible] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; actualPlacement: 'top' | 'bottom' | 'right' | 'left' }>({
    top: 0,
    left: 0,
    actualPlacement: placement
  });
  const triggerRef = useRef<HTMLSpanElement | null>(null);

  const computePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 10;

    let actualPlacement = placement;
    if (placement === 'top' && rect.top < 110) actualPlacement = 'bottom';
    if (placement === 'bottom' && vh - rect.bottom < 110) actualPlacement = 'top';
    if (placement === 'right' && vw - rect.right < maxWidth + 24) actualPlacement = 'top';
    if (placement === 'left' && rect.left < maxWidth + 24) actualPlacement = 'top';

    let top = 0;
    let left = 0;

    if (actualPlacement === 'top') {
      top = rect.top - margin;
      left = Math.min(Math.max(rect.left + rect.width / 2, maxWidth / 2 + 12), vw - maxWidth / 2 - 12);
    } else if (actualPlacement === 'bottom') {
      top = rect.bottom + margin;
      left = Math.min(Math.max(rect.left + rect.width / 2, maxWidth / 2 + 12), vw - maxWidth / 2 - 12);
    } else if (actualPlacement === 'right') {
      top = Math.min(Math.max(rect.top + rect.height / 2, 48), vh - 48);
      left = rect.right + margin;
    } else {
      top = Math.min(Math.max(rect.top + rect.height / 2, 48), vh - 48);
      left = rect.left - margin;
    }

    setCoords({ top, left, actualPlacement });
  };

  useEffect(() => {
    if (!visible) return;
    computePosition();
    const handleScrollOrResize = () => computePosition();
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [visible, placement]);

  const getTransform = () => {
    if (coords.actualPlacement === 'top') return 'translate(-50%, -100%)';
    if (coords.actualPlacement === 'bottom') return 'translate(-50%, 0)';
    if (coords.actualPlacement === 'right') return 'translate(0, -50%)';
    return 'translate(-100%, -50%)';
  };

  return (
    <>
      <span
        ref={triggerRef}
        className={className}
        style={{
          display: fullWidth ? 'flex' : 'inline-flex',
          alignItems: 'center',
          width: fullWidth ? '100%' : undefined
        }}
        onMouseEnter={() => {
          computePosition();
          setVisible(true);
        }}
        onMouseLeave={() => setVisible(false)}
        onFocus={() => {
          computePosition();
          setVisible(true);
        }}
        onBlur={() => setVisible(false)}
      >
        {children}
      </span>
      {visible &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="tooltip"
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              transform: getTransform(),
              maxWidth,
              zIndex: 99999,
              pointerEvents: 'none',
              padding: '5px 8px',
              borderRadius: '6px',
              backgroundColor: 'rgba(15, 23, 42, 0.96)',
              color: '#f1f5f9',
              border: '1px solid rgba(51, 65, 85, 0.85)',
              boxShadow: '0 8px 18px rgba(15, 23, 42, 0.22)',
              backdropFilter: 'blur(4px)',
              fontSize: '10px',
              lineHeight: 1.35
            }}
          >
            {title && (
              <div
                style={{
                  fontSize: '9px',
                  lineHeight: 1.25,
                  fontWeight: 600,
                  color: '#7dd3fc',
                  marginBottom: '2px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em'
                }}
              >
                {title}
              </div>
            )}
            <div style={{ fontSize: '10px', lineHeight: 1.35, fontWeight: 400, color: '#f1f5f9' }}>
              {displayText}
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

interface HelpTipProps {
  text?: string;
  label?: string;
  title?: string;
  placement?: 'top' | 'bottom' | 'right' | 'left';
  size?: number;
  className?: string;
}

export const HelpTip: React.FC<HelpTipProps> = ({
  text,
  label,
  title,
  placement = 'top',
  size = 12,
  className = ''
}) => {
  const displayText = text ?? label ?? '';
  return (
    <InfoTooltip text={displayText} title={title} placement={placement}>
      <span
        tabIndex={0}
        aria-label={title || displayText}
        className={className}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#94a3b8',
          cursor: 'help',
          marginLeft: '4px',
          verticalAlign: 'middle'
        }}
      >
        <HelpCircle size={size} />
      </span>
    </InfoTooltip>
  );
};
