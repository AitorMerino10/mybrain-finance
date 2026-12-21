import MyBrainShell from '@/components/mybrain/MyBrainShell'

// Cada página comprueba la sesión y el acceso (requireMyBrainUser / página de inicio).
export default function MyBrainLayout({ children }: { children: React.ReactNode }) {
  return <MyBrainShell>{children}</MyBrainShell>
}
