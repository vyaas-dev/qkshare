import { QuickShareTitle, VbLogoCorner } from "@/components/site-brand";

export default function PublicFileNotFound() {
  return (
    <div className="relative flex flex-1 flex-col items-center bg-white font-sans dark:bg-black">
      <main className="flex w-full max-w-3xl flex-1 flex-col items-center justify-start gap-12 px-16 py-32">
        <QuickShareTitle />

        <section className="flex flex-col items-center text-center">
          <p className="font-[family-name:var(--font-orbitron)] text-4xl font-bold tracking-wide text-red-600 dark:text-red-400 sm:text-5xl">
            File not found or expired
          </p>
        </section>
      </main>
      <VbLogoCorner />
    </div>
  );
}
