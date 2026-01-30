'use client';
import { useState, useEffect } from 'react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, addDoc, deleteDoc, doc, serverTimestamp, query, orderBy } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuthRole } from '@/hooks/use-auth-role';
import { useRouter } from 'next/navigation';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { GalleryVertical, Trash2, UploadCloud } from 'lucide-react';
import imageCompression from 'browser-image-compression';
import Image from 'next/image';
import { PhotoViewerDialog } from '@/components/photo-viewer-dialog';

type GalleryImage = {
    id: string;
    imageUrl: string;
    createdAt: any;
}

export default function GalleryManagementPage() {
    const { role, agentProfile, isRoleLoading } = useAuthRole();
    const router = useRouter();
    const firestore = useFirestore();
    const { toast } = useToast();

    const [file, setFile] = useState<File | null>(null);
    const [isProcessing, setIsProcessing] = useState(false);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [imageToDelete, setImageToDelete] = useState<GalleryImage | null>(null);
    
    const allowedRoles = ['admin', 'superadmin'];

    useEffect(() => {
        if (isRoleLoading) return;
        if (agentProfile?.requiresPasswordChange) {
            router.push('/setup-account');
        } else if (!role || !allowedRoles.includes(role)) {
            router.push('/my-voters');
        }
    }, [role, agentProfile, isRoleLoading, router]);

    const galleryQuery = useMemoFirebase(() => {
        if (!firestore) return null;
        return query(collection(firestore, 'campaign_gallery'), orderBy('createdAt', 'desc'));
    }, [firestore]);

    const { data: galleryImages, isLoading: galleryLoading } = useCollection<GalleryImage>(galleryQuery);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0];
        if (!selectedFile) return;

        setFile(selectedFile);
        setIsProcessing(true);
        setPreviewUrl(null);

        const options = { maxSizeMB: 1, maxWidthOrHeight: 1920, useWebWorker: true };
        try {
            const compressedFile = await imageCompression(selectedFile, options);
            const reader = new FileReader();
            reader.onloadend = () => {
                setPreviewUrl(reader.result as string);
                setIsProcessing(false);
            };
            reader.readAsDataURL(compressedFile);
        } catch (error) {
            toast({ variant: 'destructive', title: 'Error processing image' });
            setIsProcessing(false);
        }
    };

    const handleUpload = async () => {
        if (!previewUrl || !firestore) {
            toast({ variant: 'destructive', title: 'No image selected or Firestore not available' });
            return;
        }
        setIsProcessing(true);
        try {
            await addDoc(collection(firestore, 'campaign_gallery'), {
                imageUrl: previewUrl,
                createdAt: serverTimestamp(),
            });
            toast({ title: 'Image Uploaded' });
            setFile(null);
            setPreviewUrl(null);
            // also reset file input
            const input = document.getElementById('gallery-upload') as HTMLInputElement;
            if (input) {
                input.value = '';
            }
        } catch (error: any) {
            toast({ variant: 'destructive', title: 'Upload failed', description: error.message });
        } finally {
            setIsProcessing(false);
        }
    };

    const handleDelete = async () => {
        if (!imageToDelete || !firestore) return;
        
        try {
            await deleteDoc(doc(firestore, 'campaign_gallery', imageToDelete.id));
            toast({ title: 'Image Deleted' });
            setImageToDelete(null);
        } catch (error: any) {
            toast({ variant: 'destructive', title: 'Deletion failed', description: error.message });
        }
    };

    if (isRoleLoading || !role || !allowedRoles.includes(role) || agentProfile?.requiresPasswordChange) {
        return <div className="flex items-center justify-center h-screen">Loading...</div>;
    }

    return (
        <>
            <AlertDialog open={!!imageToDelete} onOpenChange={(open) => !open && setImageToDelete(null)}>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                    <AlertDialogDescription>This will permanently delete the image from the gallery. This action cannot be undone.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDelete} className='bg-destructive hover:bg-destructive/90'>Yes, Delete Image</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <div className="container mx-auto p-4 md:p-8 space-y-8">
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10"><GalleryVertical className="h-6 w-6 text-primary" /></div>
                    <div>
                      <CardTitle>Manage Campaign Gallery</CardTitle>
                      <CardDescription>Upload, view, and delete images for the public website's gallery and slideshow.</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className='space-y-6'>
                    <div className='p-4 border rounded-lg'>
                        <h3 className='font-semibold mb-2'>Upload New Image</h3>
                        <div className='flex flex-col sm:flex-row items-center gap-4'>
                            <Input id="gallery-upload" type="file" accept="image/*" className="max-w-xs" onChange={handleFileChange} />
                            {previewUrl && <Image src={previewUrl} alt="Preview" width={100} height={100} className="rounded-md object-cover" />}
                            <Button onClick={handleUpload} disabled={isProcessing || !previewUrl} className='sm:ml-auto'>
                                <UploadCloud className="mr-2" />
                                {isProcessing ? 'Processing...' : 'Upload Image'}
                            </Button>
                        </div>
                    </div>

                     <div>
                        <h3 className='font-semibold mb-4'>Current Gallery</h3>
                        {galleryLoading ? <p>Loading images...</p> : galleryImages && galleryImages.length > 0 ? (
                            <div className='grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4'>
                                {galleryImages.map(image => (
                                    <div key={image.id} className='relative group aspect-square'>
                                        <PhotoViewerDialog photoUrl={image.imageUrl} name="Gallery Image">
                                            <Image src={image.imageUrl} alt="Gallery image" fill sizes="(max-width: 768px) 50vw, (max-width: 1200px) 25vw, 16vw" className='rounded-md object-cover' />
                                        </PhotoViewerDialog>
                                        <Button
                                            variant='destructive'
                                            size='icon'
                                            className='absolute top-2 right-2 h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity'
                                            onClick={() => setImageToDelete(image)}
                                        >
                                            <Trash2 className='h-4 w-4'/>
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className='text-muted-foreground text-center py-8'>No images in the gallery yet.</p>
                        )}
                     </div>
                </CardContent>
              </Card>
            </div>
        </>
    );
}
