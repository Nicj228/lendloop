"use client";

import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useSubmit } from "@/lib/hooks";
import { Button, ErrorText, Field } from "./ui";

/** Shown once, when the sign-in provider gave us no name to show to neighbors. */
export function NameForm() {
  const setDisplayName = useMutation(api.users.setDisplayName);
  const { submit, pending, error } = useSubmit();

  return (
    <form
      className="max-w-md space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const displayName = String(new FormData(event.currentTarget).get("displayName"));
        void submit(() => setDisplayName({ displayName }));
      }}
    >
      <h1 className="text-4xl font-extrabold tracking-tight">What should neighbors call you?</h1>
      <p className="text-muted">
        This name appears on your listings and requests. A first name is enough.
      </p>
      <Field label="Name">
        {(props) => (
          <input {...props} name="displayName" required minLength={2} maxLength={40} autoFocus />
        )}
      </Field>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" disabled={pending}>
        Save name
      </Button>
    </form>
  );
}
