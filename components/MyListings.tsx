"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  CONDITIONS,
  CONDITION_LABELS,
  type Category,
  type Condition,
} from "@/convex/lib/catalog";
import { useSubmit, useToday } from "@/lib/hooks";
import { availabilityText } from "./ToolBoard";
import { ToolSilhouette } from "./ToolSilhouette";
import { Button, Dialog, EmptyState, ErrorText, Field, Loading, PageHeader } from "./ui";

type Listing = FunctionReturnType<typeof api.tools.listMine>[number];

export function MyListings() {
  const today = useToday();
  const tools = useQuery(api.tools.listMine, { today });
  const [editing, setEditing] = useState<Listing | "new">();
  const [removing, setRemoving] = useState<Listing>();

  return (
    <>
      <PageHeader title="My listings">
        <Button tone="paint" onClick={() => setEditing("new")}>
          List a tool
        </Button>
      </PageHeader>
      {!tools ? (
        <Loading />
      ) : tools.length === 0 ? (
        <EmptyState title="You have not listed anything">
          Think of the drill you use twice a year. List it, and you decide who borrows it and when.
        </EmptyState>
      ) : (
        <ul className="divide-y divide-line rounded-lg bg-white ring-1 ring-line">
          {tools.map((tool) => {
            const out = tool.availability.state === "on-loan";
            return (
              <li key={tool._id} className="flex flex-wrap items-center gap-x-5 gap-y-3 p-4 sm:p-5">
                <ToolSilhouette
                  category={tool.category}
                  out={out}
                  className="size-11 shrink-0 text-board"
                />
                <div className="min-w-0 flex-1 basis-56">
                  <h2 className="text-lg font-bold wrap-anywhere">{tool.name}</h2>
                  <p className="text-muted">
                    {CATEGORY_LABELS[tool.category]}, {CONDITION_LABELS[tool.condition].toLowerCase()}
                  </p>
                  <p className={`font-semibold ${out ? "text-muted" : "text-good"}`}>
                    {availabilityText(tool, today)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button tone="quiet" onClick={() => setEditing(tool)}>
                    Edit
                  </Button>
                  <Button tone="danger" onClick={() => setRemoving(tool)}>
                    Remove
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {editing && (
        <ListingDialog
          listing={editing === "new" ? undefined : editing}
          onClose={() => setEditing(undefined)}
        />
      )}
      {removing && <RemoveDialog listing={removing} onClose={() => setRemoving(undefined)} />}
    </>
  );
}

function ListingDialog({ listing, onClose }: { listing?: Listing; onClose: () => void }) {
  const create = useMutation(api.tools.create);
  const update = useMutation(api.tools.update);
  const { submit, pending, error } = useSubmit();

  async function save(form: FormData) {
    const fields = {
      name: String(form.get("name")),
      category: form.get("category") as Category,
      condition: form.get("condition") as Condition,
      description: String(form.get("description")),
    };
    const saved = await submit(() =>
      listing ? update({ toolId: listing._id, ...fields }) : create(fields),
    );
    if (saved) onClose();
  }

  return (
    <Dialog title={listing ? "Edit listing" : "List a tool"} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void save(new FormData(event.currentTarget));
        }}
      >
        <Field label="Name">
          {(props) => (
            <input
              {...props}
              name="name"
              required
              minLength={2}
              maxLength={60}
              defaultValue={listing?.name}
              placeholder="Cordless drill"
            />
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category">
            {(props) => (
              <select {...props} name="category" defaultValue={listing?.category}>
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {CATEGORY_LABELS[category]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Condition">
            {(props) => (
              <select {...props} name="condition" defaultValue={listing?.condition ?? "good"}>
                {CONDITIONS.map((condition) => (
                  <option key={condition} value={condition}>
                    {CONDITION_LABELS[condition]}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        <Field label="Description" hint="optional">
          {(props) => (
            <textarea
              {...props}
              name="description"
              rows={3}
              maxLength={400}
              defaultValue={listing?.description}
              placeholder="What is included, and anything to know before using it"
            />
          )}
        </Field>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" disabled={pending}>
          {listing ? "Save changes" : "List tool"}
        </Button>
      </form>
    </Dialog>
  );
}

function RemoveDialog({ listing, onClose }: { listing: Listing; onClose: () => void }) {
  const remove = useMutation(api.tools.remove);
  const { submit, pending, error } = useSubmit();
  return (
    <Dialog title={`Remove ${listing.name}?`} onClose={onClose}>
      <p className="mb-5">
        It disappears from the board, and pending requests for it are declined.
      </p>
      <div className="space-y-4">
        <ErrorText>{error}</ErrorText>
        <div className="flex gap-2">
          <Button
            tone="danger"
            disabled={pending}
            onClick={async () => {
              if (await submit(() => remove({ toolId: listing._id }))) onClose();
            }}
          >
            Remove listing
          </Button>
          <Button tone="quiet" onClick={onClose}>
            Keep it
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
