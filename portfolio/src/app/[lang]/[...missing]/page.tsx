import { notFound } from "next/navigation";

// Unmatched paths land here, so the 404 renders inside the language layout.
export default function Missing() {
  notFound();
}
