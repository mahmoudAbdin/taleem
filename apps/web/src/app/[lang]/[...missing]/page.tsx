import { notFound } from "next/navigation";

/** Any address no other page answers shows Taleem's own "not found" screen, not the framework's. */
export default function Missing() {
  notFound();
}
