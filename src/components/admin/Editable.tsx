"use client";

import { useState } from "react";
import type { Announcement, Assignment } from "@/lib/assignments";
import { AnnouncementForm } from "./AnnouncementForm";
import { AssignmentForm } from "./AssignmentForm";
import { DeleteButton } from "./DeleteButton";

type Props = { children: React.ReactNode } & ({ announcement: Announcement } | { assignment: Assignment });

/** An item with Edit and Delete under it. Editing replaces the item with its form. */
export function Editable({ children, ...item }: Props) {
  const [editing, setEditing] = useState(false);
  const close = () => setEditing(false);
  if (editing) {
    return "announcement" in item ? (
      <AnnouncementForm existing={item.announcement} onDone={close} />
    ) : (
      <AssignmentForm existing={item.assignment} onDone={close} />
    );
  }
  return (
    <>
      {children}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="btn" onClick={() => setEditing(true)}>
          Edit
        </button>
        {"announcement" in item ? (
          <DeleteButton action={{ action: "announcement.delete", id: item.announcement.id }} question="Delete this announcement?" />
        ) : (
          <DeleteButton
            action={{ action: "assignment.delete", id: item.assignment.id }}
            question="Delete this assignment? Students keep their progress."
          />
        )}
      </div>
    </>
  );
}
