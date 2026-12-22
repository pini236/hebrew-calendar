/** The few shapes every screen is built from: Astryx components with the app's defaults */
import type { ComponentProps, ReactNode } from 'react';
import { Heading } from '@astryxdesign/core/Heading';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Switch } from '@astryxdesign/core/Switch';
import { Text } from '@astryxdesign/core/Text';
import { Icon } from './Icon';

export const V = VStack;
export const H = HStack;

/** Text that takes its size and colour from where it sits */
export function T(p: Omit<ComponentProps<typeof Text>, 'type' | 'color'>) {
  return <Text type="inherit" color="inherit" {...p} />;
}

/** One choice of a few, side by side */
export function Seg<K extends string>({ label, value, options, onChange, size = 'md', hug }: { label: string; value: K; options: [K, string][]; onChange: (k: K) => void; size?: 'sm' | 'md'; hug?: boolean }) {
  return (
    <SegmentedControl className="seg" label={label} value={value} onChange={(v) => onChange(v as K)} layout={hug ? 'hug' : 'fill'} size={size}>
      {options.map(([k, l]) => (
        <SegmentedControlItem key={k} value={k} label={l} />
      ))}
    </SegmentedControl>
  );
}

/** A setting that is on or off, as a full-width row */
export function Toggle({ id, label, sub, checked, disabled, onChange }: { id: string; label: string; sub?: string; checked: boolean; disabled?: boolean; onChange: (on: boolean) => void }) {
  return (
    <V className="toggle">
      <Switch id={id} label={label} description={sub} value={checked} isDisabled={disabled} onChange={(on) => onChange(on)} labelPosition="start" labelSpacing="spread" width="100%" />
    </V>
  );
}

/** A section's name above its rows */
export function SecHead({ id, children, end }: { id?: string; children: ReactNode; end?: ReactNode }) {
  return (
    <H className="sec-head" align="center" justify="between" gap={2}>
      <Heading level={3} id={id}>
        {children}
      </Heading>
      {end}
    </H>
  );
}

/** A row that opens another screen */
export function LinkRow({ icon, label, sub, end, onClick }: { icon?: string; label: ReactNode; sub?: ReactNode; end?: ReactNode; onClick: () => void }) {
  return (
    <button className="link-row" onClick={onClick}>
      {icon && <Icon name={icon} size={22} />}
      <T className="lr-text">
        {label}
        {sub && <small>{sub}</small>}
      </T>
      {end && <T className="lr-end">{end}</T>}
      <Icon name="next" size={18} />
    </button>
  );
}
