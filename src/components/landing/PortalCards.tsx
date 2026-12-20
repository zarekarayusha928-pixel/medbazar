import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calculator, ShieldCheck, ShoppingBag } from 'lucide-react';
import { Card } from '@/components/ui/Card';

export const PortalCards: React.FC = () => {
  const portals = [
    {
      to: '/customer',
      title: 'Customer Marketplace',
      description: 'Search, order and track medicines',
      icon: ShoppingBag,
      tint: 'bg-tint-lime-bg text-tint-lime-fg',
    },
    {
      to: '/pharmacy',
      title: 'Pharmacy & POS',
      description: 'Inventory, billing and expiry alerts',
      icon: Calculator,
      tint: 'bg-tint-lime-bg text-tint-lime-fg',
    },
    {
      to: '/admin',
      title: 'Platform Admin',
      description: 'Approvals, users and audit logs',
      icon: ShieldCheck,
      tint: 'bg-tint-lime-bg text-tint-lime-fg',
    },
  ];

  return (
    <section
      className="grid grid-cols-1 min-[901px]:grid-cols-3 gap-4"
      aria-label="Med Bazar portals"
    >
      {portals.map((portal) => {
        const Icon = portal.icon;
        return (
          <Link
            key={portal.to}
            to={portal.to}
            className="group block focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-card"
          >
            <Card
              hoverable
              className="px-5 py-4 flex items-center justify-between gap-4 h-full"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${portal.tint}`}
                  aria-hidden="true"
                >
                  <Icon className="w-5 h-5" strokeWidth={1.7} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-card-title text-ink truncate">
                    {portal.title}
                  </h2>
                  <p className="text-label-md text-ink-muted truncate mt-0.5">
                    {portal.description}
                  </p>
                </div>
              </div>
              <ArrowRight
                className="w-4 h-4 text-ink-muted shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink"
                strokeWidth={1.7}
                aria-hidden="true"
              />
            </Card>
          </Link>
        );
      })}
    </section>
  );
};
