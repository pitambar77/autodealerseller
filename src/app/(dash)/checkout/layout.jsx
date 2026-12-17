'use client';
import { tx } from '@/i18n';
import { DashArea, SELLERS } from '@/app/Area';

const ROLES = SELLERS;

export default function Layout({ children }) {
  return <DashArea roles={ROLES}>{tx(children)}</DashArea>;
}
