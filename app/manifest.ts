import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return { name: 'Jataka', short_name: 'Jataka', description: 'Full Vedic birth charts, ready for any AI', start_url: '/', display: 'standalone', background_color: '#05070f', theme_color: '#05070f', icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }] };
}
