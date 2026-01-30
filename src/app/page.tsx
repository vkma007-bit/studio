'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Youtube, Instagram, Facebook, Send } from 'lucide-react';
import { useFormState, useFormStatus } from 'react-dom';
import { submitFeedback } from '@/lib/actions';
import { useEffect, useRef } from 'react';
import { useToast } from '@/hooks/use-toast';
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";
import Image from 'next/image';
import { useCollection, useDoc, useFirestore, useMemoFirebase } from '@/firebase';
import { collection, doc, query, orderBy } from 'firebase/firestore';
import { Skeleton } from '@/components/ui/skeleton';
import Autoplay from "embla-carousel-autoplay";
import { PhotoViewerDialog } from '@/components/photo-viewer-dialog';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className="w-full">
      {pending ? 'Submitting...' : 'Submit Feedback'}
      <Send className="ml-2 h-4 w-4" />
    </Button>
  );
}

type GalleryImage = {
  id: string;
  imageUrl: string;
};

type SiteSettings = {
  youtubeUrl?: string;
  instagramUrl?: string;
  facebookUrl?: string;
};

export default function CampaignPage() {
  const initialState = { message: null, errors: null };
  const [state, dispatch] = useFormState(submitFeedback, initialState);
  const { toast } = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const firestore = useFirestore();

  const galleryQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'campaign_gallery'), orderBy('createdAt', 'desc'));
  }, [firestore]);
  const { data: galleryImages, isLoading: galleryLoading } = useCollection<GalleryImage>(galleryQuery);

  const settingsRef = useMemoFirebase(() => firestore ? doc(firestore, 'settings', 'features') : null, [firestore]);
  const { data: settings, isLoading: settingsLoading } = useDoc<SiteSettings>(settingsRef);
  
  const autoplay = useRef(Autoplay({ delay: 5000, stopOnInteraction: true }));

  useEffect(() => {
    if (state.message && state.success) {
      toast({ title: 'Success!', description: state.message });
      formRef.current?.reset();
    } else if (state.message && !state.success) {
      toast({ variant: 'destructive', title: 'Error', description: state.message });
    }
  }, [state, toast]);

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative w-full h-[60vh] md:h-[80vh] bg-primary/10 text-center flex items-center justify-center overflow-hidden">
          {galleryLoading && (
            <Skeleton className="w-full h-full" />
          )}
          {!galleryLoading && galleryImages && galleryImages.length > 0 && (
            <Carousel
              opts={{ loop: true }}
              plugins={[autoplay.current]}
              className="w-full h-full"
              onMouseEnter={autoplay.current.stop}
              onMouseLeave={autoplay.current.reset}
            >
              <CarouselContent className="h-full">
                {galleryImages.map((image) => (
                  <CarouselItem key={image.id} className="h-full">
                    <div className="relative w-full h-full">
                       <Image
                        src={image.imageUrl}
                        alt="Campaign slideshow image"
                        fill
                        className="object-cover"
                        priority
                        sizes="100vw"
                      />
                      <div className="absolute inset-0 bg-black/40" />
                    </div>
                  </CarouselItem>
                ))}
              </CarouselContent>
              <CarouselPrevious className="absolute left-4 top-1/2 -translate-y-1/2 z-10 hidden sm:flex" />
              <CarouselNext className="absolute right-4 top-1/2 -translate-y-1/2 z-10 hidden sm:flex" />
            </Carousel>
          )}

          <div className="container mx-auto px-4 relative z-10">
            <h1 className="text-4xl md:text-6xl font-bold font-headline text-white drop-shadow-lg">
              Join Our Movement for a Better Future
            </h1>
            <p className="mt-4 text-lg md:text-xl text-white/90 drop-shadow-md max-w-3xl mx-auto">
              We are committed to building a stronger, more prosperous community for everyone. Your support can make a difference.
            </p>
            <Button asChild size="lg" className="mt-8">
              <Link href="/login">Agent Login</Link>
            </Button>
          </div>
        </section>

        {/* Social Media Links */}
        <section className="py-12 bg-card">
            <div className="container mx-auto px-4 text-center">
                <h2 className="text-3xl font-bold text-foreground mb-4">Follow Our Journey</h2>
                <div className="flex justify-center gap-6">
                    {(settingsLoading || (settings && settings.youtubeUrl)) && (
                      <Link href={settings?.youtubeUrl || '#'} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary transition-colors">
                          <Youtube className="h-8 w-8" />
                          <span className='sr-only'>Youtube</span>
                      </Link>
                    )}
                    {(settingsLoading || (settings && settings.instagramUrl)) && (
                      <Link href={settings?.instagramUrl || '#'} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary transition-colors">
                          <Instagram className="h-8 w-8" />
                          <span className='sr-only'>Instagram</span>
                      </Link>
                    )}
                    {(settingsLoading || (settings && settings.facebookUrl)) && (
                      <Link href={settings?.facebookUrl || '#'} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary transition-colors">
                          <Facebook className="h-8 w-8" />
                          <span className='sr-only'>Facebook</span>
                      </Link>
                    )}
                </div>
            </div>
        </section>

        {/* Photo Gallery */}
        <section id="gallery" className="py-20">
          <div className="container mx-auto px-4">
            <h2 className="text-3xl font-bold text-center mb-8">Campaign Moments</h2>
            {galleryLoading ? (
                 <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {[...Array(6)].map((_, index) => <Skeleton key={index} className="w-full h-64" />)}
                </div>
            ) : galleryImages && galleryImages.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {galleryImages.map((image) => (
                    <PhotoViewerDialog key={image.id} photoUrl={image.imageUrl} name="Campaign gallery image">
                        <div className="overflow-hidden rounded-lg shadow-lg aspect-w-4 aspect-h-3">
                        <Image
                            src={image.imageUrl}
                            alt="Campaign moment"
                            width={800}
                            height={600}
                            className="w-full h-full object-cover transition-transform hover:scale-105"
                        />
                        </div>
                    </PhotoViewerDialog>
                ))}
                </div>
            ) : (
                <p className='text-muted-foreground text-center'>No campaign moments have been uploaded yet.</p>
            )}
          </div>
        </section>

        {/* Feedback Form */}
        <section id="feedback" className="py-20 bg-primary/10">
          <div className="container mx-auto px-4">
            <Card className="max-w-2xl mx-auto shadow-xl">
              <CardHeader>
                <CardTitle className="text-2xl">Share Your Feedback</CardTitle>
                <CardDescription>We value your opinion. Let us know how we can serve you better.</CardDescription>
              </CardHeader>
              <CardContent>
                <form ref={formRef} action={dispatch} className="space-y-4">
                  <div>
                    <Label htmlFor="name">Full Name</Label>
                    <Input id="name" name="name" required />
                    {state.errors?.name && <p className="text-sm text-destructive mt-1">{state.errors.name[0]}</p>}
                  </div>
                  <div>
                    <Label htmlFor="email">Email</Label>
                    <Input id="email" name="email" type="email" required />
                     {state.errors?.email && <p className="text-sm text-destructive mt-1">{state.errors.email[0]}</p>}
                  </div>
                  <div>
                    <Label htmlFor="message">Message</Label>
                    <Textarea id="message" name="message" rows={5} required />
                     {state.errors?.message && <p className="text-sm text-destructive mt-1">{state.errors.message[0]}</p>}
                  </div>
                  <SubmitButton />
                </form>
              </CardContent>
            </Card>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-card border-t">
        <div className="container mx-auto px-4 py-6 text-center text-muted-foreground">
          <p>&copy; {new Date().getFullYear()} KLN campaign. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
