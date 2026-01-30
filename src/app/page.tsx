'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Youtube, Instagram, Facebook, Send } from 'lucide-react';
import placeholderImages from '@/lib/placeholder-images.json';
import { useFormState, useFormStatus } from 'react-dom';
import { submitFeedback } from '@/lib/actions';
import { useEffect, useRef } from 'react';
import { useToast } from '@/hooks/use-toast';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className="w-full">
      {pending ? 'Submitting...' : 'Submit Feedback'}
      <Send className="ml-2 h-4 w-4" />
    </Button>
  );
}

export default function CampaignPage() {
  const initialState = { message: null, errors: null };
  const [state, dispatch] = useFormState(submitFeedback, initialState);
  const { toast } = useToast();
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.message && state.success) {
      toast({ title: 'Success!', description: state.message });
      formRef.current?.reset();
    } else if (state.message && !state.success) {
      toast({ variant: 'destructive', title: 'Error', description: state.message });
    }
  }, [state, toast]);

  const galleryImages = [
    placeholderImages['campaign-gallery-1'],
    placeholderImages['campaign-gallery-2'],
    placeholderImages['campaign-gallery-3'],
    placeholderImages['campaign-gallery-4'],
    placeholderImages['campaign-gallery-5'],
    placeholderImages['campaign-gallery-6'],
  ];

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <main className="flex-1">
        {/* Hero Section */}
        <section className="bg-primary/10 py-20 text-center">
          <div className="container mx-auto px-4">
            <h1 className="text-4xl md:text-6xl font-bold font-headline text-primary">
              Join Our Movement for a Better Future
            </h1>
            <p className="mt-4 text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto">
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
                    <Link href="#" target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary transition-colors">
                        <Youtube className="h-8 w-8" />
                        <span className='sr-only'>Youtube</span>
                    </Link>
                    <Link href="#" target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary transition-colors">
                        <Instagram className="h-8 w-8" />
                        <span className='sr-only'>Instagram</span>
                    </Link>
                    <Link href="#" target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary transition-colors">
                        <Facebook className="h-8 w-8" />
                        <span className='sr-only'>Facebook</span>
                    </Link>
                </div>
            </div>
        </section>

        {/* Photo Gallery */}
        <section id="gallery" className="py-20">
          <div className="container mx-auto px-4">
            <h2 className="text-3xl font-bold text-center mb-8">Campaign Moments</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {galleryImages.map((image, index) => (
                <div key={index} className="overflow-hidden rounded-lg shadow-lg aspect-w-4 aspect-h-3">
                  <Image
                    src={image.src}
                    alt="Campaign moment"
                    width={800}
                    height={600}
                    data-ai-hint={image.hint}
                    className="w-full h-full object-cover transition-transform hover:scale-105"
                  />
                </div>
              ))}
            </div>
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
