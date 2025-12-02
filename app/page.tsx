import { BlobCharacter } from "@/components/BlobCharacter";

export default function Home() {
  return (
    <main className="grid grid-cols-10 gap-4 p-8">
      {Array.from({ length: 100 }).map((_, i) => (
        <BlobCharacter key={i} seed={i} />
      ))}
    </main>
  );
}
