# Wall of Dreams review

## Story: Review one artwork

> As a reviewer, I want to approve the exact artwork I saw, and withdrawal
> must keep it off the gallery even if that approval comes through again.

### A wall slot starts empty

This local review lab has one slot. A revision names the exact artwork being
reviewed. The slot begins without an artwork.

```quint
type Phase = Empty | Pending | Approved | Withdrawn
type Wall = { phase: Phase, revision: str }
pure val initial: Wall = { phase: Empty, revision: "" }
pure val revisionValues = Set("", "art-a", "art-b")
pure val reviewedValues = Set("", "art-a", "art-b")
```

### The first submission waits for review

Only an empty slot accepts a nonempty artwork revision. Repeating submission
does not add or change another slot.

```quint
pure def canSubmit(w: Wall, revision: str): bool = w.phase == Empty and revision != ""
pure def submit(w: Wall, revision: str): Wall = { phase: Pending, revision: revision }
```

### Approval applies only to the exact pending revision

A pending artwork can become approved only when its reviewed revision matches
the stored revision. All other approvals are refused by the transition guard.

```quint
pure def canApprove(w: Wall, reviewed: str): bool = w.phase == Pending and reviewed == w.revision
pure def approve(w: Wall, reviewed: str): Wall = { phase: Approved, revision: w.revision }
pure def lawOtherRevisionIsRefused(w: Wall, reviewed: str): bool =
  reviewed != w.revision implies not(canApprove(w, reviewed))
```

### Withdrawal is final for this slot

A pending or approved artwork can be withdrawn. No approval, including an
approval for the exact original revision, can restore a withdrawn slot.

```quint
pure def canWithdraw(w: Wall): bool = w.phase == Pending or w.phase == Approved
pure def withdraw(w: Wall): Wall = { phase: Withdrawn, revision: w.revision }
pure def lawWithdrawnApprovalIsRefused(w: Wall, reviewed: str): bool =
  not(canApprove(withdraw(w), reviewed))
pure def stepWithdrawnIsFinal(before: Wall, after: Wall): bool =
  before.phase == Withdrawn implies after.phase == Withdrawn
```

### Only an approved artwork appears on the gallery

The gallery reads visibility from this slot, not from the most recent request.
Once the slot has accepted a revision, the revision stays nonempty and fixed.

```quint
pure def visible(w: Wall): bool = w.phase == Approved
pure def alwaysNonEmptySlotHasRevision(w: Wall): bool = w.phase != Empty implies w.revision != ""
pure def stepRevisionStaysFixed(before: Wall, after: Wall): bool =
  before.phase != Empty implies after.revision == before.revision
pure def sometimesVisible(w: Wall): bool = visible(w)
pure def sometimesWithdrawn(w: Wall): bool = w.phase == Withdrawn
pure val eval_witness_sometimesVisible = (("submit", "art-a"), ("approve", "art-a"))
pure val eval_witness_sometimesWithdrawn = (("submit", "art-a"), ("approve", "art-a"), "withdraw")
```
