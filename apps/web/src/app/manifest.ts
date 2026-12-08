import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'FocusFlow',
    short_name: 'FocusFlow',
    description: 'Smart task prioritization and focus sessions',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#07080d',
    theme_color: '#07080d',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
    ],
  };
}
