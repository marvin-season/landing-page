import {
  Alert,
  AlertDescription,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DsIcon,
  Input,
} from "@landing-page/design-system";
import type { AuthViewProps } from "../_types";

export function AuthView({
  title,
  description,
  usernameLabel,
  passwordLabel,
  errorMessage,
  formAction,
  hiddenFieldsSlot,
  submitButtonSlot,
}: AuthViewProps) {
  const hasError = Boolean(errorMessage);

  return (
    <main
      data-figma-tokens="synced"
      className="flex min-h-dvh w-full items-center justify-center bg-background px-6 py-20 text-foreground"
    >
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">{title}</CardTitle>
          <CardDescription className="leading-6">{description}</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={formAction} className="flex flex-col gap-4">
            {hiddenFieldsSlot}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="username" className="text-sm text-foreground">
                {usernameLabel}
              </label>
              <Input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                autoFocus
                required
                aria-invalid={hasError}
                aria-describedby={hasError ? "authorization-error" : undefined}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="password" className="text-sm text-foreground">
                {passwordLabel}
              </label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                aria-invalid={hasError}
                aria-describedby={hasError ? "authorization-error" : undefined}
              />
            </div>
            {hasError ? (
              <Alert
                id="authorization-error"
                className="border-destructive/40 p-3"
              >
                <div className="flex items-start gap-2">
                  <DsIcon
                    name="alert-circle"
                    size="sm"
                    className="mt-0.5 text-destructive"
                  />
                  <AlertDescription className="text-destructive">
                    {errorMessage}
                  </AlertDescription>
                </div>
              </Alert>
            ) : null}
            {submitButtonSlot}
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
