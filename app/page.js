import ErrorBoundary from "@/components/ErrorBoundary.js";
import Workspace from "@/components/Workspace.js";

export default function Page() {
  return (
    <ErrorBoundary>
      <Workspace />
    </ErrorBoundary>
  );
}
