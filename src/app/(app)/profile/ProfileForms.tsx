"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  updateOwnAccountInfo,
  updateOwnPrivateInfo,
  updateOwnResume,
  type ProfileState,
} from "./actions";

/**
 * These forms are client components with fully controlled inputs on purpose.
 * Saving revalidates /profile, which re-renders with fresh props - and
 * changing `defaultValue` on an already-initialized uncontrolled input is what
 * Base UI warns about ("changing the default value state of an uncontrolled
 * FieldControl"). Controlled state also means the field keeps what the user
 * typed instead of being reset by the server render.
 */

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium">{label}</label>
      {children}
    </div>
  );
}

function Status({ state }: { state: ProfileState }) {
  if (state?.error) return <span className="text-sm text-destructive">{state.error}</span>;
  if (state?.success)
    return (
      <span className="text-sm text-emerald-700 dark:text-emerald-400">{state.success}</span>
    );
  return null;
}

export function ResumeForm({
  about,
  loveAboutJob,
  hobbies,
  certifications,
}: {
  about: string;
  loveAboutJob: string;
  hobbies: string;
  certifications: string;
}) {
  const [state, formAction, pending] = useActionState<ProfileState, FormData>(
    updateOwnResume,
    null
  );
  const [a, setA] = useState(about);
  const [l, setL] = useState(loveAboutJob);
  const [h, setH] = useState(hobbies);
  const [c, setC] = useState(certifications);

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="md:col-span-2">
          <Field label="About">
            <Textarea
              name="about"
              value={a}
              onChange={(e) => setA(e.target.value)}
              placeholder="A brief summary"
              rows={5}
            />
          </Field>
        </div>
        <div className="md:col-span-2">
          <Field label="Love about job">
            <Textarea
              name="loveAboutJob"
              value={l}
              onChange={(e) => setL(e.target.value)}
              placeholder="What do you enjoy about your work?"
              rows={4}
            />
          </Field>
        </div>
        <Field label="Hobbies">
          <Input
            name="hobbies"
            value={h}
            onChange={(e) => setH(e.target.value)}
            placeholder="Reading, hiking, travel"
          />
        </Field>
        <div className="md:col-span-2">
          <Field label="Certifications">
            <Input
              name="certifications"
              value={c}
              onChange={(e) => setC(e.target.value)}
              placeholder="PMP, SHRM, AWS"
            />
          </Field>
        </div>
      </div>
      <div className="flex items-center justify-end gap-3">
        <Status state={state} />
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save Resume"}
        </Button>
      </div>
    </form>
  );
}

export function PrivateInfoForm({ residingAddress }: { residingAddress: string }) {
  const [state, formAction, pending] = useActionState<ProfileState, FormData>(
    updateOwnPrivateInfo,
    null
  );
  const [addr, setAddr] = useState(residingAddress);

  return (
    <form action={formAction} className="space-y-4">
      <Field label="Residing address">
        <Input
          name="residingAddress"
          value={addr}
          onChange={(e) => setAddr(e.target.value)}
        />
      </Field>
      <div className="flex items-center justify-end gap-3">
        <Status state={state} />
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save Private Info"}
        </Button>
      </div>
    </form>
  );
}

export function AccountInfoForm({
  mobile,
  location,
  avatarBase64,
}: {
  mobile: string;
  location: string;
  avatarBase64: string;
}) {
  const [state, formAction, pending] = useActionState<ProfileState, FormData>(
    updateOwnAccountInfo,
    null
  );
  const [m, setM] = useState(mobile);
  const [loc, setLoc] = useState(location);
  const [av, setAv] = useState(avatarBase64);

  return (
    <form action={formAction} className="space-y-4 rounded-lg border p-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Mobile">
          <Input
            name="mobile"
            value={m}
            onChange={(e) => setM(e.target.value)}
            placeholder="+91 98765 43210"
          />
        </Field>
        <Field label="Location">
          <Input
            name="location"
            value={loc}
            onChange={(e) => setLoc(e.target.value)}
            placeholder="Bengaluru"
          />
        </Field>
        <div className="md:col-span-2">
          <Field label="Avatar data URL or image URL">
            <Input
              name="avatarBase64"
              value={av}
              onChange={(e) => setAv(e.target.value)}
              placeholder="data:image/png;base64,..."
            />
          </Field>
        </div>
      </div>
      <div className="flex items-center justify-end gap-3">
        <Status state={state} />
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save Account Info"}
        </Button>
      </div>
    </form>
  );
}
