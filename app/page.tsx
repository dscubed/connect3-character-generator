import { BlobCharacter } from "@/components/BlobCharacter";

export default function Home() {
  return (
    <main className="grid grid-cols-20 gap-4 p-8">
      {Array.from({ length: 300 }).map((_, i) => (
        <BlobCharacter key={i} seed={i} width={64} height={64} />
      ))}
    </main>
  );
}
