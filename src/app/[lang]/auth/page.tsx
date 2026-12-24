import { msg } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import { setI18n } from "@lingui/react/server";
import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { auth, signIn } from "@/auth";
import { getI18nInstance, type PageLangParam } from "@/lib/i18n/appRouterI18n";
import { getAuthorizationUrl, getSafeReturnTo } from "@/lib/page-auth";
import { AuthorizationSubmitButton } from "./_components/submit-button";
import { AuthView } from "./_views/auth-view";

async function authorize(formData: FormData) {
  "use server";

  const returnTo = getSafeReturnTo(formData.get("returnTo"));
  const locale = formData.get("lang");
  const lang = typeof locale === "string" ? locale : undefined;
  const username = formData.get("username");
  const password = formData.get("password");

  try {
    await signIn("credentials", {
      username,
      password,
      redirectTo: returnTo,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      redirect(`${getAuthorizationUrl(returnTo, lang)}&error=invalid`);
    }
    throw error;
  }
}

export async function generateMetadata(props: PageLangParam) {
  const { lang } = await props.params;
  const i18n = getI18nInstance(lang);

  return {
    title: i18n._(msg`Authorization required`),
    description: i18n._(
      msg`This content requires authorization. Enter your username and password to continue.`,
    ),
    robots: { index: false, follow: false, noarchive: true },
  };
}

export default async function AuthorizationPage({
  params,
  searchParams,
}: PageLangParam & {
  searchParams: Promise<{ returnTo?: string; error?: string }>;
}) {
  const { lang } = await params;
  const query = await searchParams;
  const returnTo = getSafeReturnTo(query.returnTo);

  setI18n(getI18nInstance(lang));

  const session = await auth();
  if (session?.user?.id) {
    redirect(returnTo);
  }

  const hasError = query.error === "invalid";

  return (
    <AuthView
      title={<Trans>Authorization required</Trans>}
      description={
        <Trans>
          This content requires authorization. Enter your username and password
          to continue.
        </Trans>
      }
      usernameLabel={<Trans>Username</Trans>}
      passwordLabel={<Trans>Password</Trans>}
      errorMessage={
        hasError ? (
          <Trans>The username or password is incorrect. Try again.</Trans>
        ) : null
      }
      formAction={authorize}
      hiddenFieldsSlot={
        <>
          <input type="hidden" name="returnTo" value={returnTo} />
          <input type="hidden" name="lang" value={lang} />
        </>
      }
      submitButtonSlot={<AuthorizationSubmitButton />}
    />
  );
}
