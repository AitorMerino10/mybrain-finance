export default function GuideProgressBar({ total, completed }: { total: number; completed: number }) {
  return (
    <div role="progressbar" aria-label="Pasos completados" aria-valuemin={0} aria-valuemax={total} aria-valuenow={completed} className="flex gap-1">
      {Array.from({ length: total }, (_, index) => (
        <span key={index} className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${index < completed ? 'bg-[#0d9488]' : 'bg-gray-200'}`} />
      ))}
    </div>
  )
}
