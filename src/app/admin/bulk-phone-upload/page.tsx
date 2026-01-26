'use client';

import { useState, useEffect } from 'react';
import { useFirestore } from '@/firebase';
import { collection, query, where, getDocs, writeBatch } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { FileUp, Info, UploadCloud, Phone } from 'lucide-react';
import Papa from 'papaparse';
import { useAuthRole } from '@/hooks/use-auth-role';
import { useRouter } from 'next/navigation';

type CSVRow = {
  epicId: string;
  phone: string;
};

const REQUIRED_HEADERS = ['epicId', 'phone'];

export default function BulkPhoneUploadPage() {
  const { role, agentProfile, isRoleLoading } = useAuthRole();
  const router = useRouter();
  const firestore = useFirestore();
  const { toast } = useToast();

  const [file, setFile] = useState<File | null>(null);
  const [csvData, setCsvData] = useState<CSVRow[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [importSummary, setImportSummary] = useState<{ updatedRecords: number; notFound: number; errors: number; } | null>(null);

  useEffect(() => {
    if (isRoleLoading) return;
    if (agentProfile?.requiresPasswordChange) {
      router.push('/setup-account');
    } else if (role !== 'admin' && role !== 'superadmin') {
      router.push('/my-voters');
    }
  }, [role, agentProfile, isRoleLoading, router]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setImportSummary(null);
      setProgress(0);
      setCsvData([]);

      Papa.parse(selectedFile, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          const headers = results.meta.fields || [];
          if (!REQUIRED_HEADERS.every(h => headers.includes(h))) {
            toast({
              variant: 'destructive',
              title: 'Invalid CSV Headers',
              description: `File must contain columns: ${REQUIRED_HEADERS.join(', ')}`,
            });
            setFile(null);
            return;
          }
          const validData = (results.data as CSVRow[]).filter(row => row.epicId && row.epicId.trim() !== '');
          setCsvData(validData);
        },
        error: (error: any) => {
          toast({
            variant: 'destructive',
            title: 'Error parsing file',
            description: error.message,
          });
          setFile(null);
        }
      });
    }
  };

  const handleImport = async () => {
    if (csvData.length === 0) {
      toast({ variant: 'destructive', title: 'No data to import', description: 'The selected file is empty or contains no valid rows.' });
      return;
    }
    
    setIsProcessing(true);
    setProgress(0);
    setImportSummary(null);

    let summary = { updatedRecords: 0, notFound: 0, errors: 0 };
    const votersRef = collection(firestore, 'voters');
    
    const phoneMap = new Map<string, string>();
    csvData.forEach(row => {
      if (row.epicId && row.epicId.trim()) {
        phoneMap.set(row.epicId.trim(), row.phone?.trim() || '');
      }
    });

    const allEpicIds = Array.from(phoneMap.keys());
    if (allEpicIds.length === 0) {
        toast({ variant: 'destructive', title: 'No valid EPIC IDs found in file.' });
        setIsProcessing(false);
        return;
    }

    const epicIdChunks: string[][] = [];
    for (let i = 0; i < allEpicIds.length; i += 30) {
        epicIdChunks.push(allEpicIds.slice(i, i + 30));
    }

    const foundEpicIds = new Set<string>();

    for (let i = 0; i < epicIdChunks.length; i++) {
        const chunk = epicIdChunks[i];
        try {
            const q = query(votersRef, where('epicId', 'in', chunk));
            const querySnapshot = await getDocs(q);

            if (!querySnapshot.empty) {
                const batch = writeBatch(firestore);
                querySnapshot.forEach(docSnap => {
                    const voter = docSnap.data() as { epicId: string };
                    const phone = phoneMap.get(voter.epicId);
                    if (phone !== undefined) { 
                        batch.update(docSnap.ref, { phone: phone });
                        summary.updatedRecords++;
                        foundEpicIds.add(voter.epicId);
                    }
                });
                await batch.commit();
            }
        } catch (e) {
            console.error("Error processing chunk:", chunk, e);
            summary.errors += chunk.length;
        }
        setProgress(Math.round(((i + 1) / epicIdChunks.length) * 100));
    }
    
    summary.notFound = allEpicIds.length - foundEpicIds.size;

    setImportSummary({ updatedRecords: summary.updatedRecords, notFound: summary.notFound, errors: summary.errors });
    toast({ title: 'Import Complete', description: `Updated records: ${summary.updatedRecords}, Voters not found: ${summary.notFound}, Errors: ${summary.errors}` });
    setIsProcessing(false);
    setFile(null);
    setCsvData([]);
  };
  
  if (isRoleLoading || agentProfile?.requiresPasswordChange || (role !== 'admin' && role !== 'superadmin')) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <Card className="max-w-2xl mx-auto">
        <CardHeader>
            <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                    <Phone className="h-6 w-6 text-primary" />
                </div>
                <div>
                    <CardTitle>Bulk Phone Number Upload</CardTitle>
                    <CardDescription>Update voter phone numbers using a CSV file with `epicId` and `phone` columns.</CardDescription>
                </div>
            </div>
        </CardHeader>
        <CardContent className="space-y-6">
            {!isProcessing && !importSummary && (
                <>
                    <div className="text-center p-8 border-2 border-dashed rounded-lg">
                        <label htmlFor="csv-upload" className="cursor-pointer">
                            <div className="flex flex-col items-center gap-2 text-muted-foreground">
                                <FileUp className="w-10 h-10" />
                                <h3 className="text-lg font-medium text-foreground">{file ? file.name : 'Click to upload a file'}</h3>
                                <p>or drag and drop a CSV file here</p>
                                {file && <p className="text-sm mt-2">({csvData.length} valid rows found)</p>}
                            </div>
                        </label>
                        <Input id="csv-upload" type="file" accept=".csv" className="hidden" onChange={handleFileChange} />
                    </div>
                    <Alert>
                        <Info className="h-4 w-4" />
                        <AlertTitle>Instructions</AlertTitle>
                        <AlertDescription>
                            <ul className="list-disc pl-5 space-y-1">
                                <li>Your CSV file must have a header row with `epicId` and `phone`.</li>
                                <li>The system will find voters with a matching Voter ID (epicId) and update their phone number.</li>
                                <li>If multiple voters share the same epicId, all of them will be updated.</li>
                            </ul>
                        </AlertDescription>
                    </Alert>
                    <Button onClick={handleImport} disabled={!file || csvData.length === 0} className="w-full">
                        <UploadCloud className="mr-2" />
                        Import Phone Numbers
                    </Button>
                </>
            )}

            {isProcessing && (
                <div className="space-y-4 text-center">
                    <h3 className="text-lg font-semibold">Import in Progress...</h3>
                    <Progress value={progress} className="w-full" />
                    <p className="text-sm text-muted-foreground">
                        Processing... {progress}%
                    </p>
                </div>
            )}

            {importSummary && (
                <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-center">Import Summary</h3>
                     <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
                        <Card>
                            <CardHeader><CardTitle>{importSummary.updatedRecords}</CardTitle></CardHeader>
                            <CardContent><p className="text-sm text-muted-foreground">Records Updated</p></CardContent>
                        </Card>
                         <Card>
                            <CardHeader><CardTitle>{importSummary.notFound}</CardTitle></CardHeader>
                            <CardContent><p className="text-sm text-muted-foreground">Voters Not Found</p></CardContent>
                        </Card>
                         <Card>
                            <CardHeader><CardTitle>{importSummary.errors}</CardTitle></CardHeader>
                            <CardContent><p className="text-sm text-muted-foreground">Errors</p></CardContent>
                        </Card>
                    </div>
                    <div className="mt-6 flex justify-center">
                         <Button onClick={() => {
                             setImportSummary(null);
                             setFile(null);
                             setCsvData([]);
                         }}><UploadCloud className="mr-2 h-4 w-4" /> Upload Another File</Button>
                    </div>
                </div>
            )}
        </CardContent>
      </Card>
    </div>
  );
}
