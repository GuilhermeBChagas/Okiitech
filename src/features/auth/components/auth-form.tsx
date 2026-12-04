'use client';

import { LogIn, Mail, UserPlus } from 'lucide-react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs } from '@/components/ui/tabs';
import {
  sanitizeNextPath,
  signInWithEmailPassword,
  signInWithGoogleOAuth,
  signUpWithEmailPassword,
} from '../services/auth-service';

const loginSchema = z.object({
  email: z.string().email('Informe um e-mail válido.'),
  password: z.string().min(6, 'A senha precisa ter pelo menos 6 caracteres.'),
});

const registerSchema = loginSchema.extend({
  fullName: z.string().trim().min(2, 'Informe seu nome completo.'),
});

export interface AuthFormProps {
  nextPath: string;
  isGoogleEnabled: boolean;
}

export function AuthForm({ nextPath, isGoogleEnabled }: AuthFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const safeNext = sanitizeNextPath(nextPath, '/meus-pedidos');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      if (mode === 'login') {
        const parsed = loginSchema.safeParse({ email, password });
        if (!parsed.success) {
          toast.error(parsed.error.issues[0]?.message ?? 'Dados inválidos.');
          return;
        }
        await signInWithEmailPassword(parsed.data.email, parsed.data.password);
        toast.success('Sessão iniciada com sucesso!');
        router.push(safeNext);
        router.refresh();
      } else {
        const parsed = registerSchema.safeParse({ fullName, email, password });
        if (!parsed.success) {
          toast.error(parsed.error.issues[0]?.message ?? 'Dados inválidos.');
          return;
        }
        const res = await signUpWithEmailPassword(parsed.data);
        if (res.session) {
          toast.success('Conta criada e sessão iniciada!');
          router.push(safeNext);
          router.refresh();
        } else {
          toast.success('Conta criada! Verifique seu e-mail para confirmar o acesso.');
          setMode('login');
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha na autenticação.';
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    try {
      await signInWithGoogleOAuth(safeNext);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao conectar com Google.';
      toast.error(msg);
    }
  };

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader className="space-y-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-11 place-items-center rounded-xl border border-border bg-surface">
            <Image
              src="/images/okiitech-icon.png"
              alt="Okiitech"
              width={28}
              height={28}
              className="size-7 object-contain"
            />
          </span>
          <div>
            <h1 className="text-lg font-extrabold text-ink">
              {mode === 'login' ? 'Entrar na Okiitech' : 'Criar Conta'}
            </h1>
            <p className="text-xs text-muted">
              Acompanhe seus pedidos e medidas personalizadas a laser.
            </p>
          </div>
        </div>

        <Tabs
          value={mode}
          onChange={(v) => setMode(v as 'login' | 'register')}
          options={[
            { value: 'login', label: 'Entrar' },
            { value: 'register', label: 'Criar Conta' },
          ]}
        />
      </CardHeader>

      <CardContent className="space-y-4">
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' ? (
            <Input
              label="Nome completo"
              type="text"
              autoComplete="name"
              placeholder="Ex: Maria Oliveira"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          ) : null}

          <Input
            label="E-mail"
            type="email"
            autoComplete="email"
            placeholder="voce@empresa.com.br"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <Input
            label="Senha"
            type="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            placeholder="Mínimo 6 caracteres"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <Button type="submit" variant="primary" isFullWidth isLoading={isSubmitting}>
            {mode === 'login' ? <LogIn className="size-4" /> : <UserPlus className="size-4" />}
            {mode === 'login' ? 'Entrar' : 'Criar minha conta'}
          </Button>
        </form>

        {isGoogleEnabled ? (
          <>
            <div className="relative py-1 text-center text-xs text-muted">
              <span className="bg-surface px-2 relative z-10">ou</span>
              <span className="absolute inset-x-0 top-1/2 h-px bg-border" />
            </div>

            <Button type="button" variant="outline" isFullWidth onClick={handleGoogle}>
              <Mail className="size-4" />
              Continuar com Google
            </Button>
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
AuthForm.displayName = 'AuthForm';
