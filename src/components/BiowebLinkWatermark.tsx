interface BiowebLinkWatermarkProps {
  className?: string;
}

export function BiowebLinkWatermark({ className = '' }: BiowebLinkWatermarkProps) {
  return (
    <a
      href="https://bioweblink.com"
      target="_blank"
      rel="noopener noreferrer"
      className={`flex w-full flex-col items-center gap-1 rounded-2xl border border-black/10 px-6 py-4 shadow-sm transition-transform duration-300 hover:scale-[1.01] ${className}`}
      style={{
        background: 'linear-gradient(135deg, #F5F0E6 0%, #E9E3D8 100%)',
        color: '#2E2923',
      }}
    >
      <span className="text-xl font-black tracking-tight">Powered by BiowebLink</span>
      <span className="text-[10px] tracking-widest">Tu Presencia Online</span>
    </a>
  );
}
