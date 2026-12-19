
import { useState } from 'react';
import clsx from 'clsx';
import s from './ApartmentPhoto.module.css';

interface ApartmentPhotoProps {
  src: string;
  alt: string;
  className?: string;
  placeholderClassName?: string;
}

export function ApartmentPhoto({
  src,
  alt,
  className,
  placeholderClassName,
}: ApartmentPhotoProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const imageSrc = src.startsWith('http')
    ? src
    : `${import.meta.env.BASE_URL}${src.replace(/^\/+/, '')}`;

  if (!src || failedSrc === imageSrc) {
    return (
      <div
        className={clsx(s.placeholder, placeholderClassName)}
        role="img"
        aria-label={alt}
      >
        <span>Фото недоступно</span>
      </div>
    );
  }

  return (
    <img
      src={imageSrc}
      alt={alt}
      className={className}
      loading="lazy"
      onError={() => setFailedSrc(imageSrc)}
    />
  );
}
