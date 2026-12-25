export function isCreationPath(pathname: string) {
  return (
    pathname === "/agent/creation" || pathname.startsWith("/agent/creation/")
  );
}
