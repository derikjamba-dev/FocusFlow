import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'FocusFlow',
    short_name: 'FocusFlow',
    description: 'Smart task prioritization and focus sessions',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    lang: 'en',
    background_color: '#07080d',
    theme_color: '#07080d',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
