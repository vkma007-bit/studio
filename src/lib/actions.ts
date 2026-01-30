'use server';
import { z } from 'zod';
import { initializeFirebase } from '@/firebase';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';

const schema = z.object({
  name: z.string({invalid_type_error: 'Name is required.'}).min(1, { message: 'Name is required.' }),
  email: z.string().email({ message: 'Invalid email address.' }),
  message: z.string().min(1, { message: 'Message is required.' }),
});

export async function submitFeedback(prevState: any, formData: FormData) {
    const validatedFields = schema.safeParse({
        name: formData.get('name'),
        email: formData.get('email'),
        message: formData.get('message'),
    });

    if (!validatedFields.success) {
        return {
            errors: validatedFields.error.flatten().fieldErrors,
            message: 'Invalid data. Please check your input.',
            success: false,
        };
    }
    
    try {
        const { firestore } = initializeFirebase();
        await addDoc(collection(firestore, 'feedback'), {
            ...validatedFields.data,
            createdAt: serverTimestamp(),
        });
        return { message: 'Thank you for your feedback!', errors: null, success: true };
    } catch (e) {
        console.error('Feedback submission error:', e);
        return { message: 'An error occurred while submitting your feedback. Please try again.', errors: null, success: false };
    }
}
