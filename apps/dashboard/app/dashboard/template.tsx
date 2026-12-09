// Re-mounted on every move between dashboard pages, so each page settles in the same short way.
export default function DashboardTemplate({ children }: { children: React.ReactNode }) {
  return <div className="hj-enter">{children}</div>;
}
