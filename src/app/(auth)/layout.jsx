'use client';
import { tx } from '@/i18n';
import { AuthArea } from '@/app/Area';

export default function Layout({ children }) {
  return <AuthArea>{tx(children)}</AuthArea>;
}
