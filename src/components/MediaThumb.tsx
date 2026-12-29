import { useState, useEffect } from 'react';
import { Film, Image as ImageIcon } from 'lucide-react';
import type { MediaType } from '../types';

export function MediaThumb({
  src,
  alt,
  type,
  className = 'h-11 w-16',
}: {
  src?: string;
  alt: string;
  type?: MediaType | 'both';
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const showFallback = !src || !src.trim() || failed;

  if (showFallback) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center rounded-md border border-[#25252b] bg-gradient-to-br from-[#19191f] to-[#101014] text-zinc-500 ${className}`}
        aria-label={alt}
      >
        {type === 'video' ? (
          <Film className="h-4 w-4 opacity-70" />
        ) : (
          <ImageIcon className="h-4 w-4 opacity-70" />
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`shrink-0 rounded-md border border-[#25252b] bg-[#121216] object-cover ${className}`}
    />
  );
}
