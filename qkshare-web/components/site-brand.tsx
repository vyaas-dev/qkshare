import Image from "next/image";

export function VbLogoCorner() {
  return (
    <div className="fixed bottom-8 right-8 z-10">
      <Image
        className="dark"
        src="/logo-vb3.svg"
        alt="VB"
        width={112}
        height={16}
        style={{ height: "auto" }}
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
