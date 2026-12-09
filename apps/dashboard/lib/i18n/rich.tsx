import { Fragment } from "react";

// Fills {name} placeholders with elements (a link, a number in monospace), for sentences whose
// word order differs between English and Arabic. Plain text placeholders use t() instead.
export function rich(template: string, parts: Record<string, React.ReactNode>): React.ReactNode {
  return template.split(/(\{\w+\})/g).map((piece, i) => {
    const name = /^\{(\w+)\}$/.exec(piece)?.[1];
    return <Fragment key={i}>{name && name in parts ? parts[name] : piece}</Fragment>;
  });
}
