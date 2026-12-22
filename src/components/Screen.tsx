import { useEffect, useRef, type ReactNode } from 'react';
import { tr } from '../lib/i18n';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from './Icon';
import { H, V } from './ui';

/**
 * A pushed full-height screen (location, notifications, go-to-date, event editor).
 * It slides over the tabs with a back button; Escape and the phone's back gesture close it.
 */
export function Screen({ title, onClose, children, action }: { title: string; onClose: () => void; children: ReactNode; action?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus?.({ preventScroll: true });
    };
  }, [onClose]);
  return (
    <V className="screen" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
      <H as="header" className="screen-bar" align="center" gap={1}>
        <IconButton variant="ghost" icon={<Icon name="back" size={24} />} label={tr('חזרה', 'Back')} onClick={onClose} />
        <Heading level={2}>{title}</Heading>
        <V className="screen-action">{action}</V>
      </H>
      <V className="screen-body">{children}</V>
    </V>
  );
}
