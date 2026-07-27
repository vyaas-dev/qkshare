import { QuickShareTitle, VbLogoCorner } from "@/components/site-brand";

export default function PublicFileNotFound() {
  return (
    <div className="relative flex flex-col flex-1 items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex flex-1 w-full max-w-3xl flex-col items-center justify-start gap-12 py-32 px-16 bg-white dark:bg-black">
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
