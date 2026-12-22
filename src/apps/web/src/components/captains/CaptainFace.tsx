import { createAvatar } from "@dicebear/core";
import * as micah from "@dicebear/micah";

import { cn } from "~/lib/utils";

const BACKGROUNDS = ["b6e3f4", "c0aede", "d1d4f9", "ffd5dc", "ffdfbf", "c1f4c5"];
const faces = new Map<string, string>();

function faceOf(seed: string): string {
  const known = faces.get(seed);
  if (known !== undefined) return known;
  const face = createAvatar(micah, {
    seed,
    backgroundColor: BACKGROUNDS,
    backgroundType: ["solid"],
  }).toDataUri();
  faces.set(seed, face);
  return face;
}

/** Import this lazily outside the dialog: the drawing library is not needed until a face shows. */
export default function CaptainFace(props: { seed: string; className?: string }) {
  return (
    <img
      alt=""
      draggable={false}
      src={faceOf(props.seed)}
      className={cn("shrink-0 rounded-lg", props.className)}
    />
  );
}
