'use client';
import { tx } from '@/i18n';
import { DashArea } from '@/app/Area';

const ROLES = ['dealer'];

export default function Layout({ children }) {
  return <DashArea roles={ROLES}>{tx(children)}</DashArea>;
}
