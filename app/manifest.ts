import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return { name: 'Jataka', short_name: 'Jataka', description: 'Full Vedic birth charts, ready for any AI', start_url: '/', display: 'standalone', background_color: '#eef4f0', theme_color: '#0f3d33', icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }] };
}
