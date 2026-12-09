import { tx } from '@/i18n';
import { MapPinOff } from 'lucide-react';
import { Button, EmptyState } from '../../components/ui';

export default function NotFound() {
  return (
    <div className="container-page py-20">
      <EmptyState icon={MapPinOff} title={tx("Page not found")} message={tx("The page you're looking for doesn't exist or has moved.")} action={<><Button to="/">{tx("Go home")}</Button><Button variant="secondary" to="/cars">{tx("Browse cars")}</Button></>} />
    </div>
  );
}
