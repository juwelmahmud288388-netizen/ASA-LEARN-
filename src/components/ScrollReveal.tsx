import React, { useEffect, useRef, useState } from 'react';

export type ScrollRevealVariant = 'default' | 'soft' | 'card' | 'left' | 'right';

interface ScrollRevealProps {
  children: React.ReactNode;
  className?: string;
  variant?: ScrollRevealVariant;
  delay?: number;
  as?: 'div' | 'section';
}

export const ScrollReveal: React.FC<ScrollRevealProps> = ({
  children,
  className = '',
  variant = 'default',
  delay = 0,
  as = 'div',
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    return false;
  });

  useEffect(() => {
    if (visible) return;
    const el = ref.current;
    if (!el || typeof window === 'undefined') {
      setVisible(true);
      return;
    }

    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      typeof IntersectionObserver === 'undefined'
    ) {
      setVisible(true);
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.top <= window.innerHeight * 0.96) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top <= window.innerHeight) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      {
        threshold: 0.05,
        rootMargin: '0px 0px -24px 0px',
      }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);

  const variantClass =
    variant === 'card'
      ? 'scroll-reveal-card'
      : variant === 'soft'
        ? 'scroll-reveal-soft'
        : 'scroll-reveal';

  const cappedDelay = Math.max(0, Math.min(delay, 240));
  const Component = as;

  return (
    <Component
      ref={ref}
      style={
        cappedDelay > 0
          ? ({ '--reveal-delay': `${cappedDelay}ms` } as React.CSSProperties)
          : undefined
      }
      className={`${variantClass} ${visible ? 'is-visible' : ''} ${className}`.trim()}
    >
      {children}
    </Component>
  );
};
