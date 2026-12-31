// VERSIÓN DE PRUEBA (rama prueba/gastro, nunca se fusiona).
if (process.env.VERCEL_ENV === 'production') throw new Error('La versión de prueba no puede publicarse en producción')

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Se sustituyen al compilar: aunque quede algún cliente sin cambiar, no conoce la base de datos real ni ninguna clave
  env: {
    NEXT_PUBLIC_SUPABASE_URL: 'https://prueba.invalid',
    NEXT_PUBLIC_SUPABASE_ANON_KEY: 'prueba',
    SUPABASE_SERVICE_ROLE_KEY: 'prueba',
    OPENAI_API_KEY: 'prueba',
    CRON_SECRET: 'prueba',
    VAPID_PRIVATE_KEY: '',
    MYBRAIN_ALLOWED_FAMILY_IDS: '22222222-2222-4222-8222-222222222222',
  },
};

export default nextConfig;
