import * as React from 'react';

import { cn } from '__SCOPE__/ui/lib/utils';
import { Button } from '__SCOPE__/ui/components/button';

/**
 * An icon button in the integration status page header (logs, the label
 * key). `count` shows a small number on its corner; `alert` makes it red.
 * Forwards its props so a Sheet or Popover trigger can wrap it with asChild.
 */
function IntegrationStatusToolButton({
  label,
  count,
  alert = false,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Button>, 'aria-label'> & {
  /** Accessible name and tooltip: the button only shows an icon. */
  label: string;
  count?: number;
  alert?: boolean;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={count ? `${label} (${count})` : label}
      title={label}
      className={cn(
        'relative rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground [&_svg:not([class*=size-])]:size-[18px]',
        className,
      )}
      {...props}
    >
      {children}
      {count ? (
        <span
          aria-hidden="true"
          className={cn(
            'absolute -top-1.5 -right-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] leading-none font-bold tabular-nums ring-2 ring-background',
            alert ? 'bg-destructive' : 'bg-primary',
            'text-primary-foreground',
          )}
        >
          {count}
        </span>
      ) : null}
    </Button>
  );
}

export { IntegrationStatusToolButton };
