'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '../api';
import { onSessionChange, sessionKey, setSessionKey } from '../session';
import type { KycStatus, UserRole } from '../types';

export type { UserRole };

export interface AuthUser {
  id: string;
  role: UserRole;
  name: string;
  email: string;
  company: string;
  kycStatus: KycStatus;
  /** True after a first sign-in by mobile OTP, until the company details are saved. */
  needsDetails: boolean;
}

interface AuthContextProps {
  user: AuthUser | null;
  isLoading: boolean;
  /** Signs in and returns the user. Throws an error with a readable message if it fails. */
  signIn: (email: string, password: string) => Promise<AuthUser>;
  /** Makes an account and signs in. */
  register: (form: Record<string, unknown>) => Promise<AuthUser>;
  /** Sends an OTP by SMS. A new number gets a transporter account. Phone is like +919876543210. */
  sendCode: (phone: string) => Promise<void>;
  signInWithCode: (phone: string, code: string) => Promise<AuthUser>;
  /** Loads the account again, for example after its verification status changes. */
  refresh: () => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextProps | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  // Changes on every sign-in or sign-out, so a slow reply for an old session is ignored.
  const session = useRef(0);

  const refresh = useCallback(async () => {
    const current = session.current;
    const me = await api.me();
    const next: AuthUser = {
      id: me.id, role: me.role, name: me.full_name, email: me.email, company: me.company_name, kycStatus: me.kyc_status,
      needsDetails: me.needs_details,
    };
    if (current === session.current) setUser(next);
    return next;
  }, []);

  useEffect(() => {
    const load = () => {
      session.current++;
      if (!sessionKey()) { setUser(null); setIsLoading(false); return; }
      refresh().catch((error) => console.warn('Could not load the account:', error)).finally(() => setIsLoading(false));
    };
    load();
    return onSessionChange(load);
  }, [refresh]);

  const start = async (asked: Promise<{ token: string }>) => {
    const { token } = await asked;
    setSessionKey(token);
    return refresh();
  };
  const sendCode = (phone: string) => api.sendLoginCode(phone);
  const signInWithCode = (phone: string, code: string) => start(api.loginWithCode(phone, code));
  const signIn = (email: string, password: string) => start(api.login(email.trim(), password));
  const register = (form: Record<string, unknown>) => start(api.register(form));
  const logout = async () => {
    await api.logout().catch(console.warn);
    setSessionKey(null);
    router.push('/');
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, signIn, register, sendCode, signInWithCode, refresh, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
