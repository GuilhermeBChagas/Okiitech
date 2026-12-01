'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { loginAdminDevSession } from '../services/cad-lab-api';

export interface AdminDevGateProps {
  onSuccess: () => void;
}

export function AdminDevGate({ onSuccess }: AdminDevGateProps) {
  const [secret, setSecret] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await loginAdminDevSession(secret);
      toast.success('Sessão administrativa liberada.');
      onSuccess();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Acesso negado.';
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg px-4 py-10">
      <Card className="w-full max-w-md">
        <CardContent className="p-6 sm:p-8">
          <Badge variant="warn">🔒 Acesso Restrito (Default Deny)</Badge>
          <h1 className="mt-3 text-xl font-extrabold text-ink">Painel Técnico CAD / SmartCarve</h1>
          <p className="mt-2 text-sm text-muted">
            Informe a chave administrativa local (
            <code className="font-mono">ADMIN_DEV_SECRET</code>) para acessar a bancada de geração
            DXF.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="adminSecret" className="mb-1.5 block text-xs font-bold text-muted">
                Chave Administrativa Local
              </label>
              <Input
                id="adminSecret"
                type="password"
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                placeholder="Digite a chave do .env.local"
                required
              />
            </div>
            <Button type="submit" variant="dark" isFullWidth isLoading={isLoading}>
              {isLoading ? 'Validando...' : 'Desbloquear Bancada CAD'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
AdminDevGate.displayName = 'AdminDevGate';
