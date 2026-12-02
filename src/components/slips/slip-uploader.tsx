"use client";

import { Camera, CheckCircle2, Copy, ImageUp, Loader2, XCircle } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { uploadSlipAction } from "@/app/actions/app";
import { useI18n } from "@/components/i18n-provider";
import { Money } from "@/components/money";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { prepareImage } from "./resize";

type Job = {
  id: string;
  name: string;
  preview: string;
  state: "uploading" | "done" | "failed" | "duplicate";
  message?: string;
  tx?: { id: string; amount: number; currency: string; type: "income" | "expense"; counterparty: string | null } | null;
};

export function SlipUploader() {
  const { t } = useI18n();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [drag, setDrag] = useState(false);
  const [note, setNote] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);

  const upload = useCallback(
    async (files: File[]) => {
      const images = files.filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
      for (const file of images) {
        const id = crypto.randomUUID();
        const preview = URL.createObjectURL(file);
        setJobs((j) => [{ id, name: file.name, preview, state: "uploading" }, ...j]);
        try {
          const prepared = await prepareImage(file);
          const fd = new FormData();
          fd.set("file", prepared);
          if (note) fd.set("note", note);
          const res = await uploadSlipAction(fd);
          if (!res.ok) throw new Error(res.error);
          const state = res.data.status === "done" ? "done" : res.data.status === "duplicate" ? "duplicate" : "failed";
          setJobs((j) =>
            j.map((x) => (x.id === id ? { ...x, state, message: res.data.message, tx: res.data.transaction } : x)),
          );
          if (state === "done") toast.success(res.data.message);
          else if (state === "duplicate") toast.warning(res.data.message);
          else toast.error(res.data.message);
        } catch (err) {
          const message = err instanceof Error ? err.message : t.common.error;
          setJobs((j) => j.map((x) => (x.id === id ? { ...x, state: "failed", message } : x)));
          toast.error(message);
        }
      }
      setNote("");
    },
    [note, t.common.error],
  );

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files ?? []);
      if (files.length) {
        e.preventDefault();
        upload(files);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [upload]);

  return (
    <div className="space-y-4">
      <div
        role="button"
        tabIndex={0}
        onClick={() => fileRef.current?.click()}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && fileRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          upload(Array.from(e.dataTransfer.files));
        }}
        className={cn(
          "group relative flex cursor-pointer flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-all duration-300 ease-orbit outline-none",
          "hover:border-primary/70 hover:bg-primary/5 focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring/40",
          drag && "scale-[1.01] border-primary bg-primary/10",
        )}
      >
        <span className="flex size-14 items-center justify-center rounded-full bg-primary/15 text-primary transition-transform duration-300 ease-orbit group-hover:-translate-y-1">
          <ImageUp className="size-6" />
        </span>
        <p className="font-heading text-lg font-semibold">{t.slips.drop}</p>
        <p className="text-sm text-muted-foreground">{t.slips.dropHint}</p>
        <input
          ref={fileRef}
          type="file"
          accept="image/*,.heic,.heif"
          multiple
          hidden
          onChange={(e) => {
            upload(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
        <input
          ref={camRef}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={(e) => {
            upload(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
      </div>
      <div className="flex gap-2">
        <Input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={`${t.tx.note} (optional)`}
          maxLength={200}
        />
        <Button variant="outline" onClick={() => camRef.current?.click()} className="md:hidden">
          <Camera />
          {t.slips.camera}
        </Button>
      </div>

      {jobs.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {jobs.map((job) => (
            <Card key={job.id} className="gap-0 py-0">
              <CardContent className="flex items-center gap-3 p-3">
                {/* biome-ignore lint/performance/noImgElement: local object URL preview */}
                <img src={job.preview} alt="" className="size-14 rounded-lg object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-sm font-medium">
                    {job.state === "uploading" && <Loader2 className="size-4 animate-spin text-primary" />}
                    {job.state === "done" && <CheckCircle2 className="size-4 text-income" />}
                    {job.state === "duplicate" && <Copy className="size-4 text-chart-2" />}
                    {job.state === "failed" && <XCircle className="size-4 text-destructive" />}
                    {job.state === "uploading" ? t.slips.processing : job.message}
                  </p>
                  {job.tx ? (
                    <Link
                      href={`/transactions?edit=${job.tx.id}`}
                      className="truncate text-sm text-muted-foreground hover:underline"
                    >
                      <Money
                        amount={job.tx.amount}
                        currency={job.tx.currency}
                        type={job.tx.type}
                        className="font-semibold"
                      />
                      {job.tx.counterparty ? ` · ${job.tx.counterparty}` : ""}
                    </Link>
                  ) : (
                    <p className="truncate text-xs text-muted-foreground">{job.name}</p>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
