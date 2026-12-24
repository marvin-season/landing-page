import type { ResumeViewProps } from "../_types";

export function ResumeView({
  stackSlot,
  introSlot,
  experienceSlot,
}: ResumeViewProps) {
  return (
    <div className="space-y-16">
      {stackSlot}
      {introSlot}
      {experienceSlot}
    </div>
  );
}
