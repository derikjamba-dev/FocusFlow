import Image from 'next/image';
import { cn } from '../../lib/utils';

interface LogoProps {
  size?: number;
  className?: string;
}

/**
 * FocusFlow brand mark. Kept as a single component so web, PWA and auth
 * screens always render the same asset.
 */
export function Logo({ size = 32, className }: LogoProps) {
  return (
    <Image
      src="/icon-192.png"
      alt=""
      aria-hidden
      width={size}
      height={size}
      className={cn('rounded-full', className)}
      unoptimized
    />
  );
}
