'use client';

import type { ReactNode } from 'react';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ApiError, getMeApi, getRolesApi, loginApi, logoutApi } from '@/lib/api-client';
import type { AuthenticatedUser, RoleDefinition } from '@/lib/roles';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'error';

interface AuthContextValue {
  status: AuthStatus;
  user: AuthenticatedUser | null;
  roles: RoleDefinition[];
  errorMessage: string | null;
  refreshSession: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const refreshSession = useCallback(async () => {
    setStatus('loading');
    setErrorMessage(null);

    try {
      const meResult = await getMeApi();
      setUser(meResult.user);

      try {
        const rolesResult = await getRolesApi();
        setRoles(rolesResult.roles);
      } catch {
        setRoles([]);
      }

      setStatus('authenticated');
    } catch (error) {
      if (error instanceof ApiError && (error.statusCode === 401 || error.statusCode === 403)) {
        setUser(null);
        setRoles([]);
        setStatus('unauthenticated');
        return;
      }

      setUser(null);
      setStatus('error');
      setErrorMessage(
        error instanceof Error
          ? `Unable to reach authentication service: ${error.message}`
          : 'Unable to reach authentication service.',
      );
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshSession();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshSession]);

  useEffect(() => {
    if (status === 'unauthenticated' && pathname !== '/login') {
      router.replace('/login');
    } else if (status === 'authenticated' && pathname === '/login') {
      router.replace('/');
    }
  }, [status, pathname, router]);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await loginApi(email, password);
    setUser(result.user);
    setRoles(result.roles);
    setErrorMessage(null);
    setStatus('authenticated');
    router.replace('/');
  }, [router]);

  const signOut = useCallback(async () => {
    try {
      await logoutApi();
    } finally {
      setUser(null);
      setRoles([]);
      setStatus('unauthenticated');
      router.replace('/login');
    }
  }, [router]);

  return (
    <AuthContext.Provider
      value={{
        status,
        user,
        roles,
        errorMessage,
        refreshSession,
        signIn,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
