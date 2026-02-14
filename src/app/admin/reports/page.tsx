'use client';
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, Users, Phone } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuthRole } from "@/hooks/use-auth-role";
import { useEffect } from "react";

export default function ReportsPage() {
    const { role, agentProfile, isRoleLoading } = useAuthRole();
    const router = useRouter();

    useEffect(() => {
        if (isRoleLoading) return;
        if (agentProfile?.requiresPasswordChange) {
            router.push('/setup-account');
        } else if (role !== 'admin' && role !== 'superadmin') {
            router.push('/my-voters');
        }
    }, [role, agentProfile, isRoleLoading, router]);

    if (isRoleLoading || (role && role !== 'admin' && role !== 'superadmin')) {
        return <div className="flex items-center justify-center h-screen">Loading...</div>
    }

    return (
        <div className="container mx-auto p-4 md:p-8">
            <div className="mb-8">
                <h1 className="text-3xl md:text-4xl font-headline font-bold text-foreground">
                    Reports
                </h1>
                <p className="text-muted-foreground">Select a report category to generate and download data.</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Link href="/admin/reports/address">
                    <Card className="hover:border-primary hover:shadow-lg transition-all">
                        <CardHeader className="flex flex-row items-center gap-4">
                            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                                <FileText className="h-6 w-6 text-primary" />
                            </div>
                            <div>
                                <CardTitle>Address Reports</CardTitle>
                                <CardDescription>Generate reports based on voter address keywords.</CardDescription>
                            </div>
                        </CardHeader>
                    </Card>
                </Link>
                <Link href="/admin/reports/community">
                    <Card className="hover:border-primary hover:shadow-lg transition-all">
                        <CardHeader className="flex flex-row items-center gap-4">
                             <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                                <Users className="h-6 w-6 text-primary" />
                            </div>
                            <div>
                                <CardTitle>Community Reports</CardTitle>
                                <CardDescription>Generate reports based on community names.</CardDescription>
                            </div>
                        </CardHeader>
                    </Card>
                </Link>
                <Link href="/admin/reports/phone-numbers">
                    <Card className="hover:border-primary hover:shadow-lg transition-all">
                        <CardHeader className="flex flex-row items-center gap-4">
                             <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                                <Phone className="h-6 w-6 text-primary" />
                            </div>
                            <div>
                                <CardTitle>Phone Number Report</CardTitle>
                                <CardDescription>Download a list of all voters with phone numbers.</CardDescription>
                            </div>
                        </CardHeader>
                    </Card>
                </Link>
            </div>
        </div>
    );
}
