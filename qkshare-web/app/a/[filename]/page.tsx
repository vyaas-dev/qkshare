import { notFound } from "next/navigation";

import { FileAccessGate } from "@/components/file-access-gate";
import { sanitizeFilename } from "@/lib/qkshare";

type PublicFilePageProps = {
  params: Promise<{ filename: string }>;
};

export default async function PublicFilePage({ params }: PublicFilePageProps) {
  const { filename } = await params;
  const safeName = sanitizeFilename(filename);

  if (!safeName) {
    notFound();
  }

  return <FileAccessGate filename={safeName} />;
}
