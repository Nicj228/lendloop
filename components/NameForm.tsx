"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { useSubmit } from "@/lib/hooks";
import { Button, Field, PageHeader } from "./ui";

/** Shown once, when the sign-in provider gave us no name to show to neighbors. */
export function NameForm() {
  const setDisplayName = useMutation(api.users.setDisplayName);
  const { submit, pending, error } = useSubmit();
  const [displayName, setName] = useState("");
  const [tooShort, setTooShort] = useState(false);

  return (
    <form
      noValidate
      className="mx-auto max-w-md py-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (displayName.trim().length < 2) setTooShort(true);
        else void submit(() => setDisplayName({ displayName }), { success: "Welcome to LendLoop" });
      }}
    >
      <PageHeader
        title="What should neighbors call you?"
        intro="This name appears on your listings and requests. A first name is enough."
      />
      <div className="space-y-5">
        <Field
          label="Name"
          error={tooShort ? "Enter at least 2 characters." : (error ?? undefined)}
        >
          {(control) => (
            <input
              {...control}
              value={displayName}
              maxLength={40}
              autoComplete="given-name"
              onChange={(event) => {
                setName(event.target.value);
                setTooShort(false);
              }}
            />
          )}
        </Field>
        <Button type="submit" pending={pending} className="w-full">
          Save name
        </Button>
      </div>
    </form>
  );
}
