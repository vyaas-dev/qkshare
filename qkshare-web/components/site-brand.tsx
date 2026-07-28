import Image from "next/image";

export function VbLogoCorner() {
  return (
    <div className="fixed bottom-8 right-8 z-10">
      <Image
        src="/logo-vb3.png"
        alt="VB"
        width={224}
        height={224}
        className="h-28 w-28"
        unoptimized
      />
    </div>
  );
}

export function QuickShareTitle() {
  return (
    <p className="font-[family-name:var(--font-orbitron)] whitespace-nowrap text-center text-4xl font-extrabold tracking-wide sm:text-9xl">
      Quick Share
    </p>
  );
}
