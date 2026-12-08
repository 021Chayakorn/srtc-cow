"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { IconX } from "./icons";

/**
 * ปุ่มเปิดดูสลิปแบบเต็มรูปในป๊อปอัป (modal) แทนการเปิดแท็บใหม่
 * ปิดได้ด้วยปุ่ม ✕, คลิกพื้นหลัง หรือกด Esc
 */
export function SlipPreview({
  fileId,
  alt,
  className,
  children,
}: {
  fileId: string;
  alt: string;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [isPdf, setIsPdf] = useState(false);
  const src = `/api/file/${fileId}`;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {children}
      </button>

      <dialog
        ref={ref}
        onClose={() => setOpen(false)}
        onClick={(e) => {
          if (e.target === e.currentTarget) setOpen(false);
        }}
        aria-label={alt}
        className="m-auto max-h-[95dvh] w-[min(95vw,720px)] overflow-hidden rounded-2xl bg-white p-0 shadow-2xl backdrop:bg-slate-900/70"
      >
        {open && (
          <div className="flex max-h-[95dvh] flex-col">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-2.5">
              <span className="truncate text-base font-bold text-slate-900">{alt}</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="ปิด"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
              >
                <IconX size={22} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-auto bg-slate-100 p-2">
              {isPdf ? (
                <iframe src={src} title={alt} className="h-[80dvh] w-full rounded-lg bg-white" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={src}
                  alt={alt}
                  onError={() => setIsPdf(true)}
                  className="mx-auto h-auto max-h-[82dvh] w-auto max-w-full rounded-lg object-contain"
                />
              )}
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
