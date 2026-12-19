import React, { useState, useEffect } from 'react';
import { getApiBaseUrl, isMockMode, setMockMode } from '@/services/api/client';
import { Database, Server, RefreshCw } from 'lucide-react';

export interface MockModeToggleProps {
  className?: string;
  showApiUrl?: boolean;
}

export const MockModeToggle: React.FC<MockModeToggleProps> = ({ className = '', showApiUrl = false }) => {
  const [mock, setMock] = useState<boolean>(isMockMode());
  const [healthState, setHealthState] = useState<'checking' | 'connected' | 'db_down' | 'api_down'>('checking');
  const apiUrl = getApiBaseUrl();

  useEffect(() => {
    const handleModeChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ enabled: boolean }>;
      if (customEvent.detail !== undefined) {
        setMock(customEvent.detail.enabled);
      } else {
        setMock(isMockMode());
      }
    };

    window.addEventListener('medbazar:mock-mode-changed', handleModeChange);
    return () => window.removeEventListener('medbazar:mock-mode-changed', handleModeChange);
  }, []);

  useEffect(() => {
    if (mock) return;
    let cancelled = false;
    setHealthState('checking');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);

    fetch(`${apiUrl}/health`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error('Health HTTP error');
        const body = await res.json().catch(() => null);
        const dbStatus = body?.data?.database;
        if (!cancelled) {
          setHealthState(dbStatus === 'CONNECTED' ? 'connected' : 'db_down');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHealthState('api_down');
        }
      })
      .finally(() => clearTimeout(timer));

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [mock, apiUrl]);

  const handleToggle = () => {
    const nextMode = !mock;
    setMock(nextMode);
    setMockMode(nextMode);
  };

  return (
    <div className={`inline-flex flex-wrap items-center gap-2 text-label ${className}`}>
      <button
        type="button"
        onClick={handleToggle}
        title={mock ? 'Switch to Real REST API mode' : 'Switch to Mock Data mode'}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-medium transition-colors border ${
          mock
            ? 'bg-status-warning-bg text-status-warning border-status-warning-border hover:opacity-90'
            : 'bg-status-success-bg text-status-success border-status-success-border hover:opacity-90'
        }`}
      >
        {mock ? (
          <>
            <Database className="w-3.5 h-3.5" strokeWidth={1.7} />
            <span>Mock</span>
          </>
        ) : (
          <>
            <Server className="w-3.5 h-3.5" strokeWidth={1.7} />
            <span>Live API</span>
          </>
        )}
        <RefreshCw className="w-3 h-3 opacity-70" strokeWidth={1.7} />
      </button>

      {!mock && healthState !== 'checking' && (
        <span
          title={
            healthState === 'connected'
              ? 'Backend & PostgreSQL online'
              : healthState === 'db_down'
              ? 'Backend online, PostgreSQL disconnected'
              : 'Backend API server unreachable'
          }
          className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[11px] font-medium border ${
            healthState === 'connected'
              ? 'bg-status-success-bg text-status-success border-status-success-border'
              : healthState === 'db_down'
              ? 'bg-status-warning-bg text-status-warning border-status-warning-border'
              : 'bg-status-danger-bg text-status-danger border-status-danger-border'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              healthState === 'connected'
                ? 'bg-status-success'
                : healthState === 'db_down'
                ? 'bg-status-warning'
                : 'bg-status-danger'
            }`}
          />
          {healthState === 'connected' ? 'DB online' : healthState === 'db_down' ? 'DB offline' : 'API offline'}
        </span>
      )}

      {showApiUrl && (
        <span className="text-label text-ink-muted hidden sm:inline" title="Current API endpoint">
          {mock ? 'Isolated mock store' : apiUrl}
        </span>
      )}
    </div>
  );
};
