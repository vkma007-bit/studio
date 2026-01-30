'use client';
import {
  Dialog,
  DialogContent,
  DialogTrigger,
} from '@/components/ui/dialog';
import Image from 'next/image';
import { ReactNode } from 'react';

interface PhotoViewerDialogProps {
  photoUrl: string | undefined | null;
  name: string;
  children: ReactNode;
}

export function PhotoViewerDialog({ photoUrl, name, children }: PhotoViewerDialogProps) {
  if (!photoUrl) {
    return <>{children}</>;
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <div className="cursor-pointer">{children}</div>
      </DialogTrigger>
      <DialogContent className="max-w-xl p-0 bg-transparent border-0">
        <Image
          src={photoUrl}
          alt={`Photo of ${name}`}
          width={800}
          height={800}
          className="rounded-lg object-contain w-full h-auto"
        />
      </DialogContent>
    </Dialog>
  );
}
