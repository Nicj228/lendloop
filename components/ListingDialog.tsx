"use client";

import { useMutation } from "convex/react";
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
import { useSubmit } from "@/lib/hooks";
import type { Listing } from "./MyListings";
import { Button, Dialog, ErrorText, Field } from "./ui";

type Props = { listing?: Listing; onClose: () => void };

/** Creates a listing, or edits the one it is given. */
export function ListingDialog({ listing, onClose }: Props) {
  const create = useMutation(api.tools.create);
  const update = useMutation(api.tools.update);
  const { submit, pending, error } = useSubmit();
  const [name, setName] = useState(listing?.name ?? "");
  const [category, setCategory] = useState<Category | "">(listing?.category ?? "");
  const [condition, setCondition] = useState<Condition>(listing?.condition ?? "good");
  const [description, setDescription] = useState(listing?.description ?? "");
  const [submitted, setSubmitted] = useState(false);

  const nameProblem = name.trim().length < 2 ? "Enter at least 2 characters." : undefined;
  const categoryProblem = category ? undefined : "Choose a category.";

  async function save(form: HTMLFormElement) {
    setSubmitted(true);
    if (nameProblem || !category) {
      const field = form.elements.namedItem(nameProblem ? "name" : "category");
      (field as HTMLElement | null)?.focus();
      return;
    }
    const fields = { name, category, condition, description };
    const saved = await submit(
      () => (listing ? update({ toolId: listing._id, ...fields }) : create(fields)),
      { success: listing ? "Changes saved" : `${name.trim()} is on the board` },
    );
    if (saved) onClose();
  }

  return (
    <Dialog title={listing ? "Edit listing" : "List a tool"} closeOnBackdrop={false} onClose={onClose}>
      <form
        noValidate
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          void save(event.currentTarget);
        }}
      >
        <Field label="Name" error={submitted ? nameProblem : undefined}>
          {(control) => (
            <input
              {...control}
              name="name"
              maxLength={60}
              value={name}
              placeholder="Cordless drill"
              onChange={(event) => setName(event.target.value)}
            />
          )}
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Category" error={submitted ? categoryProblem : undefined}>
            {(control) => (
              <select
                {...control}
                name="category"
                value={category}
                onChange={(event) => setCategory(event.target.value as Category)}
              >
                <option value="" disabled>
                  Choose one
                </option>
                {CATEGORIES.map((option) => (
                  <option key={option} value={option}>
                    {CATEGORY_LABELS[option]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Condition">
            {(control) => (
              <select
                {...control}
                value={condition}
                onChange={(event) => setCondition(event.target.value as Condition)}
              >
                {CONDITIONS.map((option) => (
                  <option key={option} value={option}>
                    {CONDITION_LABELS[option]}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        <Field label="Description (optional)" hint={`${400 - description.length} characters left`}>
          {(control) => (
            <textarea
              {...control}
              rows={3}
              maxLength={400}
              value={description}
              placeholder="What is included, and anything to know before using it"
              onChange={(event) => setDescription(event.target.value)}
            />
          )}
        </Field>
        <ErrorText>{error}</ErrorText>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button tone="quiet" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" pending={pending}>
            {listing ? "Save changes" : "List tool"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
