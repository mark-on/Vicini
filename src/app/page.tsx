export default function HomePage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="text-3xl font-bold tracking-tight text-[#1B5E4A]">
        Vicini
      </h1>
      <p className="mt-4 text-lg text-[#1A1A1A]">
        Foundation condivisa pronta. I moduli applicativi (frontend accessibile,
        mappa eventi, servizi backend, Analytical &amp; Constraint Engine e LLM
        Social Organizer) saranno integrati a partire dai contratti in{" "}
        <code className="rounded bg-neutral-200 px-1.5 py-0.5 text-base">
          src/contracts/
        </code>
        .
      </p>
    </main>
  );
}
