// spec/app/wall.md, "Story: Review one artwork"
import { Alert, Button } from "@repo/ui";
import { Exit, type ManagedRuntime } from "effect";
import { useState } from "react";
import type { Machine } from "../gen/app__wall.effect.vibe";
import { useMachine } from "../gen/app__wall.react.ts";
import { visible, type Event } from "../gen/app__wall.ts";
import { review } from "./wall.vibe";

const art = { title: "Tidal Signal", revision: "sha256:1b91d2d61eb6106a53c697532bafce6741704d6f66f5a3a3eabb0cd33a188aaa", image: "/tidal-signal.webp" };
const submit = { type: "submit", revision: art.revision } as const;
const approval = { type: "approve", reviewed: art.revision } as const;
const withdraw = { type: "withdraw" } as const;

export function WallOfDreams({ runtime }: { runtime: ManagedRuntime.ManagedRuntime<Machine, unknown> }) {
  const { state, can, cause } = useMachine(runtime);
  const [decision, setDecision] = useState("");
  const [busy, setBusy] = useState(false);

  if (cause) return <Alert variant="destructive" className="m-6">Cannot read the review record</Alert>;
  if (!state) return null;

  const dispatch = async (event: Event) => {
    setBusy(true);
    const exit = await runtime.runPromiseExit(review(event));
    setDecision(Exit.isSuccess(exit) ? exit.value : "storage-error");
    setBusy(false);
  };

  return (
    <main className="mx-auto max-w-5xl px-5 py-10 sm:px-10">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <h1 className="text-3xl font-semibold">Wall of Dreams</h1>
        <output aria-label="Review status" className="font-mono text-sm" data-phase={state.phase}>{state.phase}</output>
      </header>
      <div className="mt-7 grid gap-7 md:grid-cols-2">
        <section aria-label="Review desk">
          <h2 className="mb-3 text-base font-semibold">Review desk</h2>
          <img className="aspect-video w-full rounded-md object-cover" src={art.image} alt="Abstract bands of teal, coral and ivory in Tidal Signal" />
          <div className="my-4 flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-medium">{art.title}</span>
            <code className="text-sm text-muted-foreground" title={art.revision} data-art-revision={art.revision}>{art.revision.slice(7, 19)}</code>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy || !can(submit)} onClick={() => void dispatch(submit)}>Submit artwork</Button>
            <Button variant="outline" disabled={busy || !can(approval)} onClick={() => void dispatch(approval)}>Approve revision</Button>
            <Button variant="outline" disabled={busy || !can(withdraw)} onClick={() => void dispatch(withdraw)}>Withdraw</Button>
            <Button variant="outline" disabled={busy || state.phase !== "Withdrawn"} onClick={() => void dispatch(approval)}>Replay approval</Button>
          </div>
          <output aria-label="Last decision" className="mt-3 block min-h-6 text-sm font-medium" data-decision={decision}>
            {decision === "refused" ? "Approval refused" : decision === "storage-error" ? "Review not saved" : ""}
          </output>
        </section>
        <section aria-label="Gallery preview">
          <h2 className="mb-3 text-base font-semibold">Gallery preview</h2>
          {visible(state) && state.revision === art.revision
            ? <img className="aspect-video w-full rounded-md object-cover" src={art.image} alt={art.title} />
            : <div className="grid aspect-video place-items-center rounded-md border border-border bg-muted text-sm text-muted-foreground">No approved artwork</div>}
        </section>
      </div>
    </main>
  );
}
