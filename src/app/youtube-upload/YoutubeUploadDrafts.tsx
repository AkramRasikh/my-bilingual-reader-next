"use client";
import { Button } from "@/components/ui/button";
import { useYoutubeUpload } from "./YoutubeUploadProvider";

/** Unfinished uploads saved on this computer. */
export default function YoutubeUploadDrafts() {
  const { drafts, draftKey, loading, preciseProgress, resumeDraft } =
    useYoutubeUpload();
  const unfinished = drafts.filter((d) => !d.uploaded && d.key !== draftKey);
  if (!unfinished.length) return null;
  return (
    <section
      aria-label="Unfinished uploads"
      className="mx-auto my-3 max-w-lg rounded-md border p-4 text-sm"
    >
      <h2 className="mb-2 font-semibold">Unfinished uploads</h2>
      <ul className="max-h-60 space-y-2 overflow-auto">
        {unfinished.map((draft) => (
          <li key={draft.key} className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{draft.form.title}</p>
              <p className="text-xs text-gray-600">
                <span className="capitalize">{draft.form.language}</span>
                {draft.precise && " · precise"} · {draft.translated} of{" "}
                {draft.lines} lines translated ·{" "}
                {new Date(draft.updatedAt).toLocaleString()}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={loading || !!preciseProgress?.busy}
              aria-label={`Resume ${draft.form.title}`}
              onClick={() => void resumeDraft(draft.key)}
            >
              Resume
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
