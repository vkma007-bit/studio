'use client';

import { useEffect, useState } from 'react';
import { useAuthRole } from '@/hooks/use-auth-role';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useDoc, useFirestore, useMemoFirebase } from '@/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { FileText, MessageSquare, Settings } from 'lucide-react';
import { Separator } from '@/components/ui/separator';

// Schema for API settings form
const settingsSchema = z.object({
  twilioSid: z.string().optional(),
  twilioToken: z.string().optional(),
  twilioFromNumber: z.string().optional(),
  whatsappApiKey: z.string().optional(),
  whatsappEndpoint: z.string().url().optional().or(z.literal('')),
});

type SettingsFormValues = z.infer<typeof settingsSchema>;

// Pre-approved templates data
const templates = [
    {
        name: 'voter_info_check',
        category: 'Utility',
        title: 'Voter Information & Polling Station Confirmation',
        body: "Hello {{1}},\n\nThis is a message from the campaign of {{2}}. We're ensuring all our supporters have the correct information for election day.\n\nOur records show your polling station is:\n**{{3}}**\n\nCan you please reply **YES** to confirm this is correct, or **NO** if this seems wrong so we can help?\n\nThank you for your support.",
        placeholders: [
            "{{1}}: Voter's Full Name",
            "{{2}}: Your Candidate's Name",
            "{{3}}: Voter's Polling Station Name & Address",
        ],
    },
    {
        name: 'election_day_reminder',
        category: 'Utility',
        title: 'Election Day Reminder',
        body: "Dear {{1}},\n\nToday is election day! Your vote is your voice, and it's essential for our community's future.\n\nYour polling station is located at: **{{2}}**. Polls are open from 7 AM to 6 PM.\n\nIf you need any assistance getting to the polls or have questions, please reply to this message. Let's make a difference together!\n\nTeam {{3}}",
        placeholders: [
            "{{1}}: Voter's Name",
            "{{2}}: Polling Station Address",
            "{{3}}: Candidate's Name",
        ],
    },
    {
        name: 'local_event_invite',
        category: 'Marketing',
        title: 'Local Event Invitation',
        body: "Hello {{1}},\n\nYou are personally invited to a special event with {{2}} right here in our community!\n\n**Event:** {{3}}\n**Date & Time:** {{4}}\n**Location:** {{5}}\n\nWe would be honored to have you join us. This is a great opportunity to hear directly from {{2}} and ask questions.\n\nHope to see you there!",
        placeholders: [
            "{{1}}: Voter's Name",
            "{{2}}: Candidate's Name",
            "{{3}}: Name of the Event (e.g., \"Community Town Hall\")",
            "{{4}}: Date and Time",
            "{{5}}: Event Venue Address",
        ],
    },
];

function TemplateEditor() {
    return (
        <Card>
            <CardHeader>
                <CardTitle>Template Viewer</CardTitle>
                <CardDescription>
                    Review pre-approved templates for WhatsApp and SMS outreach. Placeholders like '{"{{...}}'}" will be dynamically replaced with voter data.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <Accordion type="multiple" className="w-full space-y-4">
                    {templates.map(template => (
                        <AccordionItem value={template.name} key={template.name} className="border rounded-lg px-4 bg-card-foreground/5">
                            <AccordionTrigger>
                                <div className="flex flex-col items-start text-left">
                                    <p className="font-medium">{template.title}</p>
                                    <p className="text-sm text-muted-foreground">Category: {template.category}</p>
                                </div>
                            </AccordionTrigger>
                            <AccordionContent>
                                <div className="space-y-4">
                                    <div>
                                        <h4 className="font-semibold text-sm mb-2">Template Body:</h4>
                                        <pre className="text-sm bg-muted p-3 rounded-md whitespace-pre-wrap font-sans">{template.body}</pre>
                                    </div>
                                    <div>
                                        <h4 className="font-semibold text-sm mb-2">Placeholders:</h4>
                                        <ul className="list-disc pl-5 text-sm text-muted-foreground space-y-1">
                                            {template.placeholders.map(p => <li key={p}>{p}</li>)}
                                        </ul>
                                    </div>
                                </div>
                            </AccordionContent>
                        </AccordionItem>
                    ))}
                </Accordion>
            </CardContent>
        </Card>
    )
}

function ConfigurationManager() {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Fetch existing settings
    const settingsRef = useMemoFirebase(() => firestore ? doc(firestore, 'campaign_settings', 'api_credentials') : null, [firestore]);
    const { data: settingsData, isLoading: settingsLoading } = useDoc<SettingsFormValues>(settingsRef);
    
    const form = useForm<SettingsFormValues>({
        resolver: zodResolver(settingsSchema),
        values: settingsData || {}, // use fetched data as form values
    });

    const onSubmit = async (data: SettingsFormValues) => {
        if (!firestore) return;
        setIsSubmitting(true);
        try {
            await setDoc(doc(firestore, 'campaign_settings', 'api_credentials'), data, { merge: true });
            toast({
                title: 'Settings Saved',
                description: 'Your API configurations have been updated.',
            });
        } catch (error: any) {
            toast({
                variant: 'destructive',
                title: 'Error Saving Settings',
                description: error.message || 'An unexpected error occurred.',
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    if (settingsLoading) {
        return <p>Loading settings...</p>;
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>Provider Configuration</CardTitle>
                <CardDescription>
                    Enter the API credentials for your SMS and WhatsApp providers. These are stored securely and used to send messages.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
                    {/* Twilio SMS Section */}
                    <div className="space-y-4">
                        <h3 className="text-lg font-medium flex items-center gap-2"><MessageSquare className="h-5 w-5 text-primary" /> SMS Provider (Twilio)</h3>
                        <div className="space-y-2">
                            <Label htmlFor="twilioSid">Account SID</Label>
                            <Input id="twilioSid" {...form.register('twilioSid')} placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="twilioToken">Auth Token</Label>
                            <Input id="twilioToken" type="password" {...form.register('twilioToken')} placeholder="••••••••••••••••••••" />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="twilioFromNumber">Twilio Phone Number</Label>
                            <Input id="twilioFromNumber" {...form.register('twilioFromNumber')} placeholder="+1234567890" />
                        </div>
                    </div>

                    <Separator />

                    {/* WhatsApp Section */}
                    <div className="space-y-4">
                        <h3 className="text-lg font-medium flex items-center gap-2"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-green-500"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg> WhatsApp Provider</h3>
                        <div className="space-y-2">
                            <Label htmlFor="whatsappApiKey">API Key</Label>
                            <Input id="whatsappApiKey" type="password" {...form.register('whatsappApiKey')} placeholder="••••••••••••••••••••" />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="whatsappEndpoint">Endpoint URL</Label>
                            <Input id="whatsappEndpoint" {...form.register('whatsappEndpoint')} placeholder="https://api.yourprovider.com/v1/messages" />
                        </div>
                    </div>
                    
                    <Button type="submit" disabled={isSubmitting}>
                        {isSubmitting ? 'Saving...' : 'Save Configuration'}
                    </Button>
                </form>
            </CardContent>
        </Card>
    )
}

export default function CampaignManagementPage() {
  const { role, agentProfile, isRoleLoading } = useAuthRole();
  const router = useRouter();

  const allowedRoles = ['admin', 'superadmin', 'campaign_manager'];

  useEffect(() => {
    if (isRoleLoading) return;
    if (agentProfile?.requiresPasswordChange) {
      router.push('/setup-account');
    } else if (!role || !allowedRoles.includes(role)) {
      router.push('/my-voters');
    }
  }, [role, agentProfile, isRoleLoading, router, allowedRoles]);

  if (isRoleLoading || !role || !allowedRoles.includes(role)) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
       <div className="flex items-center gap-3 mb-8">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                <FileText className="h-6 w-6 text-primary" />
            </div>
            <div>
              <CardTitle>Campaign Management</CardTitle>
              <CardDescription>Manage messaging templates and provider configurations.</CardDescription>
            </div>
        </div>
      <Tabs defaultValue="templates" className="w-full">
        <TabsList className="grid w-full grid-cols-2 max-w-md">
          <TabsTrigger value="templates">Templates</TabsTrigger>
          <TabsTrigger value="configuration">Configuration</TabsTrigger>
        </TabsList>
        <TabsContent value="templates" className="mt-6">
            <TemplateEditor />
        </TabsContent>
        <TabsContent value="configuration" className="mt-6">
            <ConfigurationManager />
        </TabsContent>
      </Tabs>
    </div>
  );
}
