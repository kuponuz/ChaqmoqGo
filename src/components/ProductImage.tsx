import React, { useState, useEffect } from 'react';
import { ShoppingBag } from 'lucide-react';

interface ProductImageProps {
  src?: string;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
}

export const ProductImage: React.FC<ProductImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  loading = 'lazy',
}) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (!src || hasError) {
    return (
      <div className="w-full h-full bg-[#F2F4F7] flex flex-col items-center justify-center p-4 text-center select-none">
        <div className="w-12 h-12 rounded-2xl bg-[#EAEAF9] text-[#7000FF] flex items-center justify-center mb-2">
          <ShoppingBag className="w-6 h-6" />
        </div>
        <span className="text-[11px] font-medium text-[#7E818C] line-clamp-2 max-w-[140px]">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
    />
  );
};
