interface BiowebLinkWatermarkProps {
  className?: string;
  compact?: boolean;
}

export function BiowebLinkWatermark({ className = '', compact = false }: BiowebLinkWatermarkProps) {
  return (
    <a
      href="https://bioweblink.com"
      target="_blank"
      rel="noopener noreferrer"
      className={`${
        compact ? 'inline-flex flex-col items-center gap-0.5 rounded-xl px-4 py-2' : 'flex w-full flex-col items-center gap-1 rounded-2xl px-6 py-4'
      } border border-black/10 shadow-sm transition-transform duration-300 hover:scale-[1.01] ${className}`}
      style={{
        background: 'linear-gradient(135deg, #F5F0E6 0%, #E9E3D8 100%)',
        color: '#2E2923',
      }}
    >
      <span className={`${compact ? 'text-sm' : 'text-xl'} font-black tracking-tight`}>Powered by BiowebLink</span>
      <span className={`${compact ? 'text-[8px]' : 'text-[10px]'} tracking-widest`}>Tu Presencia Online</span>
    </a>
  );
}
