'use client';
import { tx } from '@/i18n';
import { DashArea } from '@/app/Area';

const ROLES = ['seller'];

export default function Layout({ children }) {
  return <DashArea roles={ROLES}>{tx(children)}</DashArea>;
}
