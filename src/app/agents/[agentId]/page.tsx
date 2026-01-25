import { getAgentById, getVotersByAgent } from '@/lib/data';
import { VoterCard } from '@/components/voter-card';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowLeft, User } from 'lucide-react';

export default async function AgentPage({ params }: { params: { agentId: string } }) {
  const agent = await getAgentById(params.agentId);

  if (!agent) {
    notFound();
  }

  const assignedVoters = await getVotersByAgent(params.agentId);

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="mb-8">
        <Button asChild variant="ghost" className="mb-4 -ml-4">
          <Link href="/">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Directory
          </Link>
        </Button>
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <User className="h-6 w-6 text-primary" />
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Voters assigned to</p>
            <h1 className="text-3xl md:text-4xl font-headline font-bold text-foreground">
              {agent.name}
            </h1>
          </div>
        </div>
      </div>
      {assignedVoters.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {assignedVoters.map((voter) => (
            <VoterCard key={voter.id} voter={voter} variant="detailed" />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-muted-foreground/30 bg-card/80 py-20 text-center">
          <p className="text-lg font-medium text-foreground">No Voters Assigned</p>
          <p className="mt-2 text-sm text-muted-foreground">
            This agent does not have any voters assigned to them yet.
          </p>
        </div>
      )}
    </div>
  );
}
