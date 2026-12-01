"use client";

import { AlertCircle, RefreshCw, Save } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";
import EthereumAddressToProfileName from "@/components/EthereumAddressToProfileName";
import { MarkdownEditor } from "@/components/Utilities/MarkdownEditor";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { useApplicationNote } from "../hooks/use-application-note";
import type { ApplicationNote } from "../types";

interface PrivateNotesTabProps {
  referenceNumber: string;
  /** Resolved admin flag. Fails closed — false hides the notes entirely. */
  canViewNotes: boolean;
}

const MAX_NOTE_LENGTH = 10000;
// Only surface the character counter as the note nears the limit — short notes stay clean.
const NOTE_COUNTER_THRESHOLD = 8000;

// Deterministic date display from the ISO timestamp — no locale/timezone
// formatting APIs, so it is hydration-safe and renders identically everywhere.
// "2026-07-09T17:30:31.074Z" -> "2026-07-09 17:30 UTC"
function formatEditedAt(iso: string): string {
  const [date, time = ""] = iso.split("T");
  const hhmm = time.slice(0, 5);
  return hhmm ? `${date} ${hhmm} UTC` : date;
}

/**
 * Admin-only private note on a funding application. The permission gate is the
 * ONE allowed `return null` (not a data state); it lives in this wrapper so no
 * hook runs for a non-admin.
 */
export function PrivateNotesTab({ referenceNumber, canViewNotes }: PrivateNotesTabProps) {
  if (!canViewNotes) {
    return null;
  }

  return <PrivateNotesTabContent referenceNumber={referenceNumber} />;
}

function PrivateNotesTabContent({ referenceNumber }: { referenceNumber: string }) {
  const { note, isLoading, error, saveNote, isSaving, refetch } = useApplicationNote({
    referenceNumber,
    canViewNotes: true,
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Spinner data-testid="notes-loading-spinner" className="size-6" />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-destructive">
              <AlertCircle className="w-5 h-5" />
              <span>Failed to load note: {error.message}</span>
            </div>
            <Button variant="ghost" size="sm" onClick={() => refetch()}>
              <RefreshCw className="w-4 h-4" />
              Retry
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Key the editor by the note's identity so its initial draft reseeds when the
  // note changes (after a save, or another reviewer's edit) via the useState
  // initializer — no derived-state effect needed.
  return (
    <NoteEditor
      key={note?.updatedAt ?? "empty"}
      note={note}
      onSave={saveNote}
      isSaving={isSaving}
    />
  );
}

function NoteEditor({
  note,
  onSave,
  isSaving,
}: {
  note: ApplicationNote | null;
  onSave: (content: string) => Promise<void>;
  isSaving: boolean;
}) {
  const [draft, setDraft] = useState(note?.content ?? "");
  const isDirty = draft !== (note?.content ?? "");

  const handleSave = async () => {
    if (!isDirty || isSaving) return;
    try {
      await onSave(draft);
    } catch {
      toast.error("Failed to save note. Please try again.");
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <MarkdownEditor
        value={draft}
        onChange={setDraft}
        placeholder="Add a private note visible only to admins…"
        maxLength={MAX_NOTE_LENGTH}
        isDisabled={isSaving}
        showCharacterCount
        characterCountThreshold={NOTE_COUNTER_THRESHOLD}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {note && (
            <>
              Last edited by{" "}
              {note.updatedByName || (
                <EthereumAddressToProfileName address={note.updatedByAddress} />
              )}{" "}
              · {formatEditedAt(note.updatedAt)}
            </>
          )}
        </p>
        <Button size="sm" onClick={handleSave} disabled={!isDirty || isSaving}>
          {isSaving ? <Spinner className="size-4" /> : <Save className="w-4 h-4" />}
          Save
        </Button>
      </div>
    </div>
  );
}
