import React from 'react';
import { VehicleType } from '../types';

interface VehicleIconProps {
  type: VehicleType;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const VEHICLE_IMAGES: Record<VehicleType, { src: string; alt: string }> = {
  motorbike: {
    src: '/src/assets/images/motorbike_icon_1796611715457.jpg',
    alt: 'ລົດຈັກ',
  },
  car: {
    src: '/src/assets/images/car_icon_1796611716176.jpg',
    alt: 'ລົດໃຫຍ່',
  },
};

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-5 h-5 rounded-md p-0.5',
  md: 'w-7 h-7 rounded-lg p-0.5',
  lg: 'w-9 h-9 rounded-xl p-1',
};

export const VehicleIcon: React.FC<VehicleIconProps> = ({
  type,
  size = 'md',
  className = '',
}) => {
  const asset = VEHICLE_IMAGES[type];
  return (
    <img
      src={asset.src}
      alt={asset.alt}
      referrerPolicy="no-referrer"
      className={`${SIZE_CLASSES[size]} bg-white object-contain shrink-0 border border-slate-200/80 shadow-2xs ${className}`}
    />
  );
};
