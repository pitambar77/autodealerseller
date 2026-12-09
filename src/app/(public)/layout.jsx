'use client';
import { tx } from '@/i18n';
import { PublicArea } from '@/app/Area';

export default function Layout({ children }) {
  return <PublicArea>{tx(children)}</PublicArea>;
}
