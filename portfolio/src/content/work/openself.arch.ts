import type { Architecture } from "@/content/schemas";

const arch: Architecture = {
  viewBox: { w: 1100, h: 500 },
  groups: [
    {
      id: "machine",
      label: "The owner's machine",
      bounds: { x: 250, y: 50, w: 540, h: 400 },
      tone: "accent-dashed",
    },
  ],
  nodes: [
    {
      id: "owner",
      kind: "external",
      label: "The owner",
      x: 40,
      y: 110,
      width: 160,
      detail: {
        role: "Adds and confirms every fact",
        why: "A tool may ask, and it may write down the answer. Only the owner decides what is true.",
      },
    },
    {
      id: "assistant",
      kind: "external",
      label: "AI assistant",
      x: 40,
      y: 340,
      width: 160,
      detail: {
        role: "Interviews the owner and writes the answers",
        why: "It marks what it does not know as an open question. It can save a new encrypted version, but it never holds the key that opens one.",
      },
    },
    {
      id: "webapp",
      kind: "compute",
      label: "Local web app",
      x: 280,
      y: 110,
      width: 200,
      detail: {
        role: "Edit, history and the record on a given date",
        why: "Runs on the machine only. Every save is a commit that says who made the change.",
      },
    },
    {
      id: "profile",
      kind: "data",
      label: "Profile",
      x: 280,
      y: 230,
      width: 200,
      detail: {
        role: "Markdown files with their own Git history",
        why: "One file for each job and each assignment. Easy to read for a person, a tool and an AI, and never committed in readable form.",
      },
    },
    {
      id: "view",
      kind: "compute",
      label: "Public view",
      x: 280,
      y: 350,
      width: 200,
      detail: {
        role: "What others may see",
        why: "Private sections and hidden customers are left out in one place, so each tool does not need its own rules.",
      },
    },
    {
      id: "guard",
      kind: "security",
      label: "Encrypt and guard",
      x: 560,
      y: 230,
      width: 200,
      detail: {
        role: "age encryption and Git hooks",
        why: "The profile and its history become one encrypted file. The guard refuses a commit with anything readable in it.",
      },
    },
    {
      id: "cv",
      kind: "compute",
      label: "OpenVita",
      x: 560,
      y: 350,
      width: 200,
      detail: {
        role: "CV builder",
        why: "Writes a CV from the profile. A claim without support in the profile is made weaker or removed.",
      },
    },
    {
      id: "github",
      kind: "registry",
      label: "Public repository",
      x: 860,
      y: 230,
      width: 200,
      detail: {
        role: "Holds only the encrypted file",
        why: "The same guard runs again on GitHub, so a push that skipped the local hooks is still caught.",
      },
    },
  ],
  edges: [
    { from: "owner", to: "webapp" },
    { from: "webapp", to: "profile" },
    { from: "assistant", to: "profile", label: "answers" },
    { from: "profile", to: "guard", style: "supply" },
    { from: "guard", to: "github", label: "push" },
    { from: "profile", to: "view" },
    { from: "view", to: "cv" },
  ],
};

export default arch;
