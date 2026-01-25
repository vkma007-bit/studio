import { getVoters } from '@/lib/data';
import { VoterCard } from '@/components/voter-card';

export default async function HomePage() {
  const voters = await getVoters();

  return (
    <div className="container mx-auto p-4 md:p-8">
      <h1 className="text-3xl md:text-4xl font-headline font-bold mb-8 text-foreground">
        Voter Directory
      </h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {voters.map((voter) => (
          <VoterCard key={voter.id} voter={voter} variant="basic" />
        ))}
      </div>
    </div>
  );
}
