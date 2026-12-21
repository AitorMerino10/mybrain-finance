import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'MyBrain finance',
    short_name: 'MyBrain',
    description: 'Gestión de finanzas personales y familiares',
    start_url: '/mybrain',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#071A2B',
    theme_color: '#071A2B',
    icons: [
      { src: '/icono/rounded/192?v=4', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icono/rounded/512?v=4', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icono/512?v=4', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
