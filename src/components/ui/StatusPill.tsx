import React from 'react';
import { Badge, BadgeProps, BadgeVariant } from './Badge';

export interface StatusPillProps extends Omit<BadgeProps, 'variant'> {
  status?: string;
  variant?: BadgeVariant;
  label?: string;
}

const STATUS_VARIANT_MAP: Record<string, { variant: BadgeVariant; label?: string }> = {
  ACTIVE: { variant: 'lime', label: 'Active' },
  APPROVED: { variant: 'success', label: 'Approved' },
  DELIVERED: { variant: 'success', label: 'Delivered' },
  PAID: { variant: 'success', label: 'Paid' },
  IN_STOCK: { variant: 'success', label: 'In stock' },
  MONITOR: { variant: 'lime', label: 'Monitor' },
  VERIFIED: { variant: 'success', label: 'Verified' },
  RECEIVED: { variant: 'success', label: 'Received' },
  COMPLETED: { variant: 'success', label: 'Completed' },
  CONFIRMED: { variant: 'info', label: 'Confirmed' },
  PREPARING: { variant: 'info', label: 'Preparing' },
  READY: { variant: 'lime', label: 'Ready' },
  OUT_FOR_DELIVERY: { variant: 'info', label: 'Out for delivery' },
  IN_TRANSIT: { variant: 'info', label: 'In transit' },
  ASSIGNED: { variant: 'info', label: 'Assigned' },
  PENDING: { variant: 'warning', label: 'Pending' },
  PENDING_REVIEW: { variant: 'warning', label: 'In review' },
  IN_REVIEW: { variant: 'warning', label: 'In review' },
  PRESCRIPTION_REVIEW: { variant: 'warning', label: 'Rx review' },
  NEEDS_INFORMATION: { variant: 'warning', label: 'Needs info' },
  LOW_STOCK: { variant: 'warning', label: 'Low stock' },
  SOON: { variant: 'warning', label: 'Soon' },
  EXPIRING: { variant: 'warning', label: 'Expiring soon' },
  UPLOADED: { variant: 'info', label: 'Uploaded' },
  SUSPENDED: { variant: 'danger', label: 'Suspended' },
  REJECTED: { variant: 'danger', label: 'Rejected' },
  CANCELLED: { variant: 'danger', label: 'Cancelled' },
  FAILED: { variant: 'danger', label: 'Failed' },
  OUT_OF_STOCK: { variant: 'danger', label: 'Out of stock' },
  CRITICAL: { variant: 'danger', label: 'Critical' },
  EXPIRED: { variant: 'danger', label: 'Expired' },
  INACTIVE: { variant: 'neutral', label: 'Inactive' },
  DRAFT: { variant: 'neutral', label: 'Draft' },
  REFUNDED: { variant: 'neutral', label: 'Refunded' },
};

function formatStatusLabel(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase());
}

export const StatusPill: React.FC<StatusPillProps> = ({
  status,
  variant,
  label,
  children,
  size = 'sm',
  ...props
}) => {
  const key = status ? status.toUpperCase().replace(/\s+/g, '_') : '';
  const mapped = STATUS_VARIANT_MAP[key];
  const resolvedVariant = variant ?? mapped?.variant ?? 'neutral';
  const content = children ?? label ?? mapped?.label ?? (status ? formatStatusLabel(status) : '—');

  return (
    <Badge variant={resolvedVariant} size={size} {...props}>
      {content}
    </Badge>
  );
};
