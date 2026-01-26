'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFirestore } from '@/firebase';
import { collection, query, where, getDocs, writeBatch, doc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { ArrowLeft, ArrowRight, FileUp, Info, UploadCloud } from 'lucide-react';
import Papa from 'papaparse';
import { Voter } from '@/lib/types';
import { useAuthRole } from '@/hooks/use-auth-role';
import { useRouter } from 'next/navigation';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';


type CSVRow = { [key: string]: string };

const VOTER_FIELDS: (keyof Omit<Voter, 'id' | 'status'>)[] = [
  'partNo', 'serialNo', 'epicId', 'name', 'fatherName', 'gender', 'age', 'address', 'phone', 'pollingStationName', 'pollingStationAddress', 'assignedAgentId'
];

const REQUIRED_FIELDS: (keyof Voter)[] = ['partNo', 'serialNo', 'epicId', 'name', 'fatherName', 'gender', 'age'];

const SKIP_COLUMN_VALUE = '--skip--';

export default function BulkUploadPage() {
  const { role, agentProfile, isRoleLoading } = useAuthRole();
  const router = useRouter();

  const [step, setStep] = useState(1);
  const [file, setFile] = useState<File | null>(null);
  const [csvData, setCsvData] = useState<CSVRow[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<{ [key: string]: string }>({});
  const [protectedFields, setProtectedFields] = useState<Set<string>>(new Set(['phone']));
  const [isFreshImport, setIsFreshImport] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [importSummary, setImportSummary] = useState<{ added: number; updated: number; skipped: number; errors: number; deleted: number; } | null>(null);

  const [truncateData, setTruncateData] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [isTruncating, setIsTruncating] = useState(false);

  const firestore = useFirestore();
  const { toast } = useToast();
  
  useEffect(() => {
    if (isRoleLoading) return;
    if (agentProfile?.requiresPasswordChange) {
      router.push('/setup-account');
    } else if (role !== 'superadmin') {
      router.push('/my-voters');
    }
  }, [role, agentProfile, isRoleLoading, router]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setStep(1); // Reset to step 1 if file changes
      setCsvData([]);
      setHeaders([]);
      setMapping({});
      setImportSummary(null);
      setProgress(0);
      
      Papa.parse(selectedFile, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          setHeaders(results.meta.fields || []);
          setCsvData(results.data as CSVRow[]);
          // Auto-map fields
          const newMapping: { [key: string]: string } = {};
          (results.meta.fields || []).forEach(header => {
            const matchingField = VOTER_FIELDS.find(vf => vf.toLowerCase() === header.toLowerCase().replace(/\s/g, ''));
            if (matchingField) {
              newMapping[header] = matchingField;
            }
          });
          setMapping(newMapping);
          setStep(2);
        },
        error: (error: any) => {
            toast({
                variant: 'destructive',
                title: 'Error parsing file',
                description: error.message
            });
            setFile(null);
        }
      });
    }
  };

  const handleMappingChange = (header: string, field: string) => {
    setMapping(prev => ({ ...prev, [header]: field }));
  };

  const handleProtectFieldChange = (field: string, checked: boolean) => {
    setProtectedFields(prev => {
        const newSet = new Set(prev);
        if (checked) {
            newSet.add(field);
        } else {
            newSet.delete(field);
        }
        return newSet;
    });
  };

  const isMappingValid = useMemo(() => {
    const mappedFields = Object.values(mapping);
    return REQUIRED_FIELDS.every(rf => mappedFields.includes(rf));
  }, [mapping]);

  const handleInitiateImport = () => {
    if (isFreshImport && truncateData) {
        setShowConfirmDialog(true);
    } else {
        handleImport();
    }
  };

  const handleImport = async () => {
    setShowConfirmDialog(false);
    if (!isMappingValid) {
        toast({ variant: 'destructive', title: 'Invalid Mapping', description: 'Please map all required fields.' });
        return;
    }
    
    setIsProcessing(true);
    setProgress(0);
    setImportSummary(null);
    setStep(3);

    let summary = { added: 0, updated: 0, skipped: 0, errors: 0, deleted: 0 };
    
    if (isFreshImport && truncateData) {
        setIsTruncating(true);
        const votersRef = collection(firestore, 'voters');
        const q = query(votersRef);
        const querySnapshot = await getDocs(q);
        const totalDocsToDelete = querySnapshot.size;

        if (totalDocsToDelete > 0) {
            const batchSize = 500;
            let deletedCount = 0;
            for (let i = 0; i < querySnapshot.docs.length; i += batchSize) {
                const batch = writeBatch(firestore);
                const chunk = querySnapshot.docs.slice(i, i + batchSize);
                chunk.forEach(doc => batch.delete(doc.ref));
                await batch.commit();
                deletedCount += chunk.length;
                setProgress(Math.round((deletedCount / totalDocsToDelete) * 100));
            }
            summary.deleted = deletedCount;
        }
        setIsTruncating(false);
    }

    setProgress(0);
    const batchSize = 500;
    const totalRows = csvData.length;

    for (let i = 0; i < totalRows; i += batchSize) {
        const batch = writeBatch(firestore);
        const chunk = csvData.slice(i, i + batchSize);

        for (const row of chunk) {
            try {
                const mappedData: Partial<Voter> = {};
                for (const header in mapping) {
                    if (mapping[header] && mapping[header] !== SKIP_COLUMN_VALUE && row[header]) {
                        const field = mapping[header] as keyof Voter;
                        if (field === 'age') {
                            const age = parseInt(row[header], 10);
                            if (!isNaN(age)) {
                                (mappedData as any)[field] = age;
                            }
                        } else {
                            (mappedData as any)[field] = row[header];
                        }
                    }
                }
                
                if (!mappedData.partNo || !mappedData.serialNo) {
                    summary.skipped++;
                    continue;
                }

                const votersRef = collection(firestore, 'voters');

                if (isFreshImport) {
                    const newVoterRef = doc(votersRef);
                    batch.set(newVoterRef, {
                        ...mappedData,
                        id: newVoterRef.id,
                        status: 'New',
                    });
                    summary.added++;
                } else {
                    const q = query(votersRef, where('partNo', '==', mappedData.partNo), where('serialNo', '==', mappedData.serialNo));
                    const querySnapshot = await getDocs(q);

                    if (querySnapshot.empty) {
                        const newVoterRef = doc(votersRef);
                        batch.set(newVoterRef, {
                            ...mappedData,
                            id: newVoterRef.id,
                            status: 'New',
                        });
                        summary.added++;
                    } else {
                        const existingVoterDoc = querySnapshot.docs[0];
                        const existingVoterData = existingVoterDoc.data() as Voter;
                        const existingVoterRef = existingVoterDoc.ref;
                        
                        const updateData: Partial<Voter> = {};
                        for (const key in mappedData) {
                            const fieldKey = key as keyof Voter;
                            const existingValue = existingVoterData[fieldKey];

                            if (protectedFields.has(fieldKey) && (existingValue !== null && existingValue !== undefined && existingValue !== '')) {
                                continue;
                            }
                            (updateData as any)[fieldKey] = (mappedData as any)[fieldKey];
                        }

                        if (Object.keys(updateData).length > 0) {
                            batch.set(existingVoterRef, updateData, { merge: true });
                        }
                        summary.updated++;
                    }
                }
            } catch (e) {
                console.error("Error processing row:", row, e);
                summary.errors++;
            }
        }

        try {
            await batch.commit();
        } catch (e) {
            console.error("Error committing batch:", e);
            summary.errors += chunk.length;
        }
        
        setProgress(Math.round(((i + chunk.length) / totalRows) * 100));
    }

    setImportSummary(summary);
    toast({ title: 'Import Complete', description: `Deleted: ${summary.deleted}, Added: ${summary.added}, Updated: ${summary.updated}, Skipped: ${summary.skipped}, Errors: ${summary.errors}` });
    setIsProcessing(false);
  };
  
  if (isRoleLoading || agentProfile?.requiresPasswordChange || role !== 'superadmin') {
    return <div className="flex items-center justify-center h-screen">Loading...</div>
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
        <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                    This will permanently delete ALL existing voter records from the database before importing the new file. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleImport} className='bg-destructive hover:bg-destructive/90'>Yes, Delete & Import</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>

        <Card className="max-w-4xl mx-auto">
            <CardHeader>
                <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                        <UploadCloud className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                        <CardTitle>Bulk Voter Upload</CardTitle>
                        <CardDescription>Upload a CSV file to add or update voters in bulk.</CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent>
                {step === 1 && (
                     <div className="text-center p-8 border-2 border-dashed rounded-lg">
                        <label htmlFor="csv-upload" className="cursor-pointer">
                            <div className="flex flex-col items-center gap-2 text-muted-foreground">
                                <FileUp className="w-10 h-10" />
                                <h3 className="text-lg font-medium text-foreground">{file ? file.name : 'Click to upload a file'}</h3>
                                <p>or drag and drop a CSV file here</p>
                            </div>
                        </label>
                        <Input id="csv-upload" type="file" accept=".csv" className="hidden" onChange={handleFileChange} />
                         <Alert className="mt-6 text-left">
                            <Info className="h-4 w-4" />
                            <AlertTitle>Instructions</AlertTitle>
                            <AlertDescription>
                                <ul className="list-disc pl-5 space-y-1">
                                    <li>Ensure your CSV file has a header row.</li>
                                    <li>For best results, name your columns to match the voter fields. The system will try to auto-map them.</li>
                                    <li>Fields `partNo` and `serialNo` are used to uniquely identify voters. Rows without these will be skipped.</li>
                                    <li>If a voter with the same `partNo` and `serialNo` exists, their data will be updated (merged) with the mapped fields from your file. Otherwise, a new voter will be created.</li>
                                </ul>
                                <h4 className="font-semibold mt-4 mb-2">Available Voter Fields Template:</h4>
                                <pre className="text-xs bg-muted p-2 rounded-md font-mono">
                                    <code>{VOTER_FIELDS.join(', ')}</code>
                                </pre>
                            </AlertDescription>
                        </Alert>
                    </div>
                )}
                {step === 2 && (
                    <div>
                        <h3 className="text-lg font-semibold mb-2">Map CSV Columns to Voter Fields</h3>
                        <p className="text-sm text-muted-foreground mb-4">Review the automatic mapping and make any necessary corrections. All required fields (*) must be mapped.</p>
                        <div className="max-h-[40vh] overflow-y-auto border rounded-md">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>CSV Header</TableHead>
                                        <TableHead>Voter Field</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {headers.map(header => (
                                        <TableRow key={header}>
                                            <TableCell className="font-medium">{header}</TableCell>
                                            <TableCell>
                                                <Select value={mapping[header] || ''} onValueChange={(value) => handleMappingChange(header, value)}>
                                                    <SelectTrigger>
                                                        <SelectValue placeholder="-- Skip this column --" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value={SKIP_COLUMN_VALUE}>-- Skip --</SelectItem>
                                                        {VOTER_FIELDS.map(field => (
                                                            <SelectItem key={field} value={field}>
                                                                {field} {REQUIRED_FIELDS.includes(field as keyof Voter) && '*'}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                        
                        <div className="mt-6 p-4 border-l-4 border-accent bg-accent/10 rounded-r-lg">
                            <div className='flex flex-col gap-4'>
                                <h3 className="text-lg font-semibold text-accent-foreground/80">Import Mode</h3>
                                <div className="flex items-center gap-3">
                                    <Switch
                                        id="fresh-import-switch"
                                        checked={isFreshImport}
                                        onCheckedChange={setIsFreshImport}
                                    />
                                    <Label htmlFor="fresh-import-switch" className="font-semibold cursor-pointer">
                                        Enable Fresh Import Mode (Faster)
                                    </Label>
                                </div>
                                <p className="text-sm text-muted-foreground mt-2">
                                    Use this for your initial large upload. It skips checking for duplicates, making it much faster.
                                    <span className="font-semibold"> Only use this for the first import into an empty collection.</span>
                                </p>
                                {isFreshImport && (
                                    <div className="mt-2 pt-4 border-t border-accent/20">
                                        <div className="flex items-center gap-3">
                                            <Checkbox id="truncate-checkbox" className="border-destructive" checked={truncateData} onCheckedChange={(checked) => setTruncateData(!!checked)} />
                                            <Label htmlFor="truncate-checkbox" className="font-semibold text-destructive cursor-pointer">
                                                Delete ALL existing voters before import
                                            </Label>
                                        </div>
                                        <p className="text-sm text-destructive/80 mt-2 pl-8">
                                            <strong>Warning:</strong> This action is irreversible. It will permanently clear the entire voters collection.
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className={cn("mt-6", isFreshImport && "opacity-50 pointer-events-none")}>
                            <h3 className="text-lg font-semibold mb-2">Protect Fields From Update</h3>
                            <p className="text-sm text-muted-foreground mb-4">Select fields that should not be overwritten if they already contain data in the database. <span className='font-bold'>Disabled during Fresh Import.</span></p>
                            <div className="grid grid-cols-2 md:grid-cols-3 gap-y-2 gap-x-4 p-4 border rounded-md">
                                {VOTER_FIELDS.filter(f => f !== 'partNo' && f !== 'serialNo').map(field => (
                                    <div key={`protect-${field}`} className="flex items-center gap-2">
                                        <Checkbox
                                            id={`protect-${field}`}
                                            checked={protectedFields.has(field)}
                                            onCheckedChange={(checked) => handleProtectFieldChange(field, !!checked)}
                                            disabled={isFreshImport}
                                        />
                                        <Label htmlFor={`protect-${field}`} className="text-sm font-normal cursor-pointer">{field}</Label>
                                    </div>
                                ))}
                            </div>
                        </div>

                         <div className="flex justify-between items-center mt-6">
                            <Button variant="outline" onClick={() => { setFile(null); setStep(1); }}><ArrowLeft className="mr-2 h-4 w-4" /> Back</Button>
                            <Button onClick={handleInitiateImport} disabled={!isMappingValid || isProcessing}>
                                {isProcessing ? 'Processing...' : 'Review & Import'}
                                {!isProcessing && <ArrowRight className="ml-2 h-4 w-4" />}
                            </Button>
                        </div>
                        {!isMappingValid && <p className="text-sm text-destructive mt-2 text-right">Please map all required fields: {REQUIRED_FIELDS.join(', ')}.</p>}
                    </div>
                )}
                {step === 3 && (
                     <div>
                        <h3 className="text-lg font-semibold mb-2">Import Processing...</h3>
                        <Progress value={progress} className="w-full mb-4" />
                        <p className="text-sm text-muted-foreground text-center">
                            {isProcessing ? (isTruncating ? `Deleting existing data... ${progress}%` : `Importing new data... ${progress}%`) : "Import Complete!"}
                        </p>
                        
                        {importSummary && (
                            <div className="mt-6">
                                <h3 className="text-lg font-semibold mb-2">Import Summary</h3>
                                <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-center">
                                    <Card>
                                        <CardHeader><CardTitle>{importSummary.deleted}</CardTitle></CardHeader>
                                        <CardContent><p className="text-sm text-muted-foreground">Deleted</p></CardContent>
                                    </Card>
                                    <Card>
                                        <CardHeader><CardTitle>{importSummary.added}</CardTitle></CardHeader>
                                        <CardContent><p className="text-sm text-muted-foreground">Added</p></CardContent>
                                    </Card>
                                     <Card>
                                        <CardHeader><CardTitle>{importSummary.updated}</CardTitle></CardHeader>
                                        <CardContent><p className="text-sm text-muted-foreground">Updated</p></CardContent>
                                    </Card>
                                     <Card>
                                        <CardHeader><CardTitle>{importSummary.skipped}</CardTitle></CardHeader>
                                        <CardContent><p className="text-sm text-muted-foreground">Skipped</p></CardContent>
                                    </Card>
                                     <Card>
                                        <CardHeader><CardTitle>{importSummary.errors}</CardTitle></CardHeader>
                                        <CardContent><p className="text-sm text-muted-foreground">Errors</p></CardContent>
                                    </Card>
                                </div>
                                <div className="mt-6 flex justify-center">
                                     <Button onClick={() => { setFile(null); setStep(1); }}><UploadCloud className="mr-2 h-4 w-4" /> Upload Another File</Button>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    </div>
  );
}
