'use client';

import {
  Dialog,
  DialogContent,
  DialogTrigger,
} from '@/components/ui/dialog';
import Image from 'next/image';
import { ReactNode } from 'react';

interface ImagePreviewDialogProps {
  imageUrl?: string | null;
  altText: string;
  children: ReactNode; // The trigger element
}

export function ImagePreviewDialog({ imageUrl, altText, children }: ImagePreviewDialogProps) {
  if (!imageUrl) {
    return <>{children}</>;
  }

  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      {/* 
        The default close button's color can be dark, making it invisible on the dark overlay.
        We add a class to force the close button's icon to be white, ensuring it's always visible.
        We also add a subtle background on hover for better feedback.
      */}
      <DialogContent className="max-w-3xl p-0 bg-transparent border-0 shadow-none [&>button]:text-white [&>button]:hover:bg-white/10">
        <div className="relative">
            <Image
                src={imageUrl}
                alt={altText}
                width={1200}
                height={1200}
                className="w-full h-auto object-contain rounded-lg max-h-[85vh]"
            />
        </div>
      </DialogContent>
    </Dialog>
  );
}
