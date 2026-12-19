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
        compact ? 'inline-flex flex-col items-center gap-0 rounded-lg px-2.5 py-1.5 leading-none' : 'flex w-full flex-col items-center gap-1 rounded-2xl px-6 py-4'
      } border border-black/10 shadow-sm transition-transform duration-300 hover:scale-[1.01] ${className}`}
      style={{
        background: 'linear-gradient(135deg, #F5F0E6 0%, #E9E3D8 100%)',
        color: '#2E2923',
      }}
    >
      <span className={`${compact ? 'text-[10px]' : 'text-xl'} font-black tracking-tight`}>Powered by BiowebLink</span>
      <span className={`${compact ? 'text-[6px] tracking-[0.2em]' : 'text-[10px] tracking-widest'}`}>Tu Presencia Online</span>
    </a>
  );
}
