import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/format";

export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cn("md text-[var(--foreground)]", className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{children}</ReactMarkdown>
    </div>
  );
}
