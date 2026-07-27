import { QuickShareTitle, VbLogoCorner } from "@/components/site-brand";
import { RootLoginForm } from "@/components/root-login-form";

export default function Home() {
  return (
    <div className="relative flex min-h-full flex-col flex-1 items-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex min-h-0 w-full max-w-3xl flex-1 flex-col items-center justify-start gap-12 px-16 py-32 bg-white dark:bg-black">
        <QuickShareTitle />
        <RootLoginForm />
      </main>
      <VbLogoCorner />
    </div>
  );
}
